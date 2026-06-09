# Scope: WebRTC Multiplayer (Milestone 5)

## Architecture
Milestone 5 introduces WebRTC Peer-to-Peer 2-player multiplayer. The synchronization architecture connects the local host and remote client without a central server.
- **PeerConnection**: Wraps `RTCPeerConnection`. Manages SDP offer/answer states, ICE candidates (using a local manual copy-paste exchange), data channel (`RTCDataChannel`), and connection states.
- **SyncManager**: Responsible for serializing local game state and inputs into lightweight packets, and deserializing incoming packets. Implements position interpolation (for lag compensation) and rate throttling.
- **Engine (Host/Client)**: Orchestrates the game loop. If Host, acts as authority for enemy states and global state. If Client, synchronizes inputs and coordinates.
- **UIController**: Binds buttons, text inputs/textareas, and overlays (`#connection-lost-overlay`, join overlay, host overlay) to WebRTC states.

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M5.1 | PeerConnection | Setup RTCPeerConnection and data channel logic in `src/network/PeerConnection.js` | None | DONE |
| M5.2 | SyncManager | Game state serialization/deserialization, throttling, and interpolation | M5.1 | DONE |
| M5.3 | UI & Engine Integration | Wire PeerConnection and SyncManager to `src/game/Engine.js` and `src/ui/UIController.js` | M5.2 | DONE |
| M5.4 | Multiplayer Features | Bubble shooting, conflict resolution (enemy trappedBy), network conditions, and connection loss overlays | M5.3 | DONE |
| M5.5 | Verification & Audit | Run playwright tests (`tests/e2e/multiplayer.test.js`) and Forensic Auditor | M5.4 | DONE |

## Interface Contracts

### PeerConnection ↔ Engine / UI
- `peerConnection.initiateHost()`: Sets up host RTCPeerConnection, creates data channel, generates local offer SDP, and sets `window.__GAME__.multiplayer.localOffer`.
- `peerConnection.initiateJoin()`: Sets up client RTCPeerConnection, generates client SDP offer, and sets `window.__GAME__.multiplayer.localOffer`.
- `peerConnection.acceptClientOffer(offerSdp)`: Host sets remote description and generates local answer SDP in `window.__GAME__.multiplayer.localAnswer`.
- `peerConnection.completeConnection(answerSdp)`: Client sets remote description to complete WebRTC handshake.
- `peerConnection.send(message)`: Sends serialized state/event via RTCDataChannel.
- `peerConnection.onMessage(callback)`: Event listener callback when data channel receives messages.

### SyncManager ↔ Engine
- `syncManager.serializeState()`: Returns compact state representation of player, bubbles, enemies, fruits, etc.
- `syncManager.deserializeState(data)`: Processes incoming state data.
- `syncManager.interpolatePlayer(remotePlayer, deltaTime)`: Smoothly updates remote player position toward target coords.
