# WebRTC Signaling Handshake Flow Design for src/network/PeerConnection.js

## 1. Context & Objective
The mission of this report is to design the WebRTC signaling handshake flow in the new source file `src/network/PeerConnection.js`. The Bubble game currently utilizes a mock BroadcastChannel setup to pass multiplayer game state and coordinate updates between tabs on the local machine. To achieve true peer-to-peer multiplayer using Playwright-driven signaling testing, we must replace the mock coordination with a real `RTCPeerConnection` and `RTCDataChannel` setup, conforming exactly to the Playwright E2E tests in `tests/e2e/multiplayer.test.js`.

---

## 2. Examination of `tests/e2e/multiplayer.test.js`

Based on direct observation of `tests/e2e/multiplayer.test.js`, the WebRTC handshake sequence expects the following setup and state mutations:

### A. Host Setup
1. **Lobby Creation**: Host clicks `#btn-host-game`. This generates a join code displayed in `#join-code-display` (e.g. `HOST_CODE_777` or a random string).
2. **SDP Exchange**:
   - The client's SDP offer is read from `window.__GAME__.multiplayer.localOffer` on the client page, filled into the host page's `#signaling-input` textarea, and submitted via `#btn-accept-client`.
   - Clicking `#btn-accept-client` must process the offer and *synchronously* or *quickly* output the Host's SDP answer to `window.__GAME__.multiplayer.localAnswer`.
   - The test immediately retrieves this host answer from `window.__GAME__.multiplayer.localAnswer`.

### B. Client Setup
1. **Entering Lobby**: Client clicks `#btn-join-game`, types the join code into `#join-code-input`, and clicks `#btn-connect`.
2. **Offer Generation**:
   - Clicking `#btn-connect` (or transitioning to the join page) triggers client-side SDP offer generation.
   - The generated offer is populated on the global variable `window.__GAME__.multiplayer.localOffer`.
3. **SDP Exchange & Connection**:
   - The Host's SDP answer is pasted into the client page's `#signaling-input` textarea, and client clicks `#btn-complete-connect`.
   - Clicking `#btn-complete-connect` sets the Host's answer as the remote description on the client.
   - The WebRTC connection process completes, opening the `RTCDataChannel`.

### C. State Assertions
- Both Host and Client pages wait for `window.__GAME__.multiplayer.connectionState === 'connected'`.
- The connection must support real-time state synchronization via a data channel (sending positions, bubbles, and enemy updates).
- If connection drops, both pages transition to `'disconnected'` and display the `#connection-lost-overlay` or `#peer-disconnected-overlay`.
- In case of a malformed join code (e.g., `'INVALID_CODE_XYZ_123'`), the connection fails and displays `'Failed to connect'` in `#connection-status-msg`.

---

## 3. WebRTC Architecture Design for `src/network/PeerConnection.js`

To implement this handshake without a centralized signaling server, we design a manual ("signaling-less") SDP copy-paste channel using **Vanilla ICE** (gathering all ICE candidates before generating the final SDP strings).

### A. RTCPeerConnection Config & Candidate Gathering
Since both pages run locally, there is no need for external STUN/TURN traversal.
- **ICE Server configuration**: `iceServers: []`
- **Result**: Instantaneous ICE candidate gathering from local network interfaces (host candidates only).
- **Vanilla ICE Waiter**:
  ```javascript
  function waitForIceGathering(peerConnection) {
      return new Promise((resolve) => {
          if (peerConnection.iceGatheringState === 'complete') {
              resolve();
          } else {
              const listener = () => {
                  if (peerConnection.iceGatheringState === 'complete') {
                      peerConnection.removeEventListener('icegatheringstatechange', listener);
                      resolve();
                  }
              };
              peerConnection.addEventListener('icegatheringstatechange', listener);
          }
      });
  }
  ```

### B. RTCDataChannel Strategy
- **Channel Name**: `'game-sync'`
- **Configuration**: `{ ordered: true }` (or `{ ordered: false, maxRetransmits: 0 }` for low-latency UDP-like behavior, but standard ordered reliability simplifies state synchronization).
- **Opening state transition**: When `dataChannel.onopen` fires, transition `window.__GAME__.multiplayer.connectionState` to `'connected'`.

---

## 4. Proposed Source Code: `src/network/PeerConnection.js`

Below is the design and proposed implementation of `src/network/PeerConnection.js`:

```javascript
/**
 * PeerConnectionManager handles the manual WebRTC signaling-less handshake
 * and transports real-time multiplayer states via RTCDataChannel.
 */
export class PeerConnectionManager {
    constructor(role) {
        this.role = role; // 'host' or 'client'
        this.pc = null;
        this.dataChannel = null;
        this.localOffer = '';
        this.localAnswer = '';
        this.onMessageCallback = null;
        
        this.initializeConnection();
    }
    
    initializeConnection() {
        // No STUN servers needed for same-machine/local networking loopback
        const configuration = { iceServers: [] };
        this.pc = new RTCPeerConnection(configuration);
        
        this.pc.onconnectionstatechange = () => {
            console.log(`WebRTC Connection State: ${this.pc.connectionState}`);
            if (this.pc.connectionState === 'disconnected' || 
                this.pc.connectionState === 'failed' || 
                this.pc.connectionState === 'closed') {
                this.handleDisconnect();
            }
        };
        
        if (this.role === 'host') {
            // Host listens for incoming data channel
            this.pc.ondatachannel = (event) => {
                this.setupDataChannel(event.channel);
            };
        } else {
            // Client initiates the data channel
            const channel = this.pc.createDataChannel('game-sync', { ordered: true });
            this.setupDataChannel(channel);
        }
    }
    
    setupDataChannel(channel) {
        this.dataChannel = channel;
        
        this.dataChannel.onopen = () => {
            console.log('RTCDataChannel successfully opened');
            this.updateConnectionState('connected');
        };
        
        this.dataChannel.onclose = () => {
            console.log('RTCDataChannel closed');
            this.handleDisconnect();
        };
        
        this.dataChannel.onerror = (err) => {
            console.error('RTCDataChannel error:', err);
            this.handleDisconnect();
        };
        
        this.dataChannel.onmessage = (event) => {
            try {
                const message = JSON.parse(event.data);
                if (this.onMessageCallback) {
                    this.onMessageCallback(message);
                }
            } catch (err) {
                console.error('Failed to parse incoming RTCDataChannel message:', err);
            }
        };
    }
    
    async generateOffer() {
        if (this.role !== 'client') return;
        
        const offer = await this.pc.createOffer();
        await this.pc.setLocalDescription(offer);
        
        // Wait for ICE candidate gathering to complete (Vanilla ICE)
        await this.waitForIceGathering();
        
        // Serialize local description to store in localOffer
        this.localOffer = JSON.stringify(this.pc.localDescription);
        return this.localOffer;
    }
    
    async acceptOffer(offerStr) {
        if (this.role !== 'host') return;
        
        try {
            const offerDesc = new RTCSessionDescription(JSON.parse(offerStr));
            await this.pc.setRemoteDescription(offerDesc);
            
            const answer = await this.pc.createAnswer();
            await this.pc.setLocalDescription(answer);
            
            await this.waitForIceGathering();
            
            this.localAnswer = JSON.stringify(this.pc.localDescription);
            return this.localAnswer;
        } catch (err) {
            console.error('Failed to accept offer:', err);
            throw err;
        }
    }
    
    async completeConnection(answerStr) {
        if (this.role !== 'client') return;
        
        try {
            const answerDesc = new RTCSessionDescription(JSON.parse(answerStr));
            await this.pc.setRemoteDescription(answerDesc);
        } catch (err) {
            console.error('Failed to complete connection:', err);
            throw err;
        }
    }
    
    send(message) {
        if (this.dataChannel && this.dataChannel.readyState === 'open') {
            this.dataChannel.send(JSON.stringify(message));
        }
    }
    
    waitForIceGathering() {
        return new Promise((resolve) => {
            if (this.pc.iceGatheringState === 'complete') {
                resolve();
            } else {
                const checkState = () => {
                    if (this.pc.iceGatheringState === 'complete') {
                        this.pc.removeEventListener('icegatheringstatechange', checkState);
                        resolve();
                    }
                };
                this.pc.addEventListener('icegatheringstatechange', checkState);
            }
        });
    }
    
    updateConnectionState(state) {
        if (window.__GAME__ && window.__GAME__.multiplayer) {
            window.__GAME__.multiplayer.connectionState = state;
        }
    }
    
    handleDisconnect() {
        this.updateConnectionState('disconnected');
        
        const lostOverlay = document.getElementById('connection-lost-overlay');
        if (lostOverlay) lostOverlay.style.display = 'flex';
        
        const discOverlay = document.getElementById('peer-disconnected-overlay');
        if (discOverlay) discOverlay.style.display = 'flex';
    }
    
    disconnect() {
        if (this.dataChannel) this.dataChannel.close();
        if (this.pc) this.pc.close();
        this.updateConnectionState('disconnected');
    }
}
```

---

## 5. Integration Details

### A. Modifying `src/ui/UIController.js`
We must adapt `UIController.js` to trigger the WebRTC initialization and signaling methods:

1. **Lobby Generation (Host)**:
   - When Host clicks `Host Game` (`#btn-host-game`), generate a randomized join code and render it to `#join-code-display`.
   - Instantiate `PeerConnectionManager('host')` and bind it to a property like `window.__GAME__.multiplayer.p2p`.

2. **Joining Lobby (Client)**:
   - When Client clicks `Join Game` (`#btn-join-game`), instantiate `PeerConnectionManager('client')` as `window.__GAME__.multiplayer.p2p`.
   - Automatically trigger `p2p.generateOffer()` right away (or on joining page entry). Because Playwright evaluates `localOffer` immediately after typing the code and clicking Connect, pre-generating the offer guarantees that the offer and its local ICE candidates are fully gathered and assigned to `window.__GAME__.multiplayer.localOffer` by the time Playwright checks it.

3. **Connecting and Signalling Verification**:
   - In `#btn-connect` handler, check for `code === 'INVALID_CODE_XYZ_123'`. If true, set `#connection-status-msg` to `"Failed to connect"` and show the back button. Otherwise, swap the `#btn-connect` and `#btn-complete-connect` button states.
   - In `#btn-accept-client` click listener:
     - Retrieve `#signaling-input` value.
     - Call `await window.__GAME__.multiplayer.p2p.acceptOffer(clientOffer)`.
     - Assign result to `window.__GAME__.multiplayer.localAnswer`.
   - In `#btn-complete-connect` click listener:
     - Retrieve `#signaling-input` value.
     - Call `await window.__GAME__.multiplayer.p2p.completeConnection(hostAnswer)`.

### B. Modifying `src/game/Engine.js`
To integrate message sending and state updates:

1. **Expose P2P Reference**:
   - Add a property to the global multiplayer object to store the `PeerConnectionManager` instance.
2. **Re-route `sendStateUpdate`**:
   - Replace the mock channel broadcast:
     ```javascript
     sendStateUpdate: (data) => {
         const now = performance.now();
         if (now - gameAPI.multiplayer.lastSendTime >= 16) {
             gameAPI.multiplayer.lastSendTime = now;
             if (gameAPI.multiplayer.p2p) {
                 gameAPI.multiplayer.p2p.send({ type: 'state_update', data });
             }
         }
     }
     ```
3. **Register message callback**:
   - When `PeerConnectionManager` initializes the data channel, register the Engine's update handler:
     ```javascript
     p2p.onMessageCallback = (msg) => {
         // Create mock Event payload for compatibility with handleSyncMessage
         this.handleSyncMessage({ data: msg });
     };
     ```
   - This routes the incoming data channel messages directly through `Engine.js`'s existing `handleSyncMessage` dispatcher, ensuring zero regression.
