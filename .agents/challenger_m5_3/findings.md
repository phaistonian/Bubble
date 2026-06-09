# Adversarial Findings: WebRTC Multiplayer, Wrap-Aware Interpolation, & Double-Trap Arbitration

This report presents findings from an adversarial white-box review of the WebRTC multiplayer code, physics wrap-around interpolation, double-trap conflict resolution, and the latency queue simulation in `src/network/SyncManager.js`, `src/game/Engine.js`, and `src/game/Physics.js`.

---

## 1. Wrap-Aware Position Interpolation Analysis

The wrap-aware position interpolation is implemented in `SyncManager.js` via the `interpolateWrap` method:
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

### Confirmed Flaws & Edge Cases:
1. **Out-of-Bounds Snapping / Teleportation**:
   If `current` is outside the range `[0, limit)` due to external initialization delay or a physics glitch, the diff calculation gets corrupted. 
   - *Example*: If `current` starts at `33` and `target` is `30`, `diff` is `-3` (not `< -16`), so `next` becomes `33 + (-3 * 0.2) = 32.4`. Since `next >= 32`, it subtracts 32, resulting in `0.4`. The remote entity teleports to `0.4` instead of sliding smoothly to `30`.
2. **Initial Remote Player Spawn Pop**:
   In `Engine.js`, `this.remotePlayer` is initialized with `x = 0, y = 0, targetX = 0, targetY = 0`. When the client connects, the remote player mesh is spawned at `(0,0,0)`. On the first received state update, the host transmits the remote player's true position (e.g., `(16, 6, 0)`). 
   - Because `current = 0` and `target = 16`, the difference is exactly `16` (`halfLimit`). `interpolateWrap` does not adjust the diff, resulting in `next = 0 + 16 * 0.2 = 3.2`. 
   - The remote player then rapidly slides from `0` to `16` over several frames instead of spawning instantly at the correct location. This results in a noticeable visual "slide-in" or "pop" on startup.

---

## 2. Double-Trap Conflict Resolution & State Desync

### Confirmed Flaws & Edge Cases:
1. **Chain Reaction Pop Desync**:
   When a bubble pops, it checks for neighboring bubbles using a recursive/queue-based proximity search (`dist < 1.5`) in `Engine.js` `popBubble()`. 
   - However, the host only broadcasts the `pop_bubble` message for the *initial* bubble clicked/collided with:
     ```javascript
     if (!remoteTriggered) {
         if (self.pcm) {
             self.pcm.send(JSON.stringify({ type: 'pop_bubble', x: b.x, y: b.y }));
         }
     }
     ```
   - The client receives this single `pop_bubble` message and runs the same proximity search locally using the client's local bubble coordinates. 
   - Due to network latency, the exact positions of bubbles on the client and host screens differ slightly. If a neighboring bubble is at distance `1.4` on the host but distance `1.6` on the client, the chain reaction will pop the bubble on the host but leave it alive on the client. This leads to a persistent state desync where bubbles remain in the client's scene that are already destroyed on the host.
2. **Score Rubberbanding / Flickering on Client**:
   When a client collects a fruit, they add the score value locally: `self._score += f.value`. However, the host's authoritative state updates are sent every 50ms and overwrite the client's score:
   ```javascript
   if (data.score !== undefined) {
       this._score = data.score;
   }
   ```
   If the client collects a fruit, their HUD score instantly increases. But because the host has not yet processed the collection (due to network latency), the host sends the old score. This overwrites the client's score, causing the client's score to drop back to the pre-collection value, before jumping back up once the host finally registers the collection.

---

## 3. Latency Queue Simulation

### Confirmed Flaws & Edge Cases:
1. **Broken / Dead Simulation Code in `Engine.js`**:
   `Engine.js` contains a duplicate latency simulation in `handleSyncMessage` (listening on the `BroadcastChannel`):
   ```javascript
   } else if (msg.type === 'state_update') {
       const now = performance.now();
       const mp = window.__GAME__.multiplayer;
       if (now - mp.lastReceiveTime >= 10) { ... }
   ```
   - `mp.lastReceiveTime` is **never initialized** anywhere in `setupGlobalGameState` or the `Engine` constructor. 
   - Therefore, `now - mp.lastReceiveTime` is `NaN`, and `NaN >= 10` is always false. 
   - This prevents any state updates from being processed over the `BroadcastChannel` sync channel. 
   - *Mitigation*: While the real multiplayer data path uses the WebRTC data channel (which maps to `SyncManager`'s correct queue implementation), this remains a major hidden bug/dead-code block in `Engine.js`.

---

## 4. Manual SDP Signaling UI Freeze & Race Conditions

### Confirmed Flaws & Edge Cases:
1. **UX Lock on Connection Start**:
   In `UIController.js`, when a user enters a valid room code and clicks `#btn-connect`, the back button `#btn-join-back` is hidden (`style.display = 'none'`) and `#btn-complete-connect` is shown. 
   - If the connection fails to establish, or if ICE gathering hangs, there is **no way** to cancel or return to the main menu. The client's UI is locked on the connect overlay, forcing a browser refresh.
2. **Host Re-initialization Race Condition**:
   If the Host clicks `#btn-accept-client` multiple times, it calls `pcm.acceptOffer()` repeatedly, which invokes `initialize('host')` on each click. 
   - This destroys the active `RTCPeerConnection` instance and creates a new one. 
   - If the client had already set their remote description and was attempting to connect, the host's re-initialization silently breaks the negotiation state, leaving both players stuck indefinitely.
