## 2026-06-08T16:21:36Z

Analyze the Bubble Bobble 3D project codebase. Explore how Three.js is configured in `src/main.js` and examine the E2E test files (`tests/e2e/*.test.js`) to extract:
1. The expected values or constraints for world width and height (`window.__GAME__.world.width` and `window.__GAME__.world.height`).
2. The expected coordinate system, platform layouts, player bounding box, and visual representations.
3. How keys are captured and handled in existing tests.
4. The exact methods and properties expected on `window.__GAME__` across ALL test files (movement, bubbles, enemies, stages, etc.).

Write your analysis report to `/Users/gp/www/Bubble/.agents/sub_orch_m2/explorer_analysis.md`. Include a proposed coordinate mapping and design for Player, Physics, and StageManager.
