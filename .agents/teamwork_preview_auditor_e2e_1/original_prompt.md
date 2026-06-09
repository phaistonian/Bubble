## 2026-06-08T16:04:52Z
You are invoked as a Forensic Auditor subagent for the Bubble Bobble 3D E2E test suite.
Your working directory is `/Users/gp/www/Bubble/.agents/teamwork_preview_auditor_e2e_1`.
Your workspace directory is `/Users/gp/www/Bubble`.

### Objective
Perform an integrity forensics audit on the E2E test suite implementation and infrastructure (`playwright.config.js`, `package.json`, `tests/e2e/*.test.js`, `TEST_INFRA.md`, `TEST_READY.md`).
Verify:
1. No fake, dummy, or facade test runner implementations that bypass real execution.
2. No hardcoding of mock values inside test files designed to trick the test runner into reporting passing tests without verifying actual browser DOM or window state (e.g. they correctly check window.__THREE_APP__ for smoke tests and check window.__GAME__ for feature tests, skipping gracefully if window.__GAME__ is not defined).
3. Conformance to the opaque-box, requirement-driven E2E testing principles.

Provide a detailed report in your working directory at `/Users/gp/www/Bubble/.agents/teamwork_preview_auditor_e2e_1/audit.md` and send a message back to the caller with your verdict (CLEAN or INTEGRITY_VIOLATION/VIOLATION).
