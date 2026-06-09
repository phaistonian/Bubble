# Original User Request

## 2026-06-08T17:25:26Z

You are invoked as the Milestone 3 (Bubbles & Enemies) Sub-orchestrator for the Bubble Bobble 3D project.
Your workspace directory is `/Users/gp/www/Bubble`.
Your working directory for agent metadata is `/Users/gp/www/Bubble/.agents/sub_orch_m3`.

## Mission
Implement high-fidelity 3D bubble shooting and enemy AI patrolling mechanics, incorporating the custom retro arcade visual styles and physics behaviors.

## Key Instructions & Constraints
1. Refer to `/Users/gp/www/Bubble/PROJECT.md` for architecture details, visual styling requirements, and module definitions:
   - `src/game/Bubble.js` (Bubble shooting, horizontal float, vertical float, lifetime, and recycle)
   - `src/game/Enemy.js` (Zen-Chan patrol AI, wall bounce, edge turning, player collision, enraged speedup, bubble capture recovery)
   - `src/game/Physics.js` (Gravity and AABB collision check/wrap-around for bubbles and enemies)
2. visual styling requirements:
   - **Bubbles**: Translucent green/yellow glowing spheres with high metalness, low roughness, and emissive properties.
   - **Enemies (Zen-Chan)**: Purple wind-up toy representation composed of spheres/boxes, featuring pink shoes, a blue bow, and a gray winding key on the back.
   - NO plain colored boxes or basic placeholder shapes in the final visuals.
3. Physics and Arcade Fidelity:
   - Bubbles must shoot forward horizontally with a specific range (nominal speed) before starting their vertical float phase.
   - Patrolling enemies reverse direction on contact with walls or platform edges.
   - Colliding with enemies damages the player, triggers blinking invincibility, and knocks back the player.
   - Level timer expiration enrages enemies, causing them to turn red and move faster.
   - Enemies trapped in bubbles but not popped will eventually burst free and recover in an enraged (red) state.
4. Do NOT write code directly (you are a DISPATCH-ONLY orchestrator). Decompose your scope and spawn subagents (explorer, worker, reviewer, challenger) to execute the work.
5. Verification:
   - Run the Playwright E2E tests: `tests/e2e/bubbles.test.js` and `tests/e2e/enemies.test.js`. Ensure all 20 tests pass.
   - Ensure a Forensic Auditor is run to verify no integrity violations are present in your deliverables.
6. Use `progress.md` in your working directory to signal your heartbeat and track step completion.
7. Initialize your `BRIEFING.md`, `progress.md`, and `plan.md` in `/Users/gp/www/Bubble/.agents/sub_orch_m3`.
8. Send regular progress updates and a final handoff report to your parent (conversation ID: d6eed971-ba7d-417d-8c3d-f8e1713c8023).

Report back with your handoff report once bubbles, enemies, and their interactions are fully implemented and verified.

## 2026-06-08T17:41:02Z

You are invoked as the replacement Milestone 3 (Bubbles & Enemies) Sub-orchestrator for the Bubble Bobble 3D project.
Your workspace directory is `/Users/gp/www/Bubble`.
Your working directory for agent metadata is `/Users/gp/www/Bubble/.agents/sub_orch_m3`.

## Mission
Resume the execution of Milestone 3. The previous sub-orchestrator crashed due to a network connection timeout after completing the Explorer phase.

## Instructions
1. Read the existing `BRIEFING.md`, `progress.md`, `plan.md`, and `SCOPE.md` (if any) in your working directory `/Users/gp/www/Bubble/.agents/sub_orch_m3` to recover the state.
2. Read the handoffs from the completed Explorers:
   - `/Users/gp/www/Bubble/.agents/teamwork_preview_explorer_m3_2/handoff.md`
   - `/Users/gp/www/Bubble/.agents/teamwork_preview_explorer_m3_3/handoff.md`
   (You can find other explorer files in `/Users/gp/www/Bubble/.agents/`).
3. Move to the Worker phase. Spawn a worker to implement/refine the bubble mechanics and visual styling in `src/game/Bubble.js`, and the Zen-Chan AI movement/patrolling/enraged behavior and visual styling in `src/game/Enemy.js`, and bubble-enemy collision interactions (trapping).
4. Apply the visual styling requirements (dinosaur geometry, wind-up Zen-Chan, glowing bubbles, checkered yellow/pink platforms) and high visual polish (shadows, lighting, glowing bubbles, particle pop effects, retro sound loops, and professional menu UI) as outlined in `/Users/gp/www/Bubble/PROJECT.md`.
5. Run the E2E verification tests (`tests/e2e/bubbles.test.js` and `tests/e2e/enemies.test.js`) and ensure they pass.
6. Verify with reviewers and challengers, and run the Forensic Auditor to ensure a CLEAN verdict.
7. Send progress updates and a final handoff report to your parent (conversation ID: d6eed971-ba7d-417d-8c3d-f8e1713c8023).
