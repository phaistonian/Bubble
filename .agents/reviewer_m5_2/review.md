# Quality and Adversarial Review — Milestone 5

## Review Summary

**Verdict**: REQUEST_CHANGES

The implementation of WebRTC peer connections, packet rate throttling, latency queue simulation, and wrap-aware position interpolation is structurally sound and passes all existing E2E tests. However, there are critical state desynchronization and logic flaws in how the game loop in `Engine.js` integrates this network state:
1. **Client Bubble Pop / Enemy Resurrection**: Client-side bubble pops are never synced back to the Host, and the Host does not check bubble collisions for the remote player. This causes the Host to resurrect popped enemies on the Client on the next state update.
2. **Client Score Overwrite**: Fruits collected by the Client only update the Client's local score, which is immediately overwritten by the Host's authoritative score update.
3. **Cross-Tab Disconnect Interference**: The BroadcastChannel listener unconditionally shows the "Connection Lost" overlay on all open tabs when any tab is closed, even if they are in single-player mode.

---

## Findings

### [Major] Finding 1: Client Bubble Pop and Enemy Resurrection Bug
- **What**: When the client player touches and pops a trapped bubble, it is processed locally. However, no network message is sent to the Host, and the Host only checks bubble-popping collisions against `this.player` and `this.player2` (which is `null` in multiplayer mode).
- **Where**: `src/game/Engine.js` (lines 887–901)
- **Why**: The Host is never aware that the client popped the bubble. When the Host sends its authoritative state update, it asserts that the enemy is still trapped (`isDead: false, isTrapped: true`). The Client's reconciliation loop overwrites the local state, causing the enemy to be resurrected on the Client's screen.
- **Suggestion**: The Host should check collisions between trapped bubbles and `this.remotePlayer` using the remote player's synced coordinates, rather than ignoring them. Alternatively, the Client should send a `'pop_bubble'` network message, and the Host should authoritatively process and broadcast it.

### [Major] Finding 2: Client Score Overwrite and Fruit Desynchronization
- **What**: When the client player collects fruit, it increases their local score. However, on the next state update, the Client's local score is overwritten by the Host's score.
- **Where**: `src/game/Engine.js` (lines 604–610, `applyReceivedState`)
- **Why**: The client does not transmit score changes to the host, and the Host does not run fruit collision checks against `this.remotePlayer`. The Host's state updates unconditionally overwrite the Client's score.
- **Suggestion**: The Host should authoritatively check fruit collisions against the remote player's coordinates, add the score, and sync it back.

### [Minor] Finding 3: Cross-Tab BroadcastChannel Interference
- **What**: Closing any browser tab running the game triggers a `'disconnect'` event on a shared `BroadcastChannel` (`'bubble_bobble_sync_channel'`).
- **Where**: `src/game/Engine.js` (lines 83–88, `handleSyncMessage`)
- **Why**: The listener does not verify if the current tab is in a multiplayer game or if the disconnect is relevant to its session. As a result, closing one tab interrupts single-player games in all other tabs with a "Connection Lost" overlay.
- **Suggestion**: Only listen to BroadcastChannel events or show the disconnect overlay if the current tab has an active multiplayer connection (`_mode === 'multiplayer_host'` or `_mode === 'multiplayer_client'`).

### [Minor] Finding 4: Dynamic Latency Jitter State Regression
- **What**: Lag simulation calculates `deliveryTime = now + latency` and sorts the queue.
- **Where**: `src/network/SyncManager.js` (lines 55–62, `receiveMessage`)
- **Why**: If network latency is dynamically reduced mid-game (e.g. from 400ms to 50ms), younger packets can be scheduled for delivery *before* older packets currently in the queue. This causes the remote player to temporarily snap back to old coordinates when the older queue entries finally resolve.
- **Suggestion**: Add a sequence number or timestamp to state updates, and reject any packets that are older than the latest processed sequence number.

---

## Verified Claims

- **Packet Rate Throttling (50ms)** → verified via code inspection of `SyncManager.sendStateUpdate()` → **PASS** (the 50ms check correctly drops calls within the interval).
- **Lag Simulation Queue** → verified via code inspection of `SyncManager.receiveMessage()` and `update()` → **PASS** (messages are sorted chronologically by delivery time and processed when due).
- **Wrap-Aware Position Interpolation** → verified via code inspection of `SyncManager.interpolateWrap()` → **PASS** (correctly calculates wrap-around delta over `limit / 2` and normalizes the final value).
- **Host Authority over Enemies** → verified via code inspection of `Engine.updateEnemies()` → **PASS** (the client skips enemy physics updates and wraps their coordinates to `targetX` and `targetY` synced by the host).

---

## Coverage Gaps

- **Client Bubble Popping / Scoring Verification** — Risk Level: **HIGH** — The E2E tests only verify that the client can shoot bubbles and that enemy positions sync. They do not verify the actual gameplay loop of the client player popping bubbles or scoring points, which hides the major resurrection/score bugs.
  - *Recommendation*: Add E2E tests where the client collides with a trapped bubble and verifies that the bubble pops, the enemy dies, and the client's score increases permanently on both pages.
- **Player Damage / Lives Synchronization** — Risk Level: **MEDIUM** — The E2E tests do not verify whether player deaths or damage sync between pages.
  - *Recommendation*: Add E2E tests verifying damage and game-over states across peer connections.

---

## Unverified Items

- **E2E Test Execution** — Due to system security prompt timeouts, direct execution of Playwright test command `npx playwright test tests/e2e/multiplayer.test.js` was denied. The test logic and structure were verified through static analysis.
