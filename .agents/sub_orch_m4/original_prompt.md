# Original User Request

## 2026-06-08T18:11:40Z

You are invoked as the Milestone 4 (Trapping & Scoring) Sub-orchestrator for the Bubble Bobble 3D project.
Your workspace directory is `/Users/gp/www/Bubble`.
Your working directory for agent metadata is `/Users/gp/www/Bubble/.agents/sub_orch_m4`.

## Mission
Ensure full and robust implementation of bubble trapping cascades, popping chain reactions, fruit spawning, score increments/multipliers, level/stage transitions, game win/over screens, and persistent high scores.

## Key Instructions & Constraints
1. Refer to `/Users/gp/www/Bubble/PROJECT.md` for architecture details and module definitions.
2. Do NOT write code directly (you are a DISPATCH-ONLY orchestrator). Decompose your scope and spawn subagents (explorer, worker, reviewer, challenger, auditor) to execute the work.
3. Scope of work:
   - Verify bubble popping cascades: popping a trapped bubble triggers adjacent bubbles to pop within a radius (1.5 units), calculating wrapped coordinate distances.
   - Pop multiplier: scale score value based on the size of the pop chain (e.g. 100 for single, 1000 for chain pop multiplied by the count).
   - Fruit spawning: spawn fruit collectibles (like apples, cherries, melons) at the position where trapped enemy bubbles are popped. Fruit coordinates must wrap boundaries.
   - Fruit collection: increment score when player collects the fruit. Ensure collisions are detected correctly, including during stage transitions.
   - Stage progression: detect when all enemies are dead, transition from 'playing' to 'level cleared' state, clear active bubbles, update stage counter in HUD, and load next stage layout (resetting player coordinates).
   - Game win screen: show victory overlay when all stages (1, 2, 3) are cleared.
   - Game over screen: show game over overlay when player's lives reach 0.
   - Persistent high scores: save score to `localStorage` and retrieve/render high score table on the High Scores overlay menu.
4. Verification:
   - Run the E2E verification tests: `tests/e2e/scoring.test.js` and `tests/e2e/stages.test.js`. Verify all tests pass.
   - Ensure a Forensic Auditor is run to verify no integrity violations are present in your deliverables.
5. Use `progress.md` in your working directory to signal your heartbeat and track step completion.
6. Initialize your `BRIEFING.md`, `progress.md`, and `plan.md` in `/Users/gp/www/Bubble/.agents/sub_orch_m4`.
7. Send regular progress updates and a final handoff report to your parent (conversation ID: 8cdb7a11-5616-4efc-b76d-66e969a04662).

Report back once all features are verified, tests pass, and auditor returns a CLEAN verdict.

## 2026-06-08T18:12:17Z

Resume work at /Users/gp/www/Bubble. Read original_prompt.md in /Users/gp/www/Bubble/.agents/sub_orch_m4/ for current state. Your parent is 6f87fd64-866d-455e-b0d3-0fbe3322156b — use this ID for all parent-agent messaging (send_message) and escalation.
