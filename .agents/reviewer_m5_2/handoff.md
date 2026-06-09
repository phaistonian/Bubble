# Handoff Report — Reviewer 2 (Milestone 5)

## 1. Observation
- **`src/network/SyncManager.js`**: Contains throttling, lag queue, and wrap-aware position interpolation logic:
  - Throttling (lines 24-26):
    ```javascript
    const now = performance.now();
    if (now - this.lastSentTime >= 50) {
        this.lastSentTime = now;
    ```
  - Wrap-aware interpolation (lines 105-112):
    ```javascript
    interpolateWrap(current, target, limit, factor) {
        let diff = target - current;
        const halfLimit = limit / 2;
        if (diff > halfLimit) {
            diff -= limit;
        } else if (diff < -halfLimit) {
            diff += limit;
        }
    ```
- **`src/game/Engine.js`**: Exposes coordinates, handles reconciliation, and runs the main loop:
  - Client state updates overwrite score and level timer (lines 604-610):
    ```javascript
    if (this._mode === 'multiplayer_client') {
        if (data.score !== undefined) {
            this._score = data.score;
        }
        if (data.levelTimer !== undefined) {
            this._levelTimer = data.levelTimer;
        }
    ```
  - Trapping check is restricted to host (lines 872-873):
    ```javascript
    if (this._mode !== 'multiplayer_client' && !b.isTrapped) {
        this._enemies.forEach(enemy => {
    ```
  - Bubble popping only checks `this.player` and `this.player2` (lines 888-897):
    ```javascript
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
- **`tests/e2e/multiplayer.test.js`**: Contains Playwright test suites (such as position sync, shoot sync, lag simulation, and double trap).
- **Zsh Execution**: Playwright E2E tests command `npx playwright test tests/e2e/multiplayer.test.js` timed out on permission prompts.

---

## 2. Logic Chain
- **Client Bubble Pop / Enemy Resurrection**:
  1. On the Client page, the local player's character is stored in `player`. If they touch a trapped bubble, `checkPop(player)` resolves to `true` (Observation: lines 888-897) and calls `popBubble(b)` locally.
  2. This marks the enemy as dead and removes the bubble locally on the Client.
  3. However, no network message is sent to the Host page.
  4. On the Host page, `this.player2` is `null` (Observation: `setupRemotePlayer` only adds a THREE.Group to the scene but does not instantiate `Player2`).
  5. Because `this.player2` is `null`, `checkPop(this.player2)` is never evaluated (Observation: line 897).
  6. Thus, the Host never registers that the Client player popped the bubble, and the Host's copy of the enemy remains trapped and alive.
  7. On the next state update, the Host sends its authoritative enemy states to the Client (Observation: lines 920-926).
  8. The Client's `applyReceivedState` overwrites the local enemy state, setting `isDead = false` and `isTrapped = true` (Observation: lines 611-624).
  9. Consequently, the enemy is resurrected on the Client's screen, causing a major desynchronization.
- **Client Score Overwrite**:
  1. If the Client collects fruit, they receive points locally.
  2. Since the Host sends its authoritative score to the Client (Observation: line 923) and the Client does not send score updates to the Host, the Client's score is immediately overwritten and reset back to the Host's score on the next update (Observation: lines 604-610).
- **Cross-Tab Disconnect Interference**:
  1. A BroadcastChannel named `'bubble_bobble_sync_channel'` is used for broadcasting disconnects.
  2. When any tab unloads, it posts a disconnect event (Observation: line 83).
  3. The listener page unconditionally processes the disconnect and shows `#connection-lost-overlay` (Observation: lines 568-572), regardless of whether it is in a multiplayer session.

---

## 3. Caveats
- Direct execution of E2E tests was blocked due to zsh command permission prompt timeout.
- While the WebRTC signaling and data channel logic structurally align with the test suite expectations, the gameplay synchronization model contains the critical flaws detailed above.

---

## 4. Conclusion
- The WebRTC multi-player infrastructure behaves correctly, but the integration in `Engine.js` has major desynchronization bugs regarding client actions (bubble popping and scoring) and cross-tab interference.
- Verdict is **REQUEST_CHANGES**.

---

## 5. Verification Method
- Execute the Playwright tests to verify WebRTC connection and basic sync functionality:
  ```bash
  npx playwright test tests/e2e/multiplayer.test.js
  ```
- Inspect files:
  - `src/network/SyncManager.js`
  - `src/game/Engine.js`
- Test cases to invalidate the fix:
  - If a Client page pops a trapped bubble, verify if the enemy is successfully killed and does not resurrect on the Client page.
  - Verify that closing a single-player tab does not disconnect another tab playing single-player.
