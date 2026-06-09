## 2026-06-08T18:28:14Z
You are teamwork_preview_worker.
Your working directory is `/Users/gp/www/Bubble/.agents/worker_m4_impl_1`.
Your task is to refactor the monolithic codebase structure and implement/fix missing E2E bindings for Milestone 4 (Trapping & Scoring) of Bubble Bobble 3D.

Specifically, perform the following tasks:
1. **Refactor Codebase Layout**:
   - Create `src/ui/Storage.js` which exports a `Storage` class containing localStorage routines (`getHighScores` and `saveHighScore`).
   - Create `src/ui/UIController.js` which exports a `UIController` class managing DOM overlays, setupUINav listeners, and HUD updates. Add support for the new offline button.
   - Create `src/game/Renderer.js` which exports a `Renderer` class to handle Three.js WebGLRenderer, scene, camera, lights, and resize callback.
   - Create `src/game/Engine.js` which exports an `Engine` class managing the main requestAnimationFrame loop, updates, physics updates, enemy patrols, collisions, and setting up the global `window.__GAME__` object.
   - Refactor `src/main.js` to serve as a clean entry point that initializes the `Engine`.
   - Ensure the global `window.__GAME__` object remains exactly compatible with all properties required by the E2E tests (including `player`, `enemies`, `bubbles`, `fruits`, `score`, `scoreMultiplier`, `stageManager`, `checkStageClear`, `startGame`, `triggerGameOver`, etc.).

2. **Implement Missing E2E Bindings**:
   - In `index.html`, add `<button id="btn-play-offline" class="menu-btn ui-interactive">Play Offline</button>` inside the `#host-game-overlay` div.
   - In `src/game/StageManager.js`, implement a `nextStage()` method that increments the stage and loads the next layout.
   - In `src/game/Player.js`, trigger the `death` sound by calling `window.__GAME__.audioManager.playSound('death')` inside `takeDamage(enemyX)`.
   - In `src/game/AudioManager.js`, implement `playSound(effectName)` which invokes `onPlaySound(effectName)` if defined.
   - In `src/game/Engine.js` (or within the main tick loop), perform player-to-player collision checks when multiplayer is connected and set `player.isCollidingWithRemote` to `true` or `false` (handling horizontally wrapped distance checks).

3. **Resolve E2E Test Flakiness**:
   - In `tests/e2e/scoring.test.js`, edit the `T1_POP_04: Fruit Collection` test. Instead of pressing the ArrowRight key for a timed walk (which is flaky under high headless browser CPU load), teleport the player directly to the fruit position (e.g. `window.__GAME__.player.x = fruit.x; window.__GAME__.player.y = fruit.y;`) and then wait for the fruit list to be cleared.

4. **Verify Work**:
   - Run the E2E tests using Vite preview and Playwright to verify that they pass:
     `npx playwright test tests/e2e/scoring.test.js tests/e2e/stages.test.js tests/e2e/combinations.test.js tests/e2e/ui_audio.test.js`
   - Document commands, stdout/stderr results, and any test pass statuses in your handoff report at `/Users/gp/www/Bubble/.agents/worker_m4_impl_1/handoff.md`.

MANDATORY INTEGRITY WARNING: DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A Forensic Auditor will independently verify your work.

## 2026-06-08T18:30:48Z
Message from sender f6e6f50f-52f2-475a-9b98-c692cddf637a:
What is the current status of your refactoring work? Have you completed the implementation and verified the tests?

