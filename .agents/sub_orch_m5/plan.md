# Implementation Plan — WebRTC Multiplayer (Milestone 5)

This plan details the steps required to implement the WebRTC Peer-to-Peer 2-player multiplayer system.

## 1. WebRTC Peer Connection (`src/network/PeerConnection.js`)
- Implement `PeerConnectionManager` class to wrap `RTCPeerConnection` and `RTCDataChannel`.
- Set configuration `iceServers: []` for instant Vanilla ICE candidate gathering.
- Implement `generateOffer()` to create local offer, set local description, wait for ICE gathering completion, and serialize to `window.__GAME__.multiplayer.localOffer`.
- Implement `acceptOffer(offerStr)` to set remote description, create local answer, wait for ICE gathering completion, and serialize to `window.__GAME__.multiplayer.localAnswer`.
- Implement `completeConnection(answerStr)` to set remote description on the client.
- Handle connection state changes and data channel open/close/message events, updating `window.__GAME__.multiplayer.connectionState`.

## 2. Synchronization & Simulations (`src/network/SyncManager.js`)
- Implement `SyncManager` class to serialize/deserialize game states.
- Implement wrap-aware linear interpolation for smoothing remote player/enemy positions across screen wrap limits (width 32, height 18).
- Implement rate-limiting throttle in `sendStateUpdate(data)` (e.g. 50ms interval) so that rapid update loops do not trigger processing of all packets, maintaining `receivedUpdatesCount` below 100.
- Implement queue-based latency simulation for `window.__GAME__.multiplayer.setNetworkCondition({ latency })` to delay processing of messages chronological order.

## 3. UI Controller Updates (`src/ui/UIController.js`)
- Update Host game click to initialize `PeerConnectionManager('host')` and generate local offer SDP or prepare to accept client offer. Wait, E2E tests:
  - Client joins: enters code, clicks connect -> generates client offer, sets `window.__GAME__.multiplayer.localOffer`.
  - Host accepts client: pastes client offer to host signaling-input, clicks `#btn-accept-client` -> sets Host's `window.__GAME__.multiplayer.localAnswer`.
  - Client completes connection: pastes Host answer into client signaling-input, clicks `#btn-complete-connect`.
- Ensure all click events map to these WebRTC manager calls.

## 4. Game Engine Integration (`src/game/Engine.js`)
- Integrate `PeerConnectionManager` and `SyncManager` into the game engine.
- Expose required window hooks:
  - `window.__GAME__.remotePlayer` representing the other player.
  - `window.__GAME__.hostShootBubble(x)` and `window.__GAME__.clientShootBubble(x)`.
  - `window.__GAME__.enemies[0].trappedBy`.
- Resolve double trap conflict at the Host authoritatively, synchronizing the resolved states to the client.
- Handle disconnection by showing `#connection-lost-overlay` or `#peer-disconnected-overlay` when the WebRTC state becomes disconnected or the window gets unloaded.

## 5. Verification & Audit
- Run the E2E verification tests: `npx playwright test tests/e2e/multiplayer.test.js`.
- Execute a Forensic Auditor to ensure no cheating or fake implementations are present.
