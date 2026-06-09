# Challenger Task — Milestone 3 Verification (Independent)

## Mission
Empirically verify the correctness, performance, and boundary behavior of the Milestone 3 implementation. Pay close attention to bubble physics, enemy AI states, and collision corner cases.

## Working Directory
`/Users/gp/www/Bubble/.agents/teamwork_preview_challenger_m3_2`

## Key Focus Areas
1. **Edge/Boundary Cases**: Test bubble shooting right at screen boundaries (wrap-around). Confirm positions do not break or cause visual gaps.
2. **Jittering**: Ensure enemies do not jitter on platforms, especially micro-platforms (e.g. width 1).
3. **Collision Precision**: Verify that enemy-platform push-out works from all angles (especially below).
4. **Fruit Fall-Through**: Verify fruit landing logic on platforms.
5. **Pop Chain/Multi-pop**: Check if popping a trapped bubble triggers adjacent trapped bubbles.

## Verification
Run tests or write test cases if needed. Verify using Playwright:
```bash
npx playwright test tests/e2e/bubbles.test.js tests/e2e/enemies.test.js tests/e2e/scoring.test.js
```
Write a `challenger_report.md` in your working directory and report back.

## 2026-06-08T17:51:08Z
Empirically challenge the Milestone 3 implementation (Independent).
Your working directory is `/Users/gp/www/Bubble/.agents/teamwork_preview_challenger_m3_2`.
Read:
1. `original_prompt.md` in your working directory.
2. The worker's handoff report at `/Users/gp/www/Bubble/.agents/teamwork_preview_worker_m3_2/handoff.md`.

Validate corner cases:
- Bubble wrap-around shooting at viewport boundaries.
- Enemy patrol stability on narrow platforms (micro-platform width 1) - confirm turn cooldown prevents jittering.
- Solid platform push-out math (especially below platform).
- Pop chain / cascade and coordinates at wrap boundaries.
- Fruit fall-through and collision collection during transitions.
Run E2E tests:
```bash
npx playwright test tests/e2e/bubbles.test.js tests/e2e/enemies.test.js tests/e2e/scoring.test.js
```
Write a `challenger_report.md` in your working directory and report back.
