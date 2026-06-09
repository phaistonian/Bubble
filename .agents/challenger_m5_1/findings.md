# Findings — WebRTC Connection and Packet Latency Simulation Review

This report presents an adversarial review of the WebRTC connection establishment, candidate gathering, and packet latency simulation implementation.

## Challenge Summary

**Overall risk assessment**: MEDIUM

---

## Findings & Challenges

### 1. [High] WebRTC Signaling Race Condition in E2E Playwright Tests
- **Assumption challenged**: The Playwright multiplayer test suite assumes that when the test clicks `#btn-connect` or `#btn-accept-client`, the local offer or answer SDP is immediately available for extraction.
- **Attack scenario**: In `tests/e2e/multiplayer.test.js`, the test clicks `#btn-connect` to trigger `generateOffer()`. Immediately in the next line, it runs `await clientPage.evaluate(() => window.__GAME__.multiplayer.localOffer)`. Because `generateOffer()` calls `await this.waitForIceGathering()`, which waits for ICE candidates to gather, the offer SDP is not populated instantly. If gathering takes even a few milliseconds, the test extracts an empty string `""` as `clientOffer`, causing the subsequent host SDP acceptance to fail and the test to hang.
- **Blast radius**: High flakiness and connection failure in all E2E multiplayer tests under virtualized CI or heavy CPU load.
- **Mitigation**: Update the test scripts to wait until the SDP is generated:
  ```ts
  await clientPage.click('#btn-connect');
  await clientPage.waitForFunction(() => window.__GAME__.multiplayer.localOffer !== '');
  const clientOffer = await clientPage.evaluate(() => window.__GAME__.multiplayer.localOffer);
  ```

### 2. [Medium] ICE Candidate Gathering Hard Timeout causing Connection Failures
- **Assumption challenged**: The connection establishment assumes that 2 seconds is always sufficient to gather all network candidates.
- **Attack scenario**: In `PeerConnection.js:waitForIceGathering()`, a hardcoded `setTimeout(done, 2000)` resolves the gathering promise. In complex environments (VPNs, virtual adapters, or slow DNS resolutions), candidate gathering can take longer than 2 seconds. When the timeout fires early, the offer/answer SDP is read with missing candidates. Since the signaling is manual copy-paste (non-trickle), the remote peer will never receive the missing candidates, causing connection establishment to fail.
- **Blast radius**: Intermittent or total connection failure for players on complex local networks.
- **Mitigation**: Increase the timeout to `5000` ms, or implement a state listener that warns the user/test framework if candidates are gathered after the initial SDP generation.

### 3. [Medium] Out-of-Order Packet Processing on Latency Fluctuations
- **Assumption challenged**: Network updates will always arrive and be processed in chronological order.
- **Attack scenario**: In `SyncManager.js:receiveMessage()`, latency is simulated using:
  ```js
  const deliveryTime = performance.now() + this.latency;
  this.incomingQueue.push({ deliveryTime, message });
  ```
  If `this.latency` drops suddenly (e.g. from 400ms to 0ms), newer packets will receive a smaller `deliveryTime` than older packets already in the queue. They will be sorted first and processed out-of-order. Because `Engine.js:applyReceivedState()` does not perform any tick sequence or timestamp validation, the older packet will be processed last, causing the remote player/enemies to snap backward in time.
- **Blast radius**: Jittery movement and visual snaps during network condition transitions.
- **Mitigation**: Include a monotonically increasing sequence/tick number in the state update payloads, and discard any incoming packet whose tick is older than the last processed tick.

### 4. [Medium] Memory & Socket Leak due to Peer Connection Re-initialization
- **Assumption challenged**: Clicking host/client buttons or reconnecting cleans up previous connection states.
- **Attack scenario**: In `PeerConnection.js:initialize()`, a new `RTCPeerConnection` is instantiated:
  ```js
  this.pc = new RTCPeerConnection(config);
  ```
  There is no check to close any existing connection before overwriting `this.pc`. If a player clicks Host/Join, cancels, and clicks again, the previous `RTCPeerConnection` instance remains active in the background, keeping sockets and ports bound.
- **Blast radius**: Resource exhaustion and potential port allocation failures after multiple retry attempts.
- **Mitigation**: Explicitly check and close the old peer connection before re-initializing:
  ```js
  if (this.pc) {
      try { this.pc.close(); } catch(e) {}
  }
  ```

### 5. [Low] Background Tab Packet Accumulation and CPU Spikes
- **Assumption challenged**: The game loop is always active to drain the network message queue.
- **Attack scenario**: `SyncManager.update()` is called inside the `requestAnimationFrame` loop. When the browser tab goes to the background, `requestAnimationFrame` is throttled or paused. However, WebRTC datachannel listeners continue to receive packets and push them to `incomingQueue`. When the tab is refocused, hundreds of accumulated packets are processed in a single tick, causing a massive CPU spike, game freeze, and rapid snap animations.
- **Blast radius**: Temporary UI freeze and erratic animations upon tab focus.
- **Mitigation**: Check if the queue size exceeds a threshold (e.g., > 10 updates) and discard all but the latest state update before processing.

---

## Playwright Test Suite Verdict
The E2E test suite correctly models a host-authoritative collision arbitration schema where the client skip local collision resolution and relies entirely on host updates. This resolves double trap conflicts robustly. However, the E2E script suffers from race conditions (Challenge 1) and hardcoded timeouts (reported by `reviewer_test_suite_1`), rendering it highly susceptible to flakiness under system load.
