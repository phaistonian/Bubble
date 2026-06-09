# Adversarial Review & Findings — Challenger 4 (Milestone 5)

This report details the adversarial analysis of the wrap-aware position interpolation, double trap conflict resolution, and bubble pop desynchronization under network simulation (lag/latency) in `src/network/SyncManager.js` and `src/game/Engine.js`.

---

## 1. Wrap-Aware Position Interpolation Analysis

### Logic Implementation
In `src/network/SyncManager.js`, the wrap-aware interpolation is implemented as:
```javascript
interpolateWrap(current, target, limit, factor) {
    current = ((current % limit) + limit) % limit;
    target = ((target % limit) + limit) % limit;
    let diff = target - current;
    const halfLimit = limit / 2;
    if (diff > halfLimit) {
        diff -= limit;
    } else if (diff < -halfLimit) {
        diff += limit;
    }
    let next = current + diff * factor;
    if (next < 0) next += limit;
    if (next >= limit) next -= limit;
    return next;
}
```

### Assessment
- **Mathematical Correctness**: The wrapping diff logic correctly finds the shortest path across a periodic boundary of size `limit`. It handles boundaries (e.g. moving from `0.5` to `31.5` with `limit = 32`) by calculating a negative difference (`-1.0`) and moving in the wrapping direction.
- **Jitter / Frame-rate Dependency**: The interpolation factor `factor = 0.2` is a hardcoded constant in `Engine.js` (lines 704, 705, 1009, 1010):
  ```javascript
  enemy.x = this.syncManager.interpolateWrap(enemy.x, enemy.targetX, 32, 0.2);
  ```
  Because `factor` is not scaled by `deltaTime` (e.g. `1 - Math.pow(1 - factor, deltaTime * 60)`), the interpolation speed is frame-rate dependent. Under a low or unstable frame-rate (lag spikes on client), the positions will lag behind their target coordinates in a non-deterministic manner.

---

## 2. Double Trap Conflict Resolution Analysis

### Logic Implementation
- **Authority Model**: The game employs a host-authoritative collision model. In `Engine.js` (lines 942–956), only the Host (or single player) processes bubble-enemy collisions:
  ```javascript
  if (this._mode !== 'multiplayer_client' && !b.isTrapped) {
      this._enemies.forEach(enemy => {
          if (!enemy.isDead && !enemy.isTrapped) {
              const dx = b.x - enemy.x;
              const dy = b.y - enemy.y;
              if (Math.abs(dx) < 0.8 && Math.abs(dy) < 0.8) {
                  b.isTrapped = true;
                  enemy.isTrapped = true;
                  enemy.trappedByBubble = b;
                  enemy.trappedBy = b.owner || 'player1';
              }
          }
      });
  }
  ```
- **Arbitration**: When a client shoots a bubble, the shoot action is forwarded to the Host. If a Host and Client shoot at the same enemy on the same frame, the Host processes their bubbles sequentially based on their order in `this._bubbles`.
  - The first bubble that is processed checks `!enemy.isTrapped` (which is true) and traps the enemy, setting `enemy.isTrapped = true`.
  - The second bubble processed checks `!enemy.isTrapped` (which is now false) and does not trap the enemy.
  - The Host then propagates the final `isTrapped` and `trappedBy` values to the Client via `sendStateUpdate`.

### Assessment
- **Robustness**: This authoritative model prevents dual-ownership/double-trapping bugs. However, there is a key reference-linking bug on the Client:
  - When the Client receives the state update, `applyReceivedState` updates `enemy.isTrapped` and `enemy.trappedBy`, but it **never** sets `enemy.trappedByBubble = b`.
  - Consequently, the Client-side logic that moves the trapped enemy to follow the bubble coordinates (`if (enemy.trappedByBubble) { enemy.x = enemy.trappedByBubble.x; ... }`) is bypassed entirely.
  - While the Client's enemy position still moves (interpolating towards `enemy.targetX` and `enemy.targetY` sent by the Host), this relies purely on host state updates. This results in visual lag of the trapped enemy relative to the client's local bubble representation.

---

## 3. Bubble Pop Desynchronization

### Logic Implementation
- When a bubble is popped on the Host, it sends a `{ type: 'pop_bubble', x, y }` message to the Client.
- The Client's `handleRemotePopBubble` tries to match this to a local bubble using a fixed Euclidean distance threshold of `2.0` units:
  ```javascript
  handleRemotePopBubble: (x, y) => {
      let closestBubble = null;
      let minDistance = 2.0;
      self._bubbles.forEach(b => { ... });
      if (closestBubble) {
          gameAPI.popBubble(closestBubble, true);
      }
  }
  ```

### Assessment (Critical Desynchronization Vulnerability)
Due to network latency, the bubble's position on the Client's screen and the position sent by the Host will diverge. Let's calculate the exact threshold at which the Client fails to pop the bubble:
- Let $L$ be the one-way network latency (in seconds).
- The round-trip delay for a client-spawned bubble to be registered on the host and then popped back on the client is $2L$.
- The distance discrepancy between the Client's local bubble and the Host's pop position is $v \times 2L$, where $v$ is the bubble's velocity.

#### Case A: Vertical Floating Phase ($v = 2.5$ units/sec)
- Discrepancy distance: $2.5 \times 2L = 5L$
- Failure condition: $5L \ge 2.0 \implies L \ge 0.4$ seconds (400ms latency).
- **Result**: Under simulated latencies of **400ms or higher**, a Client-shot bubble popped during its vertical floating phase will **never** be matched on the Client's screen (the distance will be $\ge 2.0$).

#### Case B: Horizontal Shooting Phase ($v = 12.0$ units/sec)
- Discrepancy distance: $12.0 \times 2L = 24L$
- Failure condition: $24L \ge 2.0 \implies L \ge 0.083$ seconds (83ms latency).
- **Result**: Under latencies of **83ms or higher**, any close-range bubble pops (popped during the horizontal phase) will **never** be matched on the Client's screen.

#### Impact of Failure to Match
When a bubble fails to pop on the Client:
1. **Ghost Bubbles**: The client's bubble is not removed from `this._bubbles` and continues to float until its maximum age (5 seconds) is reached.
2. **Missing Collectibles (Fruits)**: In `popBubble`, the Client spawns a fruit locally using `spawnFruitAt(b.x, b.y)`. Because the pop is never triggered, **no fruit is spawned on the Client's screen**.
3. **State Desync**: Since fruit entities are not synced in the Host's `sendStateUpdate`, the client will never see the fruit, resulting in a permanent gameplay state desynchronization.
