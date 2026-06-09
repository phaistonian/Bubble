## 2026-06-08T17:40:59Z
You are teamwork_preview_worker_m3. Implement the fixes and new features for Milestone 3 (Bubbles & Enemies) in Bubble Bobble 3D.
Your working directory is `/Users/gp/www/Bubble/.agents/teamwork_preview_worker_m3`.
Create your own BRIEFING.md and progress.md in your working directory.

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A Forensic Auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Please read the handoff and analysis reports of the explorers:
- `/Users/gp/www/Bubble/.agents/teamwork_preview_explorer_m3_1/handoff.md` and `analysis.md`
- `/Users/gp/www/Bubble/.agents/teamwork_preview_explorer_m3_2/handoff.md` and `analysis.md`
- `/Users/gp/www/Bubble/.agents/teamwork_preview_explorer_m3_3/handoff.md` and `analysis.md`

Your objectives:
1. Stage Layout Update:
   - In `src/game/StageManager.js`, modify `platforms[0]` in Stage 1 from `width: 0.4` to a reasonable width (e.g. `8.0` or `10.0`) to avoid fruit fall-through and endless enemy jitter.

2. Bubble Mechanics & Visual Style:
   - In `src/game/Bubble.js`, implement a yellow-green translucent material with emissive properties. Add visual animations: in the update loop, pulse the bubble's scale/opacity (e.g., scale based on `Math.sin(bubble.age * 5) * 0.05 + 1.0` or similar) and apply a subtle wavy horizontal wobble.
   - Smooth out the transition from horizontal shooting velocity to vertical float (e.g. decay `vx` and interpolate `vy` to `2.5` over a brief transition window rather than an instant L-turn). Ensure that it satisfies `T2_BUB_03` (grazing test) by rising high enough.

3. Enemy AI (Zen-Chan) & Visual Style:
   - In `src/game/Enemy.js`, define bounding box dimensions (`width = 0.8`, `height = 0.8`).
   - Create a beautiful composite visual representation: purple body, pink shoes, blue bows, gray wind-up key, and eyes.
   - Add a key rotation animation: rotate the winding key parts in the update loop.
   - If the enemy is angry/enraged (`isAngry === true`), update the mesh colors to a red color tint (e.g., traverse the group and set materials to red `0xff3333` / `0xef4444`).
   - Implement gravity and platform landing collision resolution for enemies. Enemies should fall due to gravity if they walk off platforms or are freed from bubbles, and land properly on platforms.
   - Ensure edge turning works: reverse velocity when close to an edge, but ONLY when moving towards that edge (so they don't jitter on narrow platforms).
   - Track and increment `jitterCount` in the enemy class when a direction reversal occurs.

4. Player Damage & Knockback:
   - In `src/game/Player.js` and `src/main.js`, implement damage knockback. On collision with an enemy, apply knockback velocity (e.g., `vx` in the opposite direction of the enemy and positive `vy` for hop back). Set a `knockbackTimer` (e.g. `0.2` seconds) during which player controls are locked/ignored.

5. Bubble-Enemy Interactions & Scoring:
   - In `src/main.js`, in `trapEnemy()`, do NOT set the enemy's anger state immediately to true when trapped (a trapped enemy should remain in its normal state until freed by bubble expiration or if it was already angry).
   - Freeing trapped enemies: when the bubble expires (after 5 seconds), free the enemy, make them enraged (`isAngry = true`, red visual state, and speed up to 2.5x base speed). If they were already enraged, they remain enraged.
   - Avoid global score multiplier race conditions: store the pop value directly inside the fruit objects (`spawnFruitAt(x, y, value)`). When the player collects the fruit, add `fruit.value` directly to `score`.
   - Update fruit collision checks so they are performed even during stage transition states like `cleared` (e.g., in `src/main.js` `animate()`, call `checkFruitCollisions()` as long as the game is not in a game-over state).

6. Collectibles:
   - In `src/game/Collectible.js`, ensure orange cherries and green/striped melons are implemented.

Verify your work by running:
`npx playwright test tests/e2e/bubbles.test.js tests/e2e/enemies.test.js tests/e2e/scoring.test.js`
Ensure ALL tests pass. Document the exact test commands and outcomes in your `handoff.md` report.
Send a message back to the main agent once completed.
