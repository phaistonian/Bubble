# Handoff Report — Challenger 4 (Milestone 5)

## 1. Observation

Direct observations in the codebase and test execution results:

1. In `src/network/SyncManager.js`, lines 117-131, the wrap-aware interpolation function:
   ```javascript
   interpolateWrap(current, target, limit, factor) {
       current = ((current % limit) + limit) % limit;
       target = ((target % limit) + limit) % limit;
       let diff = target - current;
       const halfLimit = limit / 2;
       if (diff > halfLimit) {
           diff -= limit;
       } else if (diff < -halfLimit) {
           diff += limit;
       }
       let next = current + diff * factor;
       if (next < 0) next += limit;
       if (next >= limit) next -= limit;
       return next;
   }
   ```
2. In `src/game/Engine.js`, lines 704–705, the enemy interpolation uses a constant factor of `0.2` rather than a deltaTime-adjusted weight:
   ```javascript
   enemy.x = this.syncManager.interpolateWrap(enemy.x, enemy.targetX, 32, 0.2);
   enemy.y = this.syncManager.interpolateWrap(enemy.y, enemy.targetY, 18, 0.2);
   ```
3. In `src/game/Engine.js`, lines 659–696, the `applyReceivedState(data)` updates `enemy.isTrapped`, `enemy.trappedBy`, `enemy.targetX`, and `enemy.targetY`, but does not assign `enemy.trappedByBubble`.
4. In `src/game/Engine.js`, lines 442–459, the `handleRemotePopBubble` function uses a fixed matching threshold of `2.0` units:
   ```javascript
   handleRemotePopBubble: (x, y) => {
       let closestBubble = null;
       let minDistance = 2.0;
       self._bubbles.forEach(b => {
           let dx = Math.abs(b.x - x);
           if (dx > 16) dx = 32 - dx;
           let dy = Math.abs(b.y - y);
           if (dy > 9) dy = 18 - dy;
           const dist = Math.sqrt(dx * dx + dy * dy);
           if (dist < minDistance) {
               minDistance = dist;
               closestBubble = b;
           }
       });
       if (closestBubble) {
           gameAPI.popBubble(closestBubble, true);
       }
   }
   ```
5. In `src/game/Bubble.js`, lines 42–53, the bubble's velocities are:
   - Initial horizontal shooting velocity `vx`: `12` or `-12` units/sec (during the first 0.45s).
   - Vertical floating velocity `vy`: `2.5` units/sec (after 0.45s).
6. Executing `npx playwright test tests/e2e/multiplayer.test.js` timed out waiting for manual user execution permission in the terminal environment, precluding runtime verification under active E2E test runs.

---

## 2. Logic Chain

1. **Interpolation Rate**: Observation 2 shows a hardcoded constant interpolation factor of `0.2` is passed to `interpolateWrap` on every tick. Because this factor is not scaled by `deltaTime` (e.g., $1 - (1 - f)^{dt \times 60}$), the interpolation rate is highly dependent on the frame rate, rendering position updates non-deterministic and sluggish under frame rate drops.
2. **Missing Reference on Client**: Observation 3 shows the client updates `enemy.isTrapped` but does not link `enemy.trappedByBubble = b`. This bypasses the client-side local movement logic in `Engine.js` line 726 (`if (enemy.trappedByBubble) { enemy.x = enemy.trappedByBubble.x; ... }`). The client-side enemy relies entirely on periodic host position updates, causing visual desync of the enemy inside the bubble under high network latency.
3. **Bubble Pop Matching Failures**:
   - Observations 4 and 5 show a client bubble moves up to 12.0 units/sec horizontally, or 2.5 units/sec vertically.
   - For a one-way latency $L$, the round-trip delay is $2L$. The client's bubble is $2L$ older than the host's popped bubble snapshot when the pop message is processed on the client.
   - Distance divergence is calculated as $v \times 2L$.
   - For a floating bubble ($v=2.5$), a latency $L \ge 0.4$s (400ms) produces a distance divergence of $\ge 2.0$ units.
   - For a shooting bubble ($v=12.0$), a latency $L \ge 0.083$s (83ms) produces a distance divergence of $\ge 2.0$ units.
   - Any distance divergence $\ge 2.0$ will fail to match the bubble on the client (Observation 4).
4. **Permanent State Desync**: When bubble pop matching fails, `popBubble` is never called on the client. Consequently, the client does not spawn the corresponding collectible fruit (`spawnFruitAt(b.x, b.y, 100)`). Since fruit entities are not synchronized via state updates, this leads to a permanent visual and state desynchronization of collectibles between host and client.

---

## 3. Caveats

- We assumed that the system latency simulation in tests behaves identically to real-world latency (queued message delivery times are correctly ordered).
- We were unable to execute the automated tests directly in the terminal because the terminal execution permission prompt timed out.
- Alternative network jitter (packet loss, packet reordering) was not modeled, which could further exacerbate the desynchronization threshold.

---

## 4. Conclusion

The wrap-aware position interpolation and double trap conflict resolution work as intended under low latency, but have structural vulnerabilities under network lag:
1. **Frame-Rate Dependency**: Position interpolation is tied to the render loop's tick rate instead of real time.
2. **Client Trapped-Bubble Dereference**: Client-side trapped enemies do not bind to their trapping bubbles, leading to movement lag.
3. **Critical Pop Desynchronization**: At latencies above 83ms (horizontal phase) or 400ms (vertical phase), bubble popping and fruit spawning desynchronize completely on the client.

---

## 5. Verification Method

To independently verify these mathematical findings:
1. Run the multiplayer E2E tests:
   ```bash
   npx playwright test tests/e2e/multiplayer.test.js
   ```
2. Inspect the test `T2_NET_02: Lag Spike Interpolation` and confirm it sets latency to 400ms.
3. Run or write a test that forces a client-shot bubble to be popped by the remote player under 400ms latency, and assert that the client-side bubble is destroyed and a fruit is spawned.
