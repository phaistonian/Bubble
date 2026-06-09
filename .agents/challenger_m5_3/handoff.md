# Handoff Report: WebRTC Multiplayer & Position Interpolation Verification

This report summarizes the adversarial verification findings for the WebRTC multiplayer features in Milestone 5, including position interpolation, double-trap arbitration, latency simulation, and signaling.

## 1. Observation

Direct observations made in the workspace:

* **File Paths and Lines reviewed**:
  1. `src/network/SyncManager.js`
     - Line 117-129 (`interpolateWrap` implementation):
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
  2. `src/game/Engine.js`
     - Line 587-593 (broken timestamp check on BroadcastChannel handler):
       ```javascript
       } else if (msg.type === 'state_update') {
           const now = performance.now();
           const mp = window.__GAME__.multiplayer;
           if (now - mp.lastReceiveTime >= 10) {
       ```
     - Line 371-377 (popping message broadcast):
       ```javascript
       popBubble: (b, remoteTriggered = false) => {
           if (!remoteTriggered) {
               if (self.pcm) {
                   self.pcm.send(JSON.stringify({ type: 'pop_bubble', x: b.x, y: b.y }));
               }
           }
       ```
     - Line 637-664 (`applyReceivedState` overwrites client score authority).
  3. `src/ui/UIController.js`
     - Line 201 (hiding join back button on connect):
       ```javascript
       if (bJoinBack) bJoinBack.style.display = 'none';
       ```
* **Command Execution**:
  - `npx playwright test tests/e2e/multiplayer.test.js` timed out on execution due to a terminal permission prompt timeout. The logic structure was reviewed instead.

---

## 2. Logic Chain

1. **Interpolation Limits**:
   - `interpolateWrap` computes the modular difference assuming `current` and `target` lie inside `[0, limit)`.
   - If an uninitialized or glitched actor has `current` outside the bounds (e.g., `33`), the check `diff < -halfLimit` does not trigger, and adding/subtracting the limit leads to incorrect snap calculations (`next = 0.4` instead of approaching target `30`).
   - Remote players are initialized to `(0, 0, 0)` but must snap to stage-defined coordinates like `(16, 6, 0)`. The `interpolateWrap` algorithm treats this distance (16) as `halfLimit`, causing a multi-frame visual slide-in rather than an instantaneous spawn.

2. **State Updates & Chain Popping**:
   - When a host pops a bubble, it triggers a chain reaction on both host and client locally. However, since the host only sends the `pop_bubble` message for the *root* bubble, the client relies on its own local bubble coordinates to calculate the proximity chain.
   - If network delay shifts bubble coordinates slightly on the client (e.g., `1.6` instead of `1.4` distance), the chain reaction breaks on the client but completes on the host. This leaves orphaned bubbles in the client scene that are destroyed on the host.
   - Score synchronization uses simple value overriding from host updates. This causes immediate local score changes from client collection to be overridden by host state messages, causing flickering.

3. **UI/UX Control State**:
   - Hiding the `#btn-join-back` button during connecting locks the UI in case of ICE gathering delays or failed WebRTC handshakes, requiring the user to reload the page.
   - Repeatedly clicking `#btn-accept-client` on the host side runs `initialize('host')` which deletes active PeerConnection states.

---

## 3. Caveats

* Playwright tests could not be executed directly on the server due to system command permission timeout. Local execution must be verified via an interactive runner.
* Real-world network characteristics (packet loss, jitter) were not observed dynamically, only simulated using the static code latency queue.

---

## 4. Conclusion

* **Position Interpolation**: Functionally sound for active gameplay but prone to visual slide-in pops on start and snapping teleports when actors initialize outside boundaries.
* **Double Trap Arbitration**: Authoritative state syncing avoids logical double traps but causes visual lag desync. Chain reactions and fruit scores suffer from desyncs and rubberbanding.
* **Latency Queue & BroadcastChannel**: BroadcastChannel contains dead, broken code where uninitialized values prevent message parsing. WebRTC data channel queue works as intended.
* **UI/UX stability**: High risk of soft lock/freeze when connecting over manual signaling.

---

## 5. Verification Method

1. **Verify UI Freeze**:
   - Open the application. Go to Join Game.
   - Enter a valid-formatted code and press Connect.
   - Observe that the Back button vanishes, and if no answer SDP is pasted, the interface remains locked without a way to return to the main menu.
2. **Inspect Code Files**:
   - Check `src/ui/UIController.js` line 201 to see the display configuration for `#btn-join-back`.
   - Check `src/game/Engine.js` line 588 to see the uninitialized `mp.lastReceiveTime` usage.
3. **Local E2E Execution**:
   - Run: `npx playwright test tests/e2e/multiplayer.test.js` under an interactive shell to verify the suite.
