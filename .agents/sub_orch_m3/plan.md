# Execution Plan — Milestone 3 (Bubbles & Enemies)

This document outlines the step-by-step execution plan for implementing, reviewing, and verifying Milestone 3.

## Plan Steps
1. **Step 1: Codebase & Test Exploration**
   - Dispatch an Explorer to review current state of `src/game/Bubble.js`, `src/game/Enemy.js`, `src/game/Physics.js`, `src/main.js`, and `tests/e2e/bubbles.test.js`/`tests/e2e/enemies.test.js`.
   - Run the initial test suite via a worker to establish a baseline of what passes or fails.

2. **Step 2: Bubble Mechanics & Visuals**
   - Dispatch a Worker to implement/correct:
     - Bubble shooting direction and speed.
     - Horizontal-to-vertical float physics transition after horizontalTime range.
     - Translucent yellow-green glowing sphere material with metalness/emissive properties.
     - Bubble lifecycle (5 seconds limit) and coordinate wrap-around.
   - Run verification via Reviewer and Challenger.

3. **Step 3: Enemy AI & Custom Zen-Chan Model**
   - Dispatch a Worker to implement/correct:
     - Patrol behavior, reversing direction on hitting walls/screen edges.
     - Edge turning (do not fall off platform edges unless forced).
     - Custom Zen-Chan 3D representation: purple wind-up toy, pink shoes, blue bow, gray winding key, and eyes (NO plain boxes).
     - Player damage, invincibility frames (blinking), and knockback on collision.
     - Level timer expiration causing enemies to turn red and move faster (enraged state).

4. **Step 4: Trapping, Popping, and Recovery**
   - Dispatch a Worker to implement/correct:
     - Trapping enemies on collision with unfired/patrolling bubbles.
     - Age-expiry automatic popping and recovery of trapped enemies in an enraged state (speedup + red color).
     - Manual bubble pops, cascade reactions, fruit spawning, and score multiplier updates.
     - E2E tests for trapping/popping/recovery.

5. **Step 5: Verification & Integrity Audit**
   - Verify that all 20 tests in `tests/e2e/bubbles.test.js` and `tests/e2e/enemies.test.js` pass.
   - Dispatch a Forensic Auditor to ensure no cheating/integrity violations (such as hardcoded test outcomes or dummy implementations).
