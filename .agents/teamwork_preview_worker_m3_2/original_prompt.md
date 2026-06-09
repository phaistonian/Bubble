# Worker Task — Milestone 3 (Bubbles & Enemies) Implementation

## Mission
Implement and refine the bubble mechanics, Zen-Chan AI patrolling/enraged behaviors, and bubble-enemy collision/trapping interactions, ensuring that all visual styling requirements and arcade fidelity criteria are met, and all E2E tests in `tests/e2e/bubbles.test.js`, `tests/e2e/enemies.test.js`, and `tests/e2e/scoring.test.js` pass.

## Working Directory
`/Users/gp/www/Bubble/.agents/teamwork_preview_worker_m3_2`

## Detailed Tasks

1. **Stage Layout Update (`src/game/StageManager.js`)**
   - Widen Stage 1's `platforms[0]` (the solid platform) from `width: 0.4` to `width: 12.0` (or another appropriate width like `12` or `16`) to ensure fruits spawned at `platSolid.x + 1` do not fall off the edge (fixing `T2_POP_03`), and to prevent enemy jittering on that platform (fixing `T2_ENE_02`).

2. **Bubble Mechanics & Visuals (`src/game/Bubble.js`, `src/main.js`)**
   - Implement bubble shooting forward horizontally with nominal speed (`12` or `-12` depending on facing) and decay-based velocity transition to vertical rising phase after `horizontalTime` (e.g. `0.5` seconds or similar).
   - Design custom translucent yellow-green glowing sphere material with high metalness, low roughness, and emissive properties. Ensure no plain colored boxes are used. Add subtle scale/opacity pulsing animations.
   - Enforce bubble coordinate wrap-around at boundaries.
   - Enforce 5-second lifetime limit and limit-based recycling.

3. **Enemy AI & Custom Zen-Chan Model (`src/game/Enemy.js`, `src/main.js`)**
   - Implement patrol movement, reversing direction on contact with walls or viewport boundaries.
   - Implement edge turning: check platform boundaries so that standard patrolling enemies turn around before walking off platform edges.
   - Implement custom Zen-Chan 3D representation: purple wind-up toy made of Three.js primitive shapes (spheres, boxes), featuring pink shoes, a blue bow, and a gray winding key on the back.
   - Add gravity/falling physics to enemies when they are not on platforms, and ensure they are pushed out to the top of solid platforms when intersecting them from below (fixing `T2_ENE_01`).
   - Add angry speedup: when the level timer expires, or when they recover from bubble trapping, enemies become enraged (isAngry = true), turn red (modify material color/emissive), and move faster.
   - Track and limit `jitterCount` or implement a non-jittering turn state to avoid endless edge-jitter (fixing `T2_ENE_02`).

4. **Player Damage, Blinking, and Knockback (`src/game/Player.js`, `src/main.js`)**
   - Colliding with enemies damages the player, triggers blinking invincibility (flashing mesh opacity/visibility), and applies knockback velocity (changing vx/vy) to knock the player back.
   - Support simultaneous collision on multiple players in co-op mode (fixing `T2_ENE_04`).

5. **Trapping, Popping, and Recovery (`src/main.js`, `src/game/Bubble.js`)**
   - When an active bubble collides with an active enemy, trap the enemy (set `bubble.isTrapped = true`, `enemy.isTrapped = true`, sync position/parent).
   - If a trapped bubble's age reaches its lifetime limit, it must pop automatically, freeing the enemy in an enraged state (isAngry = true).
   - If player collides with a trapped bubble, pop the bubble manually, spawn fruit at the bubble's position (using coordinates synchronized at wrap boundaries, fixing `T2_POP_01`), increment score, trigger chain/cascade popping of adjacent trapped bubbles, and update score multipliers.
   - Support double collision: if a player hits both a trapped bubble and an active enemy at the same time, the player takes damage and the bubble pops (fixing `T2_POP_05`).

6. **Collectibles & Transitions (`src/game/Collectible.js`, `src/main.js`)**
   - Implement fruit collectibles: red apples, orange cherries, and green/striped melons using primitive composites.
   - Ensure fruit collection detection remains active even during non-playing transition states (like `'cleared'`) in `src/main.js` (fixing `T2_POP_04`).
   - Widen fruit falling collision detection to stop fruits on solid platforms.

7. **E2E Testing & Verification**
   - Run Playwright E2E tests: `tests/e2e/bubbles.test.js`, `tests/e2e/enemies.test.js`, and `tests/e2e/scoring.test.js`.
   - Verify that all 20+ tests pass cleanly.

## MANDATORY INTEGRITY WARNING
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A Forensic Auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

## 2026-06-08T17:43:08Z
You are the Milestone 3 implementation worker.
Your working directory is `/Users/gp/www/Bubble/.agents/teamwork_preview_worker_m3_2`.
Please read:
1. `original_prompt.md` in your working directory for detailed implementation tasks and constraints.
2. `BRIEFING.md` and `progress.md` in your working directory to understand identity/workflow.
3. The explorer handoff reports at `/Users/gp/www/Bubble/.agents/teamwork_preview_explorer_m3_2/handoff.md` and `/Users/gp/www/Bubble/.agents/teamwork_preview_explorer_m3_3/handoff.md` to get specific details on test failures and bugs.

Your tasks:
- Widen Stage 1 platform 0 in `src/game/StageManager.js` (change width from 0.4 to 12.0).
- Implement bubble mechanics, translucent yellow-green glowing sphere material, horizontal-to-vertical decay rising velocity, coordinate wrap-around, and 5-second lifetime limit in `src/game/Bubble.js` and `src/main.js`.
- Implement Zen-Chan movement, patrol, edge turning, custom 3D composite primitives (purple body, pink shoes, blue bow, gray winding key, eyes), gravity, angry speedup (turning red), and micro-platform jitter reduction in `src/game/Enemy.js` and `src/main.js`.
- Implement player damage, knockback, and invincibility flashing (mesh blinking) in `src/game/Player.js` and `src/main.js`.
- Implement trapping, popping, fruit collection during transitions (like 'cleared'), scoring, chain reaction pops, and double collision behavior.
- Implement fruits (apple, cherry, melon) and correct colors (orange cherry, green/striped melon) in `src/game/Collectible.js`.
- Run the E2E verification tests (`tests/e2e/bubbles.test.js`, `tests/e2e/enemies.test.js`, and `tests/e2e/scoring.test.js`) and ensure they all pass.
- Write a `handoff.md` in your working directory summarizing what you implemented, what changes were made, and the test command/results.
- Report back to parent (sub_orch_m3) once complete.

MANDATORY INTEGRITY WARNING: DO NOT CHEAT. All implementations must be genuine. Do not hardcode test results, create dummy implementations, or circumvent tests.

