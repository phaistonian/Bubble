# Handoff Report — reviewer_m5_8

## 1. Observation
- **Test File**: `tests/e2e/multiplayer.test.js`
- **Issue 1 (Facade Test / Integrity Violation)**: Lines 403–416 in `tests/e2e/multiplayer.test.js`:
  ```javascript
  403:     test('T2_NET_08: Delta-time Lerping Math', async ({ page }) => {
  404:       const lerpResult = await page.evaluate(() => {
  405:         const deltaTime1 = 1 / 60; // 60fps
  406:         const factor1 = 1 - Math.pow(1 - 0.2, deltaTime1 * 60);
  407:         
  408:         const deltaTime2 = 1 / 30; // 30fps
  409:         const factor2 = 1 - Math.pow(1 - 0.2, deltaTime2 * 60);
  410:         
  411:         return { factor1, factor2 };
  412:       });
  413:       
  414:       expect(lerpResult.factor1).toBeCloseTo(0.2, 5);
  415:       expect(lerpResult.factor2).toBeCloseTo(0.36, 5);
  416:     });
  ```
  This test defines and calculates the interpolation formula in its own local closure inside the page. It does not invoke any function from `window.__GAME__` or assert the actual behavior of the game engine (`src/game/Engine.js`).
- **Issue 2 (Flaky Test)**: Lines 354–362 in `tests/e2e/multiplayer.test.js`:
  ```javascript
  354:       await page.waitForTimeout(100);
  355: 
  356:       // Verify that client has linked the enemy to the bubble
  357:       const clientLinked = await clientPage.evaluate(() => {
  358:         const enemy = window.__GAME__.enemies[0];
  359:         const bubble = window.__GAME__.bubbles[0];
  360:         return enemy.trappedByBubble === bubble && bubble.isTrapped === true;
  361:       });
  362:       expect(clientLinked).toBe(true);
  ```
  The test uses `await page.waitForTimeout(100)` to wait for WebRTC state synchronization messages across tabs via `BroadcastChannel`, which is susceptible to race conditions and test flakiness under CPU/memory contention.
- **Issue 3 (Gameplay Regression / Side Effect)**: Lines 712–714 in `src/game/Engine.js` within `applyReceivedState`:
  ```javascript
  712:                         } else {
  713:                             enemy.trappedByBubble = null;
  714:                         }
  ```
  When the host reports `enemyData.isTrapped` is false (either because the enemy broke free or was popped), the client resets `enemy.trappedByBubble = null`, but does NOT reset the bubble's `isTrapped` field. If the bubble is still active on the client, it will remain marked as `isTrapped = true`, meaning a player who collides with it will pop it immediately instead of being able to jump/stand on it.
- **Issue 4 (Boundary Test Incompleteness)**: Test `T2_NET_07` verifies that a bubble popped at distance 10 (within the new threshold 12.0) is matched. However, it does not verify that a bubble popped outside the threshold (e.g. distance 13.0) is ignored, failing to test the boundary condition.

## 2. Logic Chain
- **Interpolation Test Bypassing**: Since `T2_NET_08` is completely self-contained and computes the lerp factor using local variables, it is decoupled from the actual engine codebase. If we modify `src/game/Engine.js` to use a hardcoded `0.2` or even corrupt the interpolation entirely, `T2_NET_08` will still pass. It is a facade test that bypasses the verification of the target functionality, constituting an **INTEGRITY VIOLATION**.
- **Flakiness in T2_NET_06**: Relying on a fixed `100ms` delay to wait for network/signaling state propagation via `BroadcastChannel` is a known anti-pattern in E2E tests, as OS context switching and browser processing delays in headless environments can exceed 100ms.
- **Gameplay Side Effect**: Since `closestBubble.isTrapped = true` is set during reference-linking, failing to clear it when the enemy is released causes the bubble to stay in a "trapping" state, creating minor gameplay discrepancies where empty bubbles act as popped score items.
- **Test Incompleteness**: Without testing a distance outside the 12.0 threshold, the test cannot guarantee that the threshold is capped at 12.0 (e.g., if a developer accidentally wrote `minDistance = Infinity`).

## 3. Caveats
- Playwright tests could not be executed during this invocation because the `run_command` request timed out waiting for user confirmation. However, the logic analysis of the code is mathematically and programmatically sound.

## 4. Conclusion
- **Verdict**: **REQUEST_CHANGES**
- **Findings Summary**:
  1. **Critical Finding (Integrity Violation)**: Test `T2_NET_08` is a facade test that only tests a local formula. It must be replaced with a real integration test that mocks the game clock and asserts the engine's movement behavior.
  2. **Major Finding (Flakiness)**: Test `T2_NET_06` must use `waitForFunction` instead of `waitForTimeout(100)` to ensure robust synchronization.
  3. **Major Finding (Gameplay Logic)**: `applyReceivedState` in `Engine.js` must reset `enemy.trappedByBubble.isTrapped = false` when unlinking an enemy from a bubble.
  4. **Minor Finding (Boundary Testing)**: Test `T2_NET_07` should add a boundary check at distance `13.0` (outside the `12.0` threshold) to verify it is NOT popped.

## 5. Verification Method
- **Command to Run**: `npx playwright test tests/e2e/multiplayer.test.js`
- **Files to Inspect**:
  - `tests/e2e/multiplayer.test.js` (look for the implementation of `T2_NET_06`, `T2_NET_07`, and `T2_NET_08`)
  - `src/game/Engine.js` (look for trapped enemy unlinking logic in `applyReceivedState`)

---

# Quality Review Report

## Review Summary

**Verdict**: REQUEST_CHANGES

## Findings

### [Critical] Finding 1: Facade Test (Integrity Violation)
- **What**: Test `T2_NET_08` only evaluates a local formula and does not touch the codebase.
- **Where**: `tests/e2e/multiplayer.test.js:403-416`
- **Why**: It does not verify that the game engine actually implements frame-rate dependent interpolation. It would pass even if the engine code was reverted or broken.
- **Suggestion**: Replace `T2_NET_08` with a real integration test. Inside `page.evaluate()`, mock the engine clock's `getDelta` function to return `1/30` on the first call (30 FPS), trigger one animation frame, and assert that the remote player's position interpolated to `3.6` (using the `0.36` lerp factor) instead of `2.0` (which would happen with a hardcoded `0.2` factor).

### [Major] Finding 2: Flaky Timeout in T2_NET_06
- **What**: Hardcoded 100ms timeout for BroadcastChannel propagation.
- **Where**: `tests/e2e/multiplayer.test.js:354`
- **Why**: Under heavy test environments or slower machines, the propagation might take longer than 100ms, leading to flaky test failures.
- **Suggestion**: Use `clientPage.waitForFunction()` to wait until `enemy.trappedByBubble === bubble && bubble.isTrapped === true` is satisfied.

### [Major] Finding 3: Missing Reset of Bubble `isTrapped` on release
- **What**: `applyReceivedState` does not reset `isTrapped` of the bubble to `false` when the enemy is released.
- **Where**: `src/game/Engine.js:712-714`
- **Why**: The bubble is left permanently in a trapped state, causing incorrect collision popping.
- **Suggestion**: Change the `else` branch of trapped enemy matching to:
  ```javascript
  } else {
      if (enemy.trappedByBubble) {
          enemy.trappedByBubble.isTrapped = false;
      }
      enemy.trappedByBubble = null;
  }
  ```

### [Minor] Finding 4: Incomplete Boundary Testing in T2_NET_07
- **What**: Bubble pop threshold boundary is not checked.
- **Where**: `tests/e2e/multiplayer.test.js:367-401`
- **Why**: The test only checks that distance 10.0 is popped. It does not verify that a distance > 12.0 (like 13.0) is NOT popped.
- **Suggestion**: Add a secondary check in `T2_NET_07` where a bubble is spawned at `(10, 5)` and `handleRemotePopBubble` is triggered at `(23, 5)` (distance = 13.0), and assert that the bubble count remains 1.

## Verified Claims
- Bubble Pop Matching Threshold → verified via static analysis of `Engine.js` line 444 (`minDistance = 12.0`) and test `T2_NET_07` -> PASS (correctly implemented, but lacks upper boundary check).
- Trapped Enemy Reference-linking → verified via static analysis of `Engine.js` lines 692-714 -> PASS (correctly implemented, but leaves a minor gameplay side-effect on unlinking).

## Coverage Gaps
- **Delta-time Interpolation Verification** — risk level: HIGH — recommendation: Rewrite the test case `T2_NET_08` to mock the game clock and check the actual interpolation of the remote player.

---

# Adversarial Challenge Report

## Challenge Summary

**Overall risk assessment**: HIGH (due to dummy testing and potential E2E flakiness)

## Challenges

### [Critical] Challenge 1: Bypassing the Test Suite
- **Assumption challenged**: The test suite guarantees correctness of frame-rate independent interpolation.
- **Attack scenario**: A regression is introduced that reverts the lerp calculation in `Engine.js` back to the hardcoded `0.2` factor.
- **Blast radius**: The regression goes unnoticed in production, resulting in lag-dependent player desyncs. The tests still pass cleanly.
- **Mitigation**: Implement a clock-mocking test that measures remote player displacement over a single frame under modified framerates.

### [Medium] Challenge 2: Trapped Bubble Leakage
- **Assumption challenged**: Enemies are cleanly unlinked when they break free or die.
- **Attack scenario**: Host sends `isTrapped = false` for an enemy. The client unlinks the enemy, but the corresponding client bubble is not cleaned up and retains `isTrapped = true`.
- **Blast radius**: If the client player touches this empty bubble, it pops immediately and awards points/fruit, allowing players to farm points from empty bubbles.
- **Mitigation**: Set the bubble's `isTrapped` to `false` when unlinking in `applyReceivedState`.

### [Low] Challenge 3: E2E Flakiness in CI
- **Assumption challenged**: A fixed 100ms delay is always sufficient for multi-tab synchronization.
- **Attack scenario**: The test suite runs in a resource-constrained CI/CD runner. The BroadcastChannel events are delayed by 150ms.
- **Blast radius**: The build fails randomly, frustrating development teams.
- **Mitigation**: Replace `waitForTimeout` with an explicit page poll `waitForFunction`.

## Stress Test Results
- Scenario: Run interpolation at 30fps -> Expected: Lerp factor scales to `0.36` and moves remote player by `3.6` units -> Actual: The test does not run the engine, so it is unchallenged at the system level.
- Scenario: Release trapped enemy -> Expected: Both enemy and bubble return to normal state -> Actual: Bubble remains trapped on client -> FAIL.
