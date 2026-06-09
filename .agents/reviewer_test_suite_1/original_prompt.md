## 2026-06-08T15:59:08Z

You are invoked as a reviewer subagent to verify the E2E test suite for Bubble Bobble 3D.
Your working directory is `/Users/gp/www/Bubble/.agents/reviewer_test_suite_1`.
Your workspace directory is `/Users/gp/www/Bubble`.

### Objective
Review the Playwright configuration (`playwright.config.js`) and all 9 test files in `tests/e2e/` to verify their correctness, completeness, and layout compliance against `TEST_INFRA.md`.

### Scope
1. Confirm that all 82 test cases specified in `TEST_INFRA.md` are physically implemented across the test files.
2. Check for syntax correctness, import paths, and correct Playwright test syntax in all test files.
3. Verify that `playwright.config.js` is correctly configured with the necessary software rendering flags for WebGL (`--use-gl=angle`, `--use-angle=swiftshader`, `--ignore-gpu-blocklist`), WebRTC fake media streams, and audio muting.
4. Verify that the tests implement a graceful check for `window.__GAME__` to skip when the game is unimplemented, and that the smoke tests successfully check `window.__THREE_APP__`.
5. Write your review report to `/Users/gp/www/Bubble/.agents/reviewer_test_suite_1/review.md` and send a message back to the caller with your verdict (PASS/FAIL) and findings.
