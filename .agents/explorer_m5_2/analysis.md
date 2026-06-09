# Analysis — State Synchronization, Network Simulations, & Double Trap Arbitration

This analysis report details the design for state synchronization, network simulations, and conflict resolution in `src/network/SyncManager.js`.

---

## 1. Codebase State Investigation

By analyzing `src/game/Engine.js`, `Player.js`, `Bubble.js`, `Enemy.js`, and `Collectible.js`, we map out how entity states, coordinates, and statistics are managed.

### Entity State & Coordinate Table

| Entity | Attributes in Code | Purpose | Multiplayer Management |
| :--- | :--- | :--- | :--- |
| **Player** | `x`, `y`, `z`, `vx`, `vy`, `vz`, `facing`, `isGrounded`, `isInvincible`, `invincibilityTimer`, `lives` | Position, movement physics, state, and life management. | Synced bi-directionally. Client position sent to Host, Host position sent to Client. |
| **Bubble** | `x`, `y`, `vx`, `vy`, `facing`, `isTrapped`, `age` | Trapping projectiles fired by players. | Host is authoritative for list and state. Client spawns locally on trigger and updates from Host. |
| **Enemy** | `x`, `y`, `vx`, `vy`, `isDead`, `isAngry`, `isTrapped`, `trappedBy`, `trappedByBubble` | AI Zen-Chan patrolling stage. | Host has complete authority over patrol movements, enrage trigger, and trapping outcomes. |
| **Fruit** | `x`, `y`, `value`, `mesh` | Score-increasing items spawned from popped enemies. | Host arbitrates spawn locations and collections. |
| **Global** | `_score`, `_scoreMultiplier`, `_levelTimer`, `_mode`, `stageManager.state` | Game session state and timer. | Synchronized from Host to Client. |

### Movement & Screen Wrap-around
Entities wrap horizontally at screen limits (`x < 0` to `x += 32` and `x >= 32` to `x -= 32`). This wrap-around occurs inside the physics loop (`Physics.js` and local update loops). Because standard linear interpolation would slide entities backwards across the screen during a wrap, our interpolation algorithm must be wrap-aware.

---

## 2. Serialization / Deserialization Protocol

Conforming to the `PROJECT.md` Synchronization Protocol interface, all payloads are JSON stringified and sent over the data channel. Each packet includes a `type` header and `timestamp` (for lag/latency calculations).

### 2.1 Message Schema Reference

#### A. Player State Schema
```json
{
  "id": "host" | "client",
  "x": 16.5,
  "y": 5.0,
  "z": 0.0,
  "vx": 2.0,
  "vy": 0.0,
  "vz": 0.0,
  "animationState": "idle" | "walking" | "jumping" | "falling" | "stunned",
  "score": 1500,
  "lives": 3
}
```
*Note*: `animationState` is computed from physics flags:
- If `knockbackTimer > 0` $\rightarrow$ `"stunned"`
- If `!isGrounded` $\rightarrow$ (`vy > 0 ? "jumping" : "falling"`)
- If `isGrounded && Math.abs(vx) > 0` $\rightarrow$ `"walking"`
- Else $\rightarrow$ `"idle"`

#### B. Bubble State Schema
```json
{
  "id": "bubble_host_1717872322000",
  "x": 14.2,
  "y": 5.5,
  "z": 0.0,
  "state": "floating" | "trapped" | "popping"
}
```

#### C. Enemy State Schema
```json
{
  "id": "enemy_0",
  "x": 12.3,
  "y": 5.0,
  "z": 0.0,
  "state": "patrolling" | "trapped" | "dead"
}
```

---

### 2.2 Payload Types & Contents

#### 1. Type: `state_update`
Sent periodically (throttled).
- **Host Update**: Includes player, all enemies, all bubbles, timer, and stage state.
```json
{
  "type": "state_update",
  "timestamp": 1717872322100,
  "data": {
    "player": { "id": "host", "x": 16.5, "y": 5.0, "z": 0.0, "vx": 2.0, "vy": 0.0, "vz": 0.0, "animationState": "walking", "score": 1500, "lives": 3 },
    "enemies": [
      { "id": "enemy_0", "x": 12.3, "y": 5.0, "z": 0.0, "state": "patrolling" },
      { "id": "enemy_1", "x": 18.1, "y": 5.0, "z": 0.0, "state": "trapped" }
    ],
    "bubbles": [
      { "id": "bubble_host_1", "x": 14.2, "y": 5.5, "z": 0.0, "state": "floating" }
    ],
    "levelTimer": 58.2,
    "stageState": "playing"
  }
}
```
- **Client Update**: Includes only the client's player state.
```json
{
  "type": "state_update",
  "timestamp": 1717872322102,
  "data": {
    "player": { "id": "client", "x": 10.2, "y": 5.0, "z": 0.0, "vx": -2.0, "vy": 0.0, "vz": 0.0, "animationState": "walking", "score": 800, "lives": 3 }
  }
}
```

#### 2. Type: `spawn_bubble`
Sent immediately when a player shoots.
```json
{
  "type": "spawn_bubble",
  "timestamp": 1717872322250,
  "data": {
    "id": "bubble_client_1",
    "x": 10.2,
    "y": 5.5,
    "z": 0.0,
    "facing": "left",
    "owner": "client"
  }
}
```

#### 3. Type: `enemy_popped`
Sent immediately by the Host when a trapped enemy is popped.
```json
{
  "type": "enemy_popped",
  "timestamp": 1717872322300,
  "data": {
    "enemyId": "enemy_1",
    "bubbleId": "bubble_client_1",
    "popX": 18.1,
    "popY": 5.5,
    "scoreValue": 1000,
    "multiplier": 2
  }
}
```

#### 4. Type: `collect_fruit`
Sent immediately when a fruit is collected.
```json
{
  "type": "collect_fruit",
  "timestamp": 1717872322400,
  "data": {
    "fruitId": "fruit_enemy_1",
    "playerId": "client",
    "scoreValue": 1000
  }
}
```

#### 5. Type: `stage_transition`
Sent by the Host to transition all players to the next stage.
```json
{
  "type": "stage_transition",
  "timestamp": 1717872322800,
  "data": {
    "stage": 2,
    "hostPlayerSpawn": { "x": 16, "y": 4.25, "z": 0 },
    "clientPlayerSpawn": { "x": 12, "y": 4.25, "z": 0 }
  }
}
```

---

## 3. Position Interpolation, Throttling, & Network Simulation

### 3.1 Wrap-Aware Position Interpolation
Standard Linear Interpolation (LERP) slides entities backward across the screen during viewport wrapping. To prevent this, the interpolation formula must calculate the shortest path across the wrap-around boundary:

```javascript
function interpolatePosition(current, target, maxLimit, lerpFactor) {
    let diff = target - current;
    const halfLimit = maxLimit / 2;
    
    // Check if wrapping is shorter than direct path
    if (diff > halfLimit) {
        current += maxLimit; // Wrap current forward
    } else if (diff < -halfLimit) {
        current -= maxLimit; // Wrap current backward
    }
    
    current += (target - current) * lerpFactor;
    
    // Ensure final coordinate lies within viewport range [0, maxLimit)
    if (current < 0) current += maxLimit;
    if (current >= maxLimit) current -= maxLimit;
    
    return current;
}
```
Apply this formula to the remote player and all host-authoritative enemies using:
- Stage Width limit: `32.0`
- Stage Height limit: `18.0`
- Lerp Factor: `lerpFactor = 1 - Math.exp(-speed * deltaTime)` (e.g. `speed = 12` for highly responsive interpolation).

### 3.2 Packet Rate Throttling
We implement throttling to maintain target update rates (e.g. 20 Hz, or every 50ms) to avoid queue saturation on the WebRTC channel.
- **State updates**: Checked against `lastSendTime` and sent only if elapsed time $\ge 50$ms.
- **Events (bubbles, pops, collections)**: Bypasses throttling and sent immediately.

```javascript
sendStateUpdate(data, forceImmediate = false) {
    const now = performance.now();
    const interval = 1000 / this.targetSendRate; // 50ms for 20Hz
    
    if (forceImmediate || (now - this.lastSendTime >= interval)) {
        this.lastSendTime = now;
        this.peerConnection.send(JSON.stringify({
            type: 'state_update',
            timestamp: Date.now(),
            data
        }));
    }
}
```

### 3.3 Network Condition Simulation
Instead of `setTimeout`, which can cause message out-of-order execution, we utilize a queue-based latency simulator.

1. When a WebRTC message arrives, compute its arrival time: `processAt = performance.now() + simulatedLatency`.
2. Push the item `{ message, processAt }` onto `incomingQueue`.
3. In the game loop `update()` method:
```javascript
updateNetworkSimulation() {
    const now = performance.now();
    while (this.incomingQueue.length > 0 && this.incomingQueue[0].processAt <= now) {
        const item = this.incomingQueue.shift();
        this.deserializeAndProcess(item.message);
    }
}
```
This guarantees chronological preservation of messages and accurate delay simulations.

---

## 4. Double Trap Arbitration

When a Host bubble and a Client bubble collide with an enemy on the same frame, the state could diverge. To resolve this:

1. **Host-Authority Principle**: The Host acts as the single source of truth for all enemy states.
2. **Bubble Ownership**: Bubbles spawned have an `owner` attribute (`"host"` or `"client"`).
3. **Collision Arbitration**: In the collision routine, Host processes collisions sequentially. The first bubble in the bubble list that intersects an untrapped enemy claims the trap:
```javascript
// On the Host update loop
this._bubbles.forEach(bubble => {
    this._enemies.forEach(enemy => {
        if (!enemy.isDead && !enemy.isTrapped) {
            const dx = Math.abs(bubble.x - enemy.x);
            const dy = Math.abs(bubble.y - enemy.y);
            if (dx < 0.8 && dy < 0.8) {
                bubble.isTrapped = true;
                enemy.isTrapped = true;
                enemy.trappedByBubble = bubble;
                enemy.trappedBy = bubble.owner || 'player1'; // resolve trap owner
            }
        }
    });
});
```
4. **Client Reconciliation**:
   - The Client transmits bubble collision requests to the Host or processes collisions locally using prediction.
   - The Host sends the official trap resolution in the next `state_update` message.
   - The Client receives the update. If the Client's optimistic local state differs from the Host's update (e.g. client thought its bubble trapped the enemy, but Host's update says Host did), the Client **overwrites** its local state with the Host's values. The Client's rejected bubble continues floating safely without trapping the enemy.
