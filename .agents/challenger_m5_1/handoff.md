# Handoff Report — WebRTC and Latency Simulation Verification

**Date**: 2026-06-08T18:59:00Z  
**Agent**: Challenger 1 (critic, specialist)  
**Working Directory**: `/Users/gp/www/Bubble/.agents/challenger_m5_1`  

---

## 1. Observation

- **WebRTC candidate gathering timeout**:
  - File: `/Users/gp/www/Bubble/src/network/PeerConnection.js`
  - Lines 101-102:
    ```javascript
    setTimeout(done, 2000);
    ```
  - Resolves the promise returned by `waitForIceGathering` after exactly 2 seconds regardless of the gathering state.

- **RTCPeerConnection overwriting without cleanup**:
  - File: `/Users/gp/www/Bubble/src/network/PeerConnection.js`
  - Lines 14-15:
    ```javascript
    this.pc = new RTCPeerConnection(config);
    ```
  - This is called inside `initialize(role)` without first checking if `this.pc` is already active and closing it.

- **Playwright Test Immediate Evaluation**:
  - File: `/Users/gp/www/Bubble/tests/e2e/multiplayer.test.js`
  - Lines 45-48:
    ```javascript
    await clientPage.click('#btn-connect');

    // Sync SDP/WebRTC signals (simulating signaling channel through the E2E script)
    const clientOffer = await clientPage.evaluate(() => window.__GAME__.multiplayer.localOffer);
    ```
  - Similarly on lines 50-52:
    ```javascript
    await page.click('#btn-accept-client');

    const hostAnswer = await page.evaluate(() => window.__GAME__.multiplayer.localAnswer);
    ```
  - The test reads `localOffer` and `localAnswer` immediately after a click trigger without waiting for the asynchronous ICE gathering or SDP creation to complete.

- **SyncManager Latency simulation queue sorting**:
  - File: `/Users/gp/www/Bubble/src/network/SyncManager.js`
  - Lines 55-58:
    ```javascript
    if (this.latency > 0) {
        const deliveryTime = performance.now() + this.latency;
        this.incomingQueue.push({ deliveryTime, message });
        this.incomingQueue.sort((a, b) => a.deliveryTime - b.deliveryTime);
    ```

- **SyncManager Update Loop Dependency**:
  - File: `/Users/gp/www/Bubble/src/network/SyncManager.js`
  - Lines 64-69:
    ```javascript
    update() {
        const now = performance.now();
        while (this.incomingQueue.length > 0 && this.incomingQueue[0].deliveryTime <= now) {
            const item = this.incomingQueue.shift();
            this.processMessage(item.message);
        }
    }
    ```
  - Driven by the rendering loop (`Engine.animate()`), which pauses when the tab goes into the background.

- **Lack of state sequence checking**:
  - File: `/Users/gp/www/Bubble/src/game/Engine.js`
  - Lines 599-626 (`applyReceivedState`):
    - Reads incoming positions and states directly without comparing any packet sequence or timestamp.

---

## 2. Logic Chain

1. **E2E Flakiness**:
   - Because `waitForIceGathering` introduces an asynchronous operation (including a 2-second timeout) before generating the offer, `localOffer` is not populated instantaneously.
   - Because `multiplayer.test.js` executes `evaluate` on `localOffer` immediately after clicking `#btn-connect`, if the JavaScript execution in the browser does not complete the SDP creation before Playwright queries it, the test will extract an empty string.
   - Feeding an empty string into `acceptOffer` throws an exception, failing connection establishment.
   - Therefore, the WebRTC E2E tests suffer from a significant race condition that leads to flakiness.

2. **Early Timeout Connection Failure**:
   - On slow or complex network interfaces (e.g. active VPN tunnels or virtual network adapters), candidate discovery takes more than 2 seconds.
   - Because `waitForIceGathering` fires `done()` at 2 seconds, the offer/answer is generated containing only a subset of candidates.
   - Since the signaling channel is non-live (manual copy-paste), missing candidates are never shared.
   - Therefore, connection establishment will fail in these environments.

3. **Out-of-Order snaps**:
   - Under dynamic latency changes (e.g. latency drops from 400ms to 0ms), a newer message receives a delivery time smaller than an older message already in the queue.
   - `incomingQueue.sort` places the newer message first.
   - `update()` processes the newer state update first, then the older state update.
   - Because `applyReceivedState` lacks packet sequence verification, the older state update is applied *after* the newer one, causing the player to snap backward in time.

4. **Background tab CPU Spikes**:
   - When a tab is backgrounded, `Engine.animate()` is paused, so `SyncManager.update()` is not called.
   - The WebRTC data channel continues to receive packets and appends them to `incomingQueue`.
   - When the tab is refocused, `update()` is called, and `performance.now()` is larger than the delivery times of all accumulated messages.
   - The `while` loop processes all accumulated messages sequentially in a single frame, leading to CPU spikes and lag.

---

## 3. Caveats

- **Network Restrictions**: Due to code-only sandbox restrictions and permission timeout on commands (due to headless run with no user interface for terminal permission prompt), the Playwright test commands could not be executed directly on the host system. All observations and conclusions are based on static analysis of the source code and the Playwright test logs from prior runs in `playwright-report/` and `test-results/`.

---

## 4. Conclusion

The WebRTC connection establishment and SyncManager latency simulation contain critical logical flaws (race conditions in the E2E tests, potential connection failures in slow networks, out-of-order execution bugs on latency spikes, and CPU spikes on background tabs) that compromise the robustness of the system. While the host-authoritative collision arbitration resolves the double trap conflict correctly, the signaling loop and packet processing queue require defensive modifications to prevent flakiness and synchronization bugs.

---

## 5. Verification Method

To verify these findings:
1. **To verify E2E Flakiness**:
   - Inspect the Playwright tests in `tests/e2e/multiplayer.test.js` (lines 45-55) and check if any wait condition (e.g., `waitForFunction`) exists between clicking `#btn-connect` and reading the SDP.
2. **To verify out-of-order snapping**:
   - Set latency to 400ms, send update A, then set latency to 0ms, send update B. Observe that update B is processed before update A.
3. **To verify background tab queue build-up**:
   - Open a multiplayer session, background one tab for 30 seconds while moving the player on the other tab, then refocus the backgrounded tab and inspect CPU performance/frame drop logs.
