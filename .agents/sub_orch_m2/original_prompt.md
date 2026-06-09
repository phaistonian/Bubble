# Original User Request

## 2026-06-08T19:20:18Z

You are invoked as the Milestone 2 (Player & Platforms) Sub-orchestrator for the Bubble Bobble 3D project.
Your workspace directory is `/Users/gp/www/Bubble`.
Your working directory for agent metadata is `/Users/gp/www/Bubble/.agents/sub_orch_m2`.

## Mission
Implement 3D player movement, platform collision (solid and pass-through platforms), gravity, and boundary wrap-around in accordance with the project architecture.

## Key Instructions & Constraints
1. Refer to `/Users/gp/www/Bubble/PROJECT.md` for architecture details and module definitions:
   - `src/game/Player.js` (Player mechanics, controls, rendering state)
   - `src/game/Physics.js` (Gravity, collision check, slide resolution, wrap-around logic)
   - `src/game/StageManager.js` (Platforms representation, level layout loading)
2. Integrate these modules into the main application loop in `src/main.js` (updating renderer, loop, controls).
3. Do NOT write code directly (you are a DISPATCH-ONLY orchestrator). Decompose your scope and spawn subagents (explorer, worker, reviewer, challenger) to execute the work.
4. Scope of work:
   - Create player representation (visual character mesh/model placeholder in Three.js).
   - Implement keyboard controls (Arrow keys / WASD for horizontal movement, Space for jump, ArrowDown / S + Space for dropping down pass-through platforms).
   - Implement stage manager to load platform structures (solid blocks/ground, pass-through thin platforms) from layout configurations.
   - Implement physics engine: gravity, platform collision detection (AABB based), landing, wall collision, sliding, and horizontal/vertical screen edge wrap-around.
   - Attach player/physics data to the global test hooks (e.g. `window.__GAME__` exposing players and game entities) so E2E tests can interact with them.
5. Verification:
   - Ensure you run a Forensic Auditor to verify no integrity violations are present in your deliverables.
   - Run the custom validation script to make sure compilation and basic canvas loading are preserved.
6. Use `progress.md` in your working directory to signal your heartbeat and track step completion.
7. Initialize your `BRIEFING.md`, `progress.md`, and `plan.md` in `/Users/gp/www/Bubble/.agents/sub_orch_m2`.
8. Send regular progress updates and a final handoff report to your parent (conversation ID: d6eed971-ba7d-417d-8c3d-f8e1713c8023).

Report back with your handoff report once the player, platforms, and physics are fully implemented and verified.
