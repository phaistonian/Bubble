# Execution Plan — Milestone 4 (Trapping & Scoring)

This document outlines the step-by-step execution plan for implementing, reviewing, and verifying Milestone 4.

## Plan Steps
1. **Step 1: Codebase & Test Exploration**
   - Dispatch an Explorer to review current state of `src/game/Bubble.js`, `src/game/Collectible.js`, `src/game/StageManager.js`, `src/ui/UIController.js`, `src/ui/Storage.js`, and `tests/e2e/scoring.test.js`/`tests/e2e/stages.test.js`.
   - Run the initial test suite via a worker to establish a baseline of what passes or fails.

2. **Step 2: Bubble Popping Cascades & Pop Multipliers**
   - Dispatch a Worker to implement/correct:
     - Popping cascade check: popping a trapped bubble triggers adjacent bubbles to pop within 1.5 units, with wrapped coordinate distance calculation.
     - Pop score multiplier logic: single pop = 100 points, chain pop = 1000 * chain_length points.
   - Verify with Reviewer, Challenger, and Auditor.

3. **Step 3: Fruit Spawning & Collection**
   - Dispatch a Worker to implement/correct:
     - Spawning fruits (apples, cherries, melons) at the position where trapped enemies are popped, ensuring wrapped boundaries.
     - Fruit visual styling matching Three.js composite shape specifications.
     - Collision detection and collection logic (incrementing player score), ensuring correct detection during stage transitions.
   - Verify with Reviewer, Challenger, and Auditor.

4. **Step 4: Stage Progression & Overlays**
   - Dispatch a Worker to implement/correct:
     - Level transition: detect all enemies dead, transition to 'level cleared', clear active bubbles, increment stage HUD counter, load next stage (resetting player coordinates).
     - Game win screen: show victory overlay when stages 1, 2, and 3 are cleared.
     - Game over screen: show game over overlay when lives reach 0.
   - Verify with Reviewer, Challenger, and Auditor.

5. **Step 5: High Score Persistence**
   - Dispatch a Worker to implement/correct:
     - Saving high scores to `localStorage` (via Storage.js wrapper if it exists).
     - Retrieving and rendering high score list on the High Scores menu overlay.
   - Verify with Reviewer, Challenger, and Auditor.

6. **Step 6: Final Verification & Integrity Audit**
   - Run `tests/e2e/scoring.test.js` and `tests/e2e/stages.test.js` to ensure 100% pass rate.
   - Run Forensic Auditor to obtain CLEAN verdict.
