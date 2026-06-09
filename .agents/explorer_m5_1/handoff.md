# Handoff Report — WebRTC Signaling Handshake Flow

## 1. Observation
- In `tests/e2e/multiplayer.test.js` lines 48–57, the E2E test coordinates the WebRTC SDP handshake by retrieving the offer from the client, pasting it into the host's `#signaling-input`, clicking `#btn-accept-client`, retrieving the host's answer, pasting it into the client's `#signaling-input`, and clicking `#btn-complete-connect`:
  ```javascript
  const clientOffer = await clientPage.evaluate(() => window.__GAME__.multiplayer.localOffer);
  await page.fill('#signaling-input', clientOffer);
  await page.click('#btn-accept-client');

  const hostAnswer = await page.evaluate(() => window.__GAME__.multiplayer.localAnswer);
  await clientPage.fill('#signaling-input', hostAnswer);
  await clientPage.click('#btn-complete-connect');

  await page.waitForFunction(() => window.__GAME__.multiplayer.connectionState === 'connected');
  await clientPage.waitForFunction(() => window.__GAME__.multiplayer.connectionState === 'connected');
  ```
- In `src/ui/UIController.js` lines 195–197 and 207–210, the current interface hardcodes mock strings for the offers/answers and connectionState to simulate a connection for the E2E test setup:
  ```javascript
  if (window.__GAME__ && window.__GAME__.multiplayer) {
      window.__GAME__.multiplayer.localOffer = 'offer-client-' + Date.now();
  }
  ...
  if (window.__GAME__ && window.__GAME__.multiplayer) {
      window.__GAME__.multiplayer.localAnswer = 'answer-host-' + Date.now();
      window.__GAME__.multiplayer.connectionState = 'connected';
  }
  ```
- In `src/game/Engine.js` line 24 and 448, the game uses a local `BroadcastChannel` to sync coordinates and updates:
  ```javascript
  this.syncChannel = new BroadcastChannel('bubble_bobble_sync_channel');
  ...
  self.syncChannel.postMessage({ type: 'state_update', data });
  ```

## 2. Logic Chain
1. To satisfy the requirements of a real WebRTC connection without breaking the existing Playwright E2E test structure, we must create a class/module in `src/network/PeerConnection.js` utilizing `RTCPeerConnection` and `RTCDataChannel`.
2. Because there is no signaling server to exchange candidates interactively, we must implement "Vanilla ICE" (gathering all local candidates before serializing/exposing the offer or answer).
3. Setting `iceServers: []` ensures candidate gathering completes near-instantly (under a few milliseconds) as only local interface addresses are queried, minimizing latency and preventing timeouts during test runs.
4. Pre-generating the client offer as soon as the client transitions to the join screen ensures that the local offer is fully populated with its ICE candidates by the time the Playwright test evaluates `window.__GAME__.multiplayer.localOffer`.
5. Bridging the `RTCDataChannel`'s message reception event with the existing `Engine.js` message dispatcher (`handleSyncMessage`) allows seamless migration from the mock BroadcastChannel to WebRTC without regression.

## 3. Caveats
- Testing was restricted to static analysis of the files since shell command executions (`run_command`) timed out waiting for user approval.
- We assume that the browsers running the tests support standard WebRTC `RTCPeerConnection` and `RTCDataChannel` APIs, which is true for the Playwright Chromium instances.
- The design focuses on single-machine testing environments where no STUN/TURN traversal is required. If deploying over WAN, a STUN server URL must be added to the `iceServers` configuration.

## 4. Conclusion
We have completed the detailed design and architectural planning for `src/network/PeerConnection.js`. The proposed design provides a robust manual signaling flow utilizing Vanilla ICE and empty `iceServers` configuration for fast connection establishment, which can be drop-in replaced into the current codebase by updating `UIController.js` and `Engine.js`.

## 5. Verification Method
To independently verify the design:
1. **Inspected Files**:
   - `/Users/gp/www/Bubble/tests/e2e/multiplayer.test.js`
   - `/Users/gp/www/Bubble/src/ui/UIController.js`
   - `/Users/gp/www/Bubble/src/game/Engine.js`
2. **Project Test Command**:
   - Run `npm run test:e2e` to verify the multiplayer tests pass after implementing the proposed design changes.
