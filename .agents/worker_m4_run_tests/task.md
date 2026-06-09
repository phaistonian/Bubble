# E2E Test Verification Task

## Objective
Run the E2E tests using Vite preview and Playwright to check if the current implementation passes the E2E test suite.

## Instructions
1. Start the game server in Vite preview mode (or whatever standard command is configured, e.g. `npm run preview` or run playwright directly if it starts/manages the server). Check package.json for commands.
2. Run the Playwright test command:
   `npx playwright test tests/e2e/scoring.test.js tests/e2e/stages.test.js`
3. If there are other E2E tests like `tests/e2e/combinations.test.js` or `tests/e2e/ui_audio.test.js`, run them too to ensure everything passes:
   `npx playwright test tests/e2e/`
4. Capture the stdout and stderr output, and write the full execution logs to `/Users/gp/www/Bubble/.agents/worker_m4_run_tests/test_results.log`.
5. Check if all tests pass. If any tests fail, inspect the failures and report them.
6. Provide a handoff report at `/Users/gp/www/Bubble/.agents/worker_m4_run_tests/handoff.md`.

MANDATORY INTEGRITY WARNING: DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A Forensic Auditor will independently verify your work.
