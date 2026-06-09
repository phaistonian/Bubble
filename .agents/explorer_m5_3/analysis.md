# Multiplayer Integration Analysis (Milestone 5.3)

This analysis details the proposed layout and integration design for wiring the `PeerConnection` and `SyncManager` into the core game loop (`src/game/Engine.js`) and UI management (`src/ui/UIController.js`) of Bubble Bobble 3D, while preserving single-player offline play and existing E2E tests.

---

## 1. Inventory of Multiplayer Hooks in `src/game/Engine.js`

The following hooks currently handle multiplayer state:
- **`this.syncChannel` (Line 24 & Line 79)**: BroadcastChannel used for local tab synchronization (`bubble_bobble_sync_channel`). In the real implementation, this will be bypassed/co-exist with `RTCPeerConnection` for backward compatibility or direct page communication.
- **`this.remotePlayer` (Line 36)**: Object representing remote player coordinates and 3D mesh (`{ x, y, z, targetX, targetY, mesh }`).
- **`setupGlobalGameState()` (Lines 135–465)**:
  - Binds properties like `player2`, `remotePlayer`, `mode` (`single_player` | `multiplayer_host` | `multiplayer_client`).
  - Sets up the `multiplayer` namespace under `window.__GAME__.multiplayer` exposing `connectionState`, `localOffer`, `localAnswer`, `latency`, and `receivedUpdatesCount`.
  - Defines `sendStateUpdate(data)` which throttles packet sending to a minimum interval of 16ms using `performance.now()`.
- **`handleSyncMessage(event)` (Lines 491–531)**:
  - Binds incoming signals to game actions. On `connect_accepted` or `connect_completed`, sets the status to `'connected'`, calls `setupRemotePlayer()`, hides overlays, and starts the game.
  - Applies position updates via `applyStateUpdate(data)` with latency delay if simulated.
  - Spawns bubbles remotely on `'shoot_bubble'`.
  - Shows connection-lost overlay on `'disconnect'`.
- **`setupRemotePlayer()` (Lines 533–551)**:
  - Generates the 3D box geometry for the remote player, adds it to the scene, and binds it to `this.remotePlayer.mesh`.
- **`applyStateUpdate(data)` (Lines 553–575)**:
  - Applies remote player x/y coordinates and (for client) authoritative enemy states from host.
- **`animate()` Loop (Lines 730–907)**:
  - Periodically checks player-to-player collision (Lines 831–845).
  - Periodically sends player states (Lines 846–859) on every frame: host broadcasts position and enemies, client broadcasts only position.
  - Interpolates remote player position towards target coordinates by a factor of `0.1` per frame (Lines 860–868).

---

## 2. Inventory of Multiplayer Hooks in `src/ui/UIController.js`

The UI controllers handle the multiplayer host/join flow:
- **`btn-host-game` (Lines 99–112)**:
  - Mode shifts to `'multiplayer_host'`.
  - Displays code (e.g., `'HOST_CODE_777'`).
  - Sets `window.__GAME__.multiplayer.localOffer` (to simulate manual copy-paste of client SDP in WebRTC).
- **`btn-play-offline` (Lines 114–128)**:
  - Sets mode to `'single_player'` and starts the game offline, ensuring standard gameplay doesn't block.
- **`btn-join-game` (Lines 130–148)**:
  - Mode shifts to `'multiplayer_client'`. Resets join inputs and overlays.
- **`btn-connect` (Lines 183–202)**:
  - Validates code (fails if `'INVALID_CODE_XYZ_123'`).
  - Sets client's `localOffer`.
- **`btn-accept-client` (Lines 204–226)**:
  - On Host, sets `localAnswer` and `connectionState` to `'connected'`.
  - Broadcasts `'connect_accepted'` via `syncChannel`.
- **`btn-complete-connect` (Lines 228–249)**:
  - On Client, sets `connectionState` to `'connected'`.
  - Broadcasts `'connect_completed'` via `syncChannel`.
- **`btn-disconnect-ok` / `btn-peer-disc-ok` (Lines 279–291)**:
  - Cleanly exits back to main menu.
- **`textarea#signaling-input` (Lines 13–22)**:
  - A shared container `#signaling-container` is displayed during Host/Join screens to allow manually pasting SDP offers/answers.

---

## 3. WebRTC Integration & Layout Design

To transition from `BroadcastChannel` to a real serverless WebRTC connection, we introduce `PeerConnection` and `SyncManager`. The handshake sequence is driven entirely by the manual paste area inside `#signaling-input`.

### A. Handshake Flow (Client as Offerer, Host as Answerer)
The E2E tests assert the manual transfer of SDPs. The WebRTC integration must match this sequence:

```
[ Client Page ]                                        [ Host Page ]
1. Clicks "#btn-join-game"                             1. Clicks "#btn-host-game"
2. Enters Join Code & clicks "#btn-connect"               - Calls peerConnection.initiateHost()
   - Calls peerConnection.initiateJoin()
   - Creates RTCDataChannel
   - Creates SDP Offer
   - Gathers ICE candidates
   - Populates window.__GAME__.multiplayer.localOffer      
3. Reads clientOffer (via Test or User Copy) ------->  4. Pastes clientOffer into "#signaling-input"
                                                          - Clicks "#btn-accept-client"
                                                          - Calls peerConnection.acceptClientOffer(offerSdp)
                                                          - Sets remote description
                                                          - Creates SDP Answer
                                                          - Gathers ICE candidates
                                                          - Populates window.__GAME__.multiplayer.localAnswer
5. Pastes hostAnswer into "#signaling-input" <------- 6. Reads hostAnswer (via Test or User Copy)
   - Clicks "#btn-complete-connect"
   - Calls peerConnection.completeConnection(answerSdp)
   - Sets remote description
7. Connection Establishes. RTCDataChannel opens.
   - Triggers "onopen" event on both peers
   - Sets connectionState = 'connected'
   - Spawns remote player mesh
   - Starts multiplayer game loop
```

### B. Event Listener Binding & Overlay Triggers
The `PeerConnection` class wraps `RTCPeerConnection` and `RTCDataChannel`. The listeners map directly to the engine and UI state updates:

- **`RTCDataChannel.onopen`**:
  - Sets `window.__GAME__.multiplayer.connectionState = 'connected'`.
  - Calls `_setupRemotePlayer()` in `Engine.js`.
  - Hides UI overlays, reveals HUD, and invokes `startGame()`.
- **`RTCDataChannel.onclose` / `onerror`**:
  - Sets `window.__GAME__.multiplayer.connectionState = 'disconnected'`.
  - Triggers the `#connection-lost-overlay` by setting `style.display = 'flex'`.
  - Clears `this.remotePlayer.mesh` from the scene.
- **`RTCDataChannel.onmessage`**:
  - De-serializes message payload (`JSON.parse`).
  - Delays execution if `latency > 0` (simulated latency spikes).
  - Routes message to `SyncManager.deserializeState` or event handlers (e.g., shooting a bubble).
- **`RTCPeerConnection.onconnectionstatechange`**:
  - Triggers cleanup and `#connection-lost-overlay` if the connection state changes to `'disconnected'`, `'failed'`, or `'closed'`.

---

## 4. SyncManager Details & Rate Throttling

`SyncManager` decouples state serialization/deserialization from the main game loop:
- **Throttling**: The sender throttling in `sendStateUpdate(data)` (Lines 846–859) must be preserved. If `now - lastSendTime < 16ms`, the update is dropped. This guarantees that `receivedUpdatesCount` remains below 100 on the receiving peer even if the sender tries to loop update messages, satisfying the `T2_NET_05` rate-limiting test.
- **Interpolation**: Client uses exponential slide interpolation (`current + (target - current) * 0.1` per frame) to smooth remote player coordinates. This prevents snapping and maintains sliding behavior when latency is simulated (tested in `T2_NET_02`).
- **Conflict Resolution (Double Trap)**:
  - Host is the authoritative peer.
  - When Host or Client fires a bubble, it spawns locally and notifies the other peer via the data channel.
  - If a bubble hits an enemy, the event is checked. On Host, it immediately traps the enemy and assigns `enemy.trappedBy = 'player1'` (if host) or `'player2'` (if client).
  - If Client detects a hit locally, it sends a trap request to Host. Host arbitrates: if the enemy is already trapped, Host rejects it. Host broadcasts the authoritative state update, forcing Client to sync `isTrapped` and `trappedBy` to Host's resolved state. This satisfies the double trap test `T2_NET_03`.

---

## 5. Backward Compatibility & Test Verification

To ensure that single-player offline play and existing E2E tests are preserved:
1. **Fallback Message Channel**: Implement a fallback to the existing `BroadcastChannel` communication if `peerConnection` is not active. This ensures that any tests relying on simple tab synchronization still function and prevents breaking any offline or local multiplayer mocks.
2. **Offline Start**: If `mode === 'single_player'`, bypass all WebRTC state initialization and data channel checks in the game loop (`animate()`).
3. **No CI Blocker**: Ensure the signaling paste area and inputs remain exactly as defined in `index.html` (e.g., `#signaling-input`, `#btn-connect`, `#btn-complete-connect`, `#btn-accept-client`) so that Playwright can locate elements and drive the handshake as it currently does.
