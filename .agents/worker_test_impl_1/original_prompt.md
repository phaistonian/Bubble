## 2026-06-08T15:54:18Z
You are invoked as a worker subagent to implement the E2E test runner and files for Bubble Bobble 3D.
Your working directory is `/Users/gp/www/Bubble/.agents/worker_test_impl_1`.
Your workspace directory is `/Users/gp/www/Bubble`.

### Objective
1. Set up the Playwright configuration (`playwright.config.js` or similar) in the workspace root.
   - Configure Chromium with WebGL/WebRTC/Audio software flags:
     `--use-gl=angle`, `--use-angle=swiftshader`, `--ignore-gpu-blocklist`, `--use-fake-device-for-media-stream`, `--use-fake-ui-for-media-stream`, `--mute-audio`.
   - Setup local server to run automatically (`npm run dev` on port 5173).
2. Create all 9 test files in `tests/e2e/` implementing the 82 test cases specified in `/Users/gp/www/Bubble/TEST_INFRA.md`:
   - `tests/e2e/movement.test.js` (Feature 1: Player Movement - 10 cases)
   - `tests/e2e/bubbles.test.js` (Feature 2: Bubble Shooting - 10 cases)
   - `tests/e2e/enemies.test.js` (Feature 3: Enemy AI - 10 cases)
   - `tests/e2e/scoring.test.js` (Feature 4: Popping & Scoring - 10 cases)
   - `tests/e2e/stages.test.js` (Feature 5: Stage Transition - 10 cases)
   - `tests/e2e/multiplayer.test.js` (Feature 6: WebRTC Multiplayer - 10 cases)
   - `tests/e2e/ui_audio.test.js` (Feature 7: Intro UI, Audio & High Scores - 10 cases)
   - `tests/e2e/combinations.test.js` (Tier 3 Combinations - 10 cases)
   - `tests/e2e/scenarios.test.js` (Tier 4 Scenarios - 7 cases)
3. To ensure tests do not hang or fail in CI before the implementation track is complete, add a graceful check in `test.beforeEach` for each test file (except the initial smoke/loading checks):
   - Check if `window.__GAME__` (or the specific required feature object) is defined on the page.
   - If it is not defined, call `test.skip('Feature not yet implemented')`.
   - Write at least one active "Smoke Test" that runs against `window.__THREE_APP__` (which is already implemented in `src/main.js`) to verify the Three.js canvas loads and renders successfully. This smoke test MUST pass right now!
4. Install playwright browsers using `npx playwright install chromium` (or ensure it runs in the test setup).
5. Run the Playwright test command (`npx playwright test` or `npm run test:e2e` after adding it to `package.json` if necessary, or running it directly) to verify that:
   - The test suite launches and runs.
   - The smoke test passes.
   - The unimplemented feature tests are marked as skipped (not failed) so the runner exits with code 0.
6. Write a summary of the implementation and test results into `/Users/gp/www/Bubble/.agents/worker_test_impl_1/handoff.md`.

### Key Constraints
- DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A Forensic Auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.
- Do NOT modify the game source code in `src/` (that is the job of the Implementation Track). Only modify/create files in `tests/` and configuration files (like `playwright.config.js`, `package.json`).
- Ensure all 82 test cases are physically declared and implemented (even if they skip when `window.__GAME__` is missing).
