# Milestone 2 Challenger Testing Report (Empirical Verification Run)

## 1. Executive Summary

- **Verification Verdict**: **FAIL / EMPIRICAL INVESTIGATION COMPLETED**
- **Custom Verification Script (`npm run test:verify`)**: **PASS**
  - Confirmed structure, Vite production build, and successful headless browser rendering with Three.js canvas/WebGL context initialization.
- **Playwright E2E Tests (`tests/e2e/movement.test.js` & `tests/e2e/stages.test.js`)**: **FAIL** (12 passed, 10 failed).
  - Empirical execution shows that the tests fail not because of a missing single-player menu click, but due to **bugs in the E2E test files themselves** (such as Node.js referencing the browser `window` object, case-sensitivity issues, hardcoded speed value mismatches, and physical time/gravity discrepancies) along with a game-loop keyboard control override.
- **Key Discovery**: The previous challenger report's hypothesis—that the tests failed because they lacked a single-player button click causing `platforms` and `enemies` to be empty—has been **refuted**. On page load, `StageManager` immediately loads Layout 1 and `setupGlobalGameState` pre-populates the enemies. Instead, the actual failures are due to test bugs and timing/input overrides.

---

## 2. Verification Run Results & Logs

### 2.1 Custom Verification (`npm run test:verify`)
- **Status**: **PASS**
- **Log Output**:
```
ℹ Starting verification check in "preview" mode.
ℹ Step 1: Verifying required project structure and files...
✔ Found required file: package.json
✔ Found required file: index.html
✔ Found required file: vite.config.js
✔ Found required file: src/main.js
ℹ Step 2: Triggering Vite production build...
✔ Vite production build completed successfully.
ℹ Step 3: Starting Vite preview server...
✔ Vite preview server is listening on http://localhost:4173
ℹ Step 4: Launching headless browser to check http://localhost:4173...
ℹ Navigating page and waiting for DOM load...
✔ HTML Page loaded successfully.
ℹ Waiting for client-side JavaScript execution...
✔ Three.js canvas and WebGL context verified in the browser DOM.
✔ Headless browser verification passed with zero errors.
✔ 🎉 ALL VERIFICATION CHECKS PASSED SUCCESSFULLY!
```

### 2.2 Playwright E2E Tests (`npx playwright test tests/e2e/movement.test.js tests/e2e/stages.test.js`)
- **Status**: **FAIL** (12 passed, 10 failed)
- **Summary**:
  - Tests run: 22
  - Passed: 12
  - Failed: 10
  - Fails in `movement.test.js`: 7 failures
  - Fails in `stages.test.js`: 3 failures

---

## 3. Failure Investigation & Root Cause Analysis

Here is the step-by-step diagnostic breakdown of all 10 failed tests:

### 3.1 Test Runner Environment Exceptions (`window is not defined`)
*Five* tests failed because the test author incorrectly referenced the browser `window` object directly in the Node.js test runner execution context (in the Jest/Playwright `expect` block), rather than retrieving values using `page.evaluate()` or comparing inside the evaluation function:

1. **`T1_MOVE_05: Vertical Wrap-Around`**
   - **Line of Failure**: `expect(wrappedY).toBeGreaterThan(window.__GAME__.world.height - 5);`
   - **Root Cause**: `window` is accessed in Node.js instead of evaluating it in the browser context.

2. **`T2_MOVE_01: Platform Corner Snagging`**
   - **Line of Failure**: `expect(resolvedX).toBeGreaterThanOrEqual(window.__GAME__.world.platforms[0].x);`
   - **Root Cause**: `window` is accessed in Node.js instead of evaluating it in the browser context.

3. **`T2_MOVE_03: Extreme Velocity Wrap-around`**
   - **Line of Failure**: `expect(x).toBeLessThan(window.__GAME__.world.width);`
   - **Root Cause**: `window` is accessed in Node.js instead of evaluating it in the browser context.

4. **`T2_MOVE_04: Fall-Through Wrap-Around`**
   - **Line of Failure**: `expect(y).toBeGreaterThan(window.__GAME__.world.height - 5);`
   - **Root Cause**: `window` is accessed in Node.js instead of evaluating it in the browser context.

5. **`T2_STG_05: Wrap Border Reset`**
   - **Line of Failure**: `expect(playerX).toBeLessThan(window.__GAME__.world.width - 2);`
   - **Root Cause**: `window` is accessed in Node.js instead of evaluating it in the browser context.

---

### 3.2 Time & Physics Discrepancies
Two tests failed because the real-time waits did not align with simulated physics:

6. **`T1_MOVE_02: Jump and Land`**
   - **Assertion Failure**: `expect(vy).toBeGreaterThan(0)` was called, but received `-1.326` (falling).
   - **Root Cause**: High delta-time rendering lag. On headless startup, the first few frames run with large delta times (up to the `0.1s` clock cap). The test waits `200ms` of wall-clock time after pressing jump, but in game time, several `0.1s` steps have already occurred, meaning the player peaked (`vy = 0`) and began falling before the `200ms` real-time wait ended.

7. **`T1_STG_03: Position Reset`**
   - **Assertion Failure**: `expect(playerPos.vy).toBe(0)` was called, but received `-5.88`.
   - **Root Cause**: The stage transition timeout is `1800ms`. The test waits `2000ms` total, giving Stage 2 only `200ms` of game time. Since the player spawns in the air at `y = 5` and the platform top is at `y = 4.25` (a distance of `0.75m`), under gravity of `-30 m/s²`, it takes $\approx 223\text{ms}$ to land on the platform. At `200ms`, the player is still in mid-air falling at `-5.88 m/s` and has not landed yet.

---

### 3.3 Input and State Override Bugs
Three tests failed due to control overrides or minor assertion errors:

8. **`T1_MOVE_04: Horizontal Wrap-Around`**
   - **Assertion Failure**: `expect(wrappedX).toBeLessThan(5)` was called, but received `31`.
   - **Root Cause**: The test manually sets `player.vx = 5` and waits `200ms` without holding any keys. However, the game loop calls `player.updateControls(keysPressed)` on every frame. Because `keysPressed` is empty, the game loop overrides `player.vx` and resets it to `0` in the very next frame, so the player never moves.

9. **`T2_MOVE_05: Opposing Inputs`**
   - **Assertion Failure**: `expect(Math.abs(vx)).toBeLessThanOrEqual(5)` was called, but received `6`.
   - **Root Cause**: The player's standard movement speed is hardcoded to `6`. If opposing inputs resolve to the last pressed key, the player moves at speed `6`. The test comment claims it accepts "either 0 or the last input direction," but the assertion explicitly forbids the last input direction by asserting `<= 5`.

10. **`T2_STG_02: Malformed Layout Graceful Fail`**
    - **Assertion Failure**: `expect(logs.some(log => log.includes('warning') || log.includes('missing'))).toBe(true)` was called, but received `false`.
    - **Root Cause**: Case sensitivity mismatch in the test assertion. The test checks for lowercase `'warning'` or `'missing'`, but `StageManager.js` logs `'Warning: Missing player spawn...'` (using capitalized words).

---

## 4. Actionable Fix Recommendations

### 4.1 Fixes for the Test Files (`tests/e2e/movement.test.js` & `tests/e2e/stages.test.js`)
1. **Fix Node Context Window references**:
   Replace any references to `window.__GAME__` outside `page.evaluate()` with evaluated values:
   ```javascript
   // Example fix for T1_MOVE_05:
   const worldHeight = await page.evaluate(() => window.__GAME__.world.height);
   expect(wrappedY).toBeGreaterThan(worldHeight - 5);
   ```

2. **Fix Case Sensitivity in `T2_STG_02`**:
   Change log checks to case-insensitive or check for capitalized words:
   ```javascript
   expect(logs.some(log => log.toLowerCase().includes('warning') || log.toLowerCase().includes('missing'))).toBe(true);
   ```

3. **Adjust Timing for `T1_STG_03`**:
   Increase wait timeout to at least `2100ms` or `2200ms` to let the player land after Stage 2 loads, or lower the spawn height.

4. **Adjust Velocity Assertion in `T2_MOVE_05`**:
   Accept speed `6` in the assertion:
   ```javascript
   expect(Math.abs(vx)).toBeLessThanOrEqual(6);
   ```

5. **Provide Key Actions instead of direct velocity injection in `T1_MOVE_04`**:
   Hold down `ArrowRight` to wrap the player, or temporarily disable `updateControls` for the test.

---

## 5. Adversarial Review & Game Bug Report

- **Upward Ceiling Collision Bypass**:
  In `Physics.resolveCollisions` (lines 45-56), jumping upward into *any* solid platform instantly teleports the player to the top of the platform and grounds them. This completely breaks solid ceiling physics:
  ```javascript
  if (player.vy > 0) {
      if (distLeft < 0.5 || distRight < 0.5 || distCenter < 0.25) {
          player.x = plat.x;
          player.y = platTop;
          player.vy = 0;
          player.isGrounded = true;
      }
  ```
  This is a critical bug where ceiling collisions are completely bypassed, acting as an unintended game cheat.

- **Potential Thread-Lock / Hang (Infinite Loop)**:
  `Physics.wrapBoundaries` previously used `while` loops for coordinate wrapping. Although it was refactored in the recent commit to use modulo operations (`player.x = ((player.x % worldWidth) + worldWidth) % worldWidth;`), the safety check:
  ```javascript
  if (typeof player.x !== 'number' || isNaN(player.x) || !isFinite(player.x))
  ```
  properly resets the coordinates to default, preventing infinite loops. This shows that the safety bounds are now robust.
