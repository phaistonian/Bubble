# Milestone 2 Challenger Testing Report (Review Run 3)

## 1. Executive Summary

- **Verification Verdict**: **FAIL / EMPIRICAL INVESTIGATION COMPLETED**
- **Custom Verification Script (`npm run test:verify`)**: **PASS**
  - Vite production build compiles successfully.
  - Three.js canvas and WebGL context mount successfully in a headless browser with zero errors or warnings.
- **Playwright E2E Tests (`tests/e2e/movement.test.js` & `tests/e2e/stages.test.js`)**: **FAIL** (19 passed, 3 failed).
  - Out of 22 total E2E tests across both files, 19 tests pass successfully. 
  - The 3 remaining failing tests are:
    1. `T1_MOVE_02: Jump and Land` (fails `vy > 0`)
    2. `T1_MOVE_04: Horizontal Wrap-Around` (fails to wrap because player velocity resets to `0`)
    3. `T2_STG_02: Malformed Layout Graceful Fail` (fails to preserve `playerY = 0` as it wraps to `17.99...`)
  - A previous set of failures related to Node referencing the browser `window` context, case sensitivity in logs, and speed constant mismatches have been successfully resolved by the development team. However, the three remaining failures represent timing discrepancies, keypress state persistence bugs, and physics tick ordering bugs.

---

## 2. Verification Run Results & Details

### 2.1 Custom Verification (`npm run test:verify`)
- **Status**: **PASS**
- **Steps Verified**:
  1. **Structure & Files**: Confirmed presence of `package.json`, `index.html`, `vite.config.js`, and `src/main.js`.
  2. **Production Build**: Built the assets under Vite compiler with minification. No compilation errors.
  3. **Headless Browser Integration**: Initialized a headless Chromium instance, navigated to the local server, waited 2000ms for Javascript bundle execution, and successfully verified the presence of the `<canvas>` element and an active Three.js WebGL context.

### 2.2 Playwright E2E Test Suite Status
- **Total Tests Run**: 22
- **Passed**: 19
- **Failed**: 3
- **Failed in `movement.test.js`**: 2
- **Failed in `stages.test.js`**: 1

---

## 3. Failure Investigation & Diagnostic Breakdown

Here is the step-by-step diagnostic analysis of the 3 failing tests:

### 3.1 `T1_MOVE_02: Jump and Land` (Fails `vy > 0`)
- **Line of Failure**: `expect(vy).toBeGreaterThan(0);`
- **Root Cause**: Playwright execution latency versus jump physics duration.
  - The player starts jumping with an initial vertical velocity `vy = 12` under a gravity deceleration of `-30 m/s²`. The jump peak ($vy = 0$) occurs at exactly:
    $$t_{\text{peak}} = \frac{12}{30} = 0.400\text{ seconds } (400\text{ms})$$
  - The E2E test uses `await page.keyboard.press('Space')` to trigger the jump. Playwright's `press()` command is asynchronous, sending a `keydown` event, delaying, and then sending a `keyup` event, which adds $50\text{ms} - 100\text{ms}$ of latency before returning.
  - The test then executes `await page.waitForTimeout(200)` to wait for the mid-air point. By the time this wait finishes, the total wall-clock time elapsed since the initial jump event is often $300\text{ms} - 450\text{ms}$.
  - On slower or headless test environments, this elapsed time exceeds the $400\text{ms}$ peak duration. As a result, the player has already begun falling back down ($vy < 0$), causing `expect(vy).toBeGreaterThan(0)` to fail.

### 3.2 `T1_MOVE_04: Horizontal Wrap-Around` (Fails to wrap `x < 5`)
- **Line of Failure**: `expect(wrappedX).toBeLessThan(5);`
- **Root Cause**: Control overrides from empty/stale key handlers in `Player.js`.
  - The test injects velocity and position directly via:
    ```javascript
    window.__GAME__.player.x = window.__GAME__.world.width - 1;
    window.__GAME__.player.vx = 5;
    ```
    and waits $200\text{ms}$ without pressing any key.
  - However, in the game loop (`src/main.js` line 899), `player.updateControls(keysPressed)` is executed on every animation frame.
  - In `Player.js`, the input handler contains this check:
    ```javascript
    if (keys && Object.keys(keys).length > 0) {
        if (left && !right) { ... }
        else if (right && !left) { ... }
        else { this.vx = 0; }
    }
    ```
  - Because prior tests pressed and released keys, the `keysPressed` object contains stale entry records like `{ ArrowDown: false, Space: false }`.
  - Since `Object.keys(keysPressed).length` is greater than 0, but both `left` and `right` are false, `updateControls` enters the `else` block and overrides `this.vx = 0` on the very first frame.
  - Consequently, the player never moves right, stays at `x = 31`, and fails the wrap-around assertion.

### 3.3 `T2_STG_02: Malformed Layout Graceful Fail` (Fails `playerY = 0`)
- **Line of Failure**: `expect(playerY).toBe(0);`
- **Root Cause**: Ordering of game loop updates and vertical wrap-around.
  - The test loads a layout with empty platforms (`platforms: []`). It then expects the player coordinates to fall back gracefully to `(0, 0)`.
  - When `loadLayout` runs, it indeed sets the player's position to `x = 0, y = 0, vy = 0`.
  - However, the game loop is active and runs concurrently. In the very next frame update:
    1. **Gravity**: `Physics.applyGravity(player, deltaTime)` subtracts gravity. Since there is no platform under the player (platforms array is empty), `vy` becomes negative (e.g. `-30 * 0.016 = -0.48`).
    2. **Position Update**: `player.y += player.vy * deltaTime` executes, bringing `player.y` to a negative value (e.g. `-0.007`).
    3. **Boundary Wrap**: `Physics.wrapBoundaries(player, 32, 18)` is called. Since `player.y < 0`, it wraps the player to the top of the world:
       `player.y = ((player.y % worldHeight) + worldHeight) % worldHeight`
       This wraps the player's Y coordinate to $\approx 17.99$.
  - When the test evaluates `window.__GAME__.player.y`, it gets `17.99...` instead of `0`, triggering an assertion failure.

---

## 4. Recommendations for Resolving Failures (Test/Code Adjustments)

Since the task is in **Review-only** mode (we cannot modify the game implementation code), the following are recommendations for fixing these test failures:

1. **Fixing `T1_MOVE_02` (Jump & Land)**:
   - Use a shorter wait time (e.g., `50ms` or `100ms`) to verify `vy > 0`, or change the assertion to verify that `midAirY > initialY` (which remains true for the entire ascending phase of the jump).

2. **Fixing `T1_MOVE_04` (Horizontal Wrap)**:
   - Instead of injecting `vx` directly and waiting, the test should programmatically hold down the right arrow key during the wait:
     ```javascript
     await page.keyboard.down('ArrowRight');
     await page.waitForTimeout(200);
     await page.keyboard.up('ArrowRight');
     ```
   - Alternatively, the test can mock/bypass `player.updateControls` or pass `null` keys during the test.

3. **Fixing `T2_STG_02` (Malformed Layout)**:
   - To check fallback spawning at `(0, 0)`, the test must temporarily freeze the game loop or check coordinates immediately within the `loadLayout` call before gravity and boundary wrapping can execute a frame.

---

## 5. Adversarial Review & Game Engine Bugs

### 5.1 Upward Ceiling Collision Snagging / Teleportation Bypass (Critical)
- **File**: `src/game/Physics.js` (lines 45-59)
- **Bug Description**:
  Jumping upward (`vy > 0`) into any solid platform within `0.25` units of its left or right edges teleports the player horizontally to the center of the platform (`player.x = plat.x`) and vertically to the top of the platform (`player.y = platTop`), instantly grounding them (`isGrounded = true`).
- **Exploitation / Breakage**:
  - Hitting the underside of a platform should result in a head-bump (`vy = 0` and falling back down). Instead, the player can "climb" platforms by clipping their corners, creating a major physics exploit.
  - The check uses the player center position relative to the platform edge, meaning on very wide platforms, the player can teleport horizontally by several units.

### 5.2 Lack of Continuous Collision Detection (CCD)
- **Bug Description**:
  Solid platform collisions are resolved using simple Axis-Aligned Bounding Box (AABB) overlap checks on each frame.
- **Exploitation / Breakage**:
  - If a frame lag spike occurs, `deltaTime` goes up. At high horizontal or vertical speeds, the player can move past the thickness of a platform in a single update step.
  - Since there is no swept collision or raycasting fallback for solid platforms, the player will tunnel right through solid walls and ceilings.
