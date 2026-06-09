## 2026-06-09T00:11:51Z
You are teamwork_preview_auditor for Milestone 6.
Your working directory is /Users/gp/www/Bubble/.agents/teamwork_preview_auditor_m6_1.
Your task is to run forensic integrity checks on the Milestone 6 implementation.
Integrity Forensics:
- Verify that the AudioManager, Storage, and UI are fully and properly implemented, rather than hardcoded or cheated to pass the tests.
- Ensure that the application doesn't cheat the playwright E2E assertions (e.g. there should be no hardcoded test outputs or dummy behaviors designed specifically to mock test inputs).
- Confirm that the graphics geometries, shadow mappings, and particle pop triggers are genuinely implemented in Player.js, Enemy.js, Collectible.js, Renderer.js, and Engine.js.
- Run `npm run build`, `npm run test:verify`, and `npm run test:e2e`.
- Write your audit verdict and evidence to /Users/gp/www/Bubble/.agents/teamwork_preview_auditor_m6_1/audit.md. Your verdict MUST be clean if no integrity violations are found. Report back to the parent.
