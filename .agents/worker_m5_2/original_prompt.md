## 2026-06-08T19:02:11Z

Mission:
Fix the WebRTC connection leaks, out-of-order latency jitter, client bubble pop desynchronization (enemy resurrection), client score overwrites (fruit desynchronization), cross-tab BroadcastChannel disconnect interference, and E2E Playwright test race conditions.

Detailed Tasks:

1. In `src/network/PeerConnection.js`:
   - In `initialize(role)`: Check and close any existing peer connection (`this.pc`) and data channel (`this.dataChannel`) before instantiating a new one.
   - In `waitForIceGathering()`: In the `done()` helper, explicitly clear `onicecandidate` callback (`this.pc.onicecandidate = null;`) and remove the listener `icegatheringstatechange`.
   - In `waitForIceGathering()`: Increase the hardcoded fallback timeout from `2000` to `5000` ms to ensure we don't prematurely resolve on slower candidate gathering environments.

2. In `src/network/SyncManager.js`:
   - In `sendStateUpdate(data)`: Include a monotonically increasing `timestamp` (using performance.now() or similar) in the outer payload object:
     ```javascript
     const payload = {
         type: 'state_update',
         timestamp: now,
         data
     };
     ```
   - In the constructor: Initialize `this.lastProcessedTimestamp = 0;`.
   - In `processMessage(message)`: For `'state_update'`, if `message.timestamp` is defined and `message.timestamp < this.lastProcessedTimestamp`, discard the update (return/early exit). Otherwise, set `this.lastProcessedTimestamp = message.timestamp` and process it.
   - In `processMessage(message)`: Handle the `'pop_bubble'` message type:
     ```javascript
     } else if (message.type === 'pop_bubble') {
         if (typeof window.__GAME__.handleRemotePopBubble === 'function') {
             window.__GAME__.handleRemotePopBubble(message.x, message.y);
         }
     }
     ```

3. In `src/game/Engine.js`:
   - Constructor: Set `this.remotePlayer = { x: 0, y: 0, z: 0, targetX: 0, targetY: 0, height: 1.6, mesh: null };` so that `.height` is defined for remote player collision checks.
   - Guard BroadcastChannel events: In the unload listeners and `handleSyncMessage`'s `'disconnect'` handler, ensure they only close connections/channels or show the `#connection-lost-overlay` if the game is actually in multiplayer mode (i.e. `this._mode === 'multiplayer_host' || this._mode === 'multiplayer_client'`).
   - Sync Bubble Popping:
     - Inside the main update loop, when iterating and updating `this._bubbles`:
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
           if (this._mode === 'multiplayer_host' && this.remotePlayer && checkPop(this.remotePlayer)) return false;
       }
       ```
     - In `popBubble(b, remoteTriggered = false)`: Add a `remoteTriggered` parameter. If `!remoteTriggered`, send a `{ type: 'pop_bubble', x: b.x, y: b.y }` message via `this.pcm` (if connected).
     - In `setupGlobalGameState()`: Expose `handleRemotePopBubble(x, y)`:
       Find the closest bubble in `self._bubbles` within a distance threshold of `2.0` and call `gameAPI.popBubble(closestBubble, true)`.
   - Sync Score & Fruits:
     - In `checkFruitCollisions()`:
       ```javascript
       checkFruitCollisions: () => {
           self._fruits = self._fruits.filter(f => {
               let insideLocal = false;
               const p1 = self.player;
               const p2 = self.player2;
               const rp = self.remotePlayer;
               
               if (p1 && Math.abs(p1.x - f.x) < 1.0 && f.y >= p1.y - 0.5 && f.y <= p1.y + p1.height) {
                   insideLocal = true;
               }
               if (!insideLocal && p2 && Math.abs(p2.x - f.x) < 1.0 && f.y >= p2.y - 0.5 && f.y <= p2.y + p2.height) {
                   insideLocal = true;
                }

               let insideRemote = false;
               if (window.__GAME__.multiplayer && window.__GAME__.multiplayer.connectionState === 'connected' && rp) {
                   if (Math.abs(rp.x - f.x) < 1.0 && f.y >= rp.y - 0.5 && f.y <= rp.y + (rp.height || 1.6)) {
                       insideRemote = true;
                   }
               }

               if (insideLocal || insideRemote) {
                   if (insideLocal || (self._mode === 'multiplayer_host' && insideRemote)) {
                       self._score += f.value;
                   }
                   if (f.mesh) self.rendererInstance.scene.remove(f.mesh);
                   return false;
               }
               return true;
           });
       },
       ```

4. In `tests/e2e/multiplayer.test.js`:
   - Clean up race conditions in Playwright tests: In every test where `btn-connect` or `btn-accept-client` is clicked, wait for the corresponding SDP to become non-empty before evaluating it:
     ```javascript
     await clientPage.click('#btn-connect');
     await clientPage.waitForFunction(() => window.__GAME__.multiplayer.localOffer !== '');
     const clientOffer = await clientPage.evaluate(() => window.__GAME__.multiplayer.localOffer);
     ```
     And:
     ```javascript
     await page.click('#btn-accept-client');
     await page.waitForFunction(() => window.__GAME__.multiplayer.localAnswer !== '');
     const hostAnswer = await page.evaluate(() => window.__GAME__.multiplayer.localAnswer);
     ```
