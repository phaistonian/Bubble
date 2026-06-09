# Handoff Report — State Synchronization & Network Simulation Design

## 1. Observation

Direct observations from the Bubble Bobble 3D codebase and test suite:

- **Source File Structure**: `find_by_name` in `/Users/gp/www/Bubble/src` returned that `src/network/SyncManager.js` does not exist yet.
- **Player State & Remote Player**:
  - `src/game/Engine.js` line 36 shows remote player structure:
    ```javascript
    this.remotePlayer = { x: 0, y: 0, z: 0, targetX: 0, targetY: 0, mesh: null };
    ```
  - `src/game/Engine.js` lines 861–868 defines remote player interpolation:
    ```javascript
    if (this.remotePlayer && this.remotePlayer.mesh) {
        const rp = this.remotePlayer;
        if (rp.targetX !== undefined) {
            rp.x += (rp.targetX - rp.x) * 0.1;
            rp.y += (rp.targetY - rp.y) * 0.1;
            rp.mesh.position.set(rp.x, rp.y, rp.z);
        }
    }
    ```
- **Entity Update Throttling**:
  - `src/game/Engine.js` line 444–451 shows existing state update throttle:
    ```javascript
    sendStateUpdate: (data) => {
        const now = performance.now();
        if (now - gameAPI.multiplayer.lastSendTime >= 16) {
            gameAPI.multiplayer.lastSendTime = now;
            self.syncChannel.postMessage({ type: 'state_update', data });
        }
    },
    ```
- **Multiplayer Requirements & Test Assertions**:
  - `tests/e2e/multiplayer.test.js` line 193 simulates latency using:
    ```javascript
    await clientPage.evaluate(() => window.__GAME__.multiplayer.setNetworkCondition({ latency: 400 }));
    ```
  - `tests/e2e/multiplayer.test.js` line 296 evaluates throttled state updates:
    ```javascript
    for (let i = 0; i < 100; i++) {
      window.__GAME__.multiplayer.sendStateUpdate({ tick: i, x: i });
    }
    ```
  - `tests/e2e/multiplayer.test.js` line 231 simulates a simultaneous double hit:
    ```javascript
    window.__GAME__.hostShootBubble(15);
    window.__GAME__.clientShootBubble(15);
    ```

---

## 2. Logic Chain

- **Interpolation Requirement**:
  - Since standard linear interpolation is linear, wrapping across limits (`x = 31.9` to `0.1`) would cause entities to slide backward across the entire screen.
  - Thus, a wrap-aware interpolation logic (checking if wrapping is shorter than a direct path and adjusting position before lerping) is required to maintain visual correctness.
- **Throttling Requirement**:
  - E2E tests confirm that client-side updates received count must be less than 100 during rapid sending.
  - Thus, state updates must be gated by time limits (e.g. 50ms interval) inside `SyncManager.js`.
- **Latency Requirement**:
  - Latency simulation using `setTimeout` is prone to frame/message reordering in JavaScript.
  - Thus, a queued latency buffer sorting messages by their computed delivery time (`performance.now() + latency`) is necessary to process incoming network messages chronologically.
- **Double Trap Conflict Arbitration**:
  - P2P games require a single source of truth to avoid state divergence when two players shoot bubbles at an enemy on the same frame.
  - Since `PROJECT.md` defines the Host as authoritative for enemy positions, Host collision detection processed sequentially naturally resolves double trap conflicts (whichever bubble is evaluated first updates `enemy.isTrapped = true`, making the subsequent bubble checks ignore it).
  - The Host's resolved state is synchronized via `state_update`, and the Client overwrites its local values with Host authority, guaranteeing state alignment.

---

## 3. Caveats

- **Network Implementation**: The actual Peer Connection signaling implementation is handled under Milestone 5.1/5.3 and was not evaluated or modified by this read-only explorer.
- **No Local Code Modification**: Code was not written directly to `src/network/SyncManager.js` to respect the read-only explorer constraint.

---

## 4. Conclusion

We have designed a complete, robust state synchronization format (conforming to the JSON schemas in `PROJECT.md`) and implementation guidelines for `SyncManager.js` that covers:
1. Wrap-aware position LERP.
2. Latency queue-based network simulation.
3. Host-authoritative double trap collision resolution.
4. Transmission rate throttling.

This design is fully compatible with the existing e2e test requirements in `tests/e2e/multiplayer.test.js`.

---

## 5. Verification Method

Once implemented, the synchronization protocol, interpolation, and conflict resolution can be verified by running the e2e test suite:
- Command: `npm run test:e2e` or `npx playwright test tests/e2e/multiplayer.test.js`
- Files to inspect:
  - `src/network/SyncManager.js` (implementation file)
  - `tests/e2e/multiplayer.test.js` (E2E assertions for multiplayer connection, position synchronization, bubble shooting sync, lag-spike interpolation, double trap resolution, and update rate throttling).

---

## 6. Remaining Work

1. Create `src/network/SyncManager.js` and write the serialization, deserialization, interpolation, queue-based simulation, and throttling logic as defined in `/Users/gp/www/Bubble/.agents/explorer_m5_2/analysis.md`.
2. Integrate `SyncManager.js` into `src/game/Engine.js` in cooperation with the UIController/PeerConnection developers.
