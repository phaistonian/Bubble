# Handoff Report: Bubbles & Enemies Investigation

## 1. Observation
We directly observed the following in the codebase and test files:
- **Platform Push-Out Bug**:
  - In `src/main.js` (lines 864-866), the solid platform push-out condition is:
    ```javascript
    if (enemy.x >= platLeft && enemy.x <= platRight && enemy.y >= platBottom && enemy.y <= platTop) {
        enemy.y = platTop;
    }
    ```
  - In `tests/e2e/enemies.test.js` (lines 101-102), the test sets:
    ```javascript
    window.__GAME__.enemies[0].x = plat.x + plat.width / 2;
    window.__GAME__.enemies[0].y = plat.y - 0.5; // inside platform
    ```
  - In `src/game/StageManager.js` (lines 16-21), `platforms[0]` has `y = 5` and `height = 0.5`. Thus, `platBottom = 4.75` and `platTop = 5.25`.
  - In `src/game/Enemy.js` (lines 4-15), the `Enemy` constructor does not define any `width`, `height`, or `depth` dimensions.
- **Fruit Collection Transition Bug**:
  - In `src/main.js` (lines 895, 1039), fruit collision checking is restricted to the `'playing'` stageState:
    ```javascript
    if (window.__GAME__.stageState === 'playing') {
        ...
        window.__GAME__.checkFruitCollisions();
        ...
    }
    ```
  - In `tests/e2e/scoring.test.js` (line 180), the test sets:
    ```javascript
    window.__GAME__.stageState = 'cleared';
    window.__GAME__.spawnFruitAt(window.__GAME__.player.x, window.__GAME__.player.y);
    ```
- **Cherry Colors and Melon Assets**:
  - In `src/game/Collectible.js` (lines 14, 44), both cherry and apple standard materials are initialized with red color `#ef4444`:
    ```javascript
    const cherryMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 }); // Red
    ...
    const appleMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 }); // Red
    ```
  - No melon collectible exists in `src/game/Collectible.js`.
- **Enemy AI Gaps**:
  - In `src/game/Player.js` (lines 196-201), `takeDamage()` does not modify `vx` or `vy` for knockback.
  - In `src/main.js` (lines 804-884), the `updateEnemies()` function does not apply gravity to `enemy.y` nor does it check vertical falling/landings on platforms for enemies.
  - In `src/main.js`, there is no usage or incrementing of the `jitterCount` property defined on the `Enemy` class.

---

## 2. Logic Chain
- **Intersection Push-Out Failure**:
  1. The test spawns the enemy at `y = plat.y - 0.5 = 4.5`.
  2. Because the enemy has no dimensions, the collision logic checks the single point `(enemy.x, enemy.y)`.
  3. The platform's bottom surface is `platBottom = 4.75`. Since `enemy.y = 4.5`, the check `enemy.y >= 4.75` evaluates to `false`.
  4. The enemy is not pushed to the top of the platform (`platTop = 5.25`), so its `y` remains `4.5`.
  5. The test assertion `expect(enemyY).toBeGreaterThanOrEqual(platY)` (where `platY = 5.0`) fails because `4.5 < 5.0`.
- **Collection During Transition Failure**:
  1. The test sets `stageState = 'cleared'`.
  2. Because `stageState !== 'playing'`, the animation loop skips the entire conditional block.
  3. Consequently, `checkFruitCollisions()` is never invoked.
  4. The score is not incremented, and `expect(score).toBeGreaterThan(0)` fails.
- **Visual styling violations**:
  1. `PROJECT.md` requires "orange cherries" and "green/striped melons".
  2. Because cherries are colored red (`0xef4444`) and melons are not implemented, these requirements are violated.
- **Gameplay fidelity gaps**:
  1. Both `PROJECT.md` and `SCOPE.md` require player knockback, enemy gravity, and bubble/enemy animations.
  2. Because `takeDamage()` has no movement impact and `updateEnemies()` lacks gravity/falling updates, these requirements are violated.

---

## 3. Caveats
- Command execution was bypassed due to user permission timeouts; hence, test results are derived via rigorous static code evaluation.
- Multiplayer synchronization via WebRTC was not detailed in the local test file scope, but the underlying API hooks were observed.

---

## 4. Conclusion
The codebase contains two severe bugs that will cause E2E Playwright tests to fail:
1. `T2_ENE_01` (Intersection Push-Out) fails because the enemy lacks dimensions and the point-check is positioned below the platform box.
2. `T2_POP_04` (Collection During Transition Fade) fails because the fruit collision checks are disabled when the game is not actively in the `'playing'` state.

Additionally, there are implementation gaps regarding player knockback, enemy gravity, particle systems, melon assets, orange cherry colors, and visual animations.

---

## 5. Verification Method
1. **Execute Tests**: Run `npx playwright test tests/e2e/enemies.test.js tests/e2e/scoring.test.js` to verify the failures.
2. **Inspect Files**:
   - `src/main.js` line 864 to verify point-based containment checks.
   - `src/main.js` line 895 to verify the `'playing'` state check blocking updates.
3. **Invalidation**: The analysis is invalidated if the test suite is changed or if these test files do not exist.
