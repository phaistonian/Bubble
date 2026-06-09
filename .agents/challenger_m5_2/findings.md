# Findings: Wrap-Aware Position Interpolation and Double Trap Conflict Resolution

Overall Risk Assessment: **HIGH** (due to a synchronization bug where client-initiated bubble pops are not communicated to the host, causing enemies to "resurrect" on the client page).

---

## 1. Wrap-Aware Position Interpolation (`src/network/SyncManager.js`)

The wrap-aware interpolation logic in `SyncManager.interpolateWrap(current, target, limit, factor)` calculates the shortest wrapping direction to avoid stutters or sudden snaps when entities cross screen boundaries.

### Mechanism Analysis
```javascript
interpolateWrap(current, target, limit, factor) {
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

- **Right-to-Left Boundary Crossing (X = 32)**:
  - If target wraps from `31.9` to `0.1` (going right), `diff = 0.1 - 31.9 = -31.8`.
  - Since `-31.8 < -16`, it adjusts: `diff += 32` -> `diff = 0.2`.
  - The next position is `31.9 + 0.2 * 0.2 = 31.94`.
  - As it crosses 32, it wraps to `32.04 - 32 = 0.04`.
  - Result: Smooth monotonic movement. No stutter or backward snaps.
- **Left-to-Right Boundary Crossing (X = 0)**:
  - If target wraps from `0.1` to `31.9` (going left), `diff = 31.9 - 0.1 = 31.8`.
  - Since `31.8 > 16`, it adjusts: `diff -= 32` -> `diff = -0.2`.
  - The next position is `0.1 - 0.2 * 0.2 = 0.06`.
  - As it goes below 0, it wraps to `31.98`.
  - Result: Smooth monotonic backward movement.
- **Y-Axis Boundary Crossing (Y = 18)**:
  - Interpolation uses `limit = 18` for vertical movement, ensuring the same wrapping logic applies smoothly vertically.

### Failure Modes & Constraints
- **Teleportation Stutter**: If an entity teleports or moves by more than `halfLimit` (16 units horizontally, 9 units vertically) in a single tick (e.g. stage transition or respawn), the algorithm incorrectly assumes it wrapped around the closest boundary and interpolates it in the reverse direction across the screen. While not breaking the game permanently, it causes a temporary sliding/wrapping visual effect.

---

## 2. Double Trap Arbitration (`src/game/Engine.js`)

Double trap conflict occurs when two players shoot bubbles that hit the same enemy at or near the same time.

### Mechanism Analysis
- **Host-Authoritative Collision**: Only the host (or a single-player engine instance) runs the collision checks to trap enemies:
  ```javascript
  if (this._mode !== 'multiplayer_client' && !b.isTrapped) { ... }
  ```
  This guarantees that duplicate calculations or latency discrepancies on the client do not result in conflicting trap assignments.
- **Mutual Exclusion**:
  - A bubble only checks collisions if it is not already trapping an enemy (`!b.isTrapped`).
  - An enemy is only trapped if it is not already trapped (`!enemy.isTrapped`).
  - If two bubbles `b1` and `b2` hit an enemy in the same tick:
    1. `b1` is processed first: enemy and `b1` are marked trapped.
    2. `b2` is processed second: since `enemy.isTrapped` is now `true`, `b2` ignores the enemy and continues floating.
  - Result: Single ownership is resolved cleanly and immediately on the host.

### confirmed Critical Vulnerability: Client Bubble Pop Synchronization
While the collision detection for trapping is host-authoritative, the collision detection for **popping** bubbles is run on both client and host pages independently.
```javascript
// Engine.js inside update loop
if (b.isTrapped) {
    const checkPop = (p) => {
        const inside = Math.abs(p.x - b.x) < 0.8 && b.y >= p.y && b.y <= p.y + p.height;
        if (inside) {
            window.__GAME__.popBubble(b);
            return true;
        }
        return false;
    };
    if (checkPop(player)) return false;
    if (this.player2 && checkPop(this.player2)) return false;
}
```

1. **Client-side Pop**:
   - When the client player touches a trapped bubble, the client runs `checkPop(player)` (since `player` is the local client player) and calls `popBubble(b)`.
   - The bubble is destroyed, the enemy is marked dead (`isDead = true`), and the fruit is spawned on the client.
2. **Missing Network Message**:
   - The client does NOT send a message to the host notifying it of the popped bubble.
3. **Missing Host-side Check**:
   - On the host, the client player's position is synchronized into `this.remotePlayer`.
   - However, the host checks collision for `player` (host) and `this.player2` (which is `null` in multiplayer mode).
   - The host does NOT check bubble collisions against `this.remotePlayer`.
4. **Desync / Enemy Resurrection**:
   - Because the host never checks `this.remotePlayer` and never receives a pop message, the bubble remains trapped on the host's screen, and the enemy is still alive.
   - On the next update frame, the host sends the state update to the client with `enemy.isTrapped = true` and `enemy.isDead = false`.
   - The client overwrites their local enemy state, causing the enemy to **resurrect** on the client screen.
5. **Mitigation Suggestion**:
   - In `Engine.js` line 897, the host should check `checkPop(this.remotePlayer)` if multiplayer is active, OR the client should send a network message (e.g. `{ type: 'pop_bubble', id }`) to the host to request/notify bubble pops.
