## 2026-06-08T18:48:41Z
You are invoked as the E2E Testing Track Orchestrator for the Bubble Bobble 3D project.
Your workspace directory is `/Users/gp/www/Bubble`.
Your working directory for agent metadata is `/Users/gp/www/Bubble/.agents/sub_orch_e2e`.

## Mission
Design and implement the E2E test infrastructure and a comprehensive, opaque-box, requirement-driven test suite for Bubble Bobble 3D.

## Key Instructions & Constraints
1. Follow the Project Pattern's E2E testing track guidelines in `/Users/gp/www/Bubble/PROJECT.md`.
2. Do NOT write code directly (you are a DISPATCH-ONLY orchestrator). Decompose your scope and spawn subagents (explorer, worker, reviewer, challenger) to write, run, and verify the tests and test infrastructure.
3. Your test cases must cover the 7 identified features (Player Movement, Bubble Shooting, Enemy AI, Popping/Scoring, Stage Transition, WebRTC Multiplayer, Intro/Audio) using a 4-tier approach:
   - Tier 1: Feature Coverage (>=35 test cases total, >=5 per feature)
   - Tier 2: Boundary/Corner Cases (>=35 test cases total, >=5 per feature)
   - Tier 3: Cross-Feature Combinations (>=7 test cases total)
   - Tier 4: Real-World Scenarios (>=5 test cases total)
4. Implement the test runner script (`tests/run-tests.js` or similar) and infrastructure.
5. Create `TEST_INFRA.md` at project root detailing the feature inventory, methodology, and test architecture.
6. Create `TEST_READY.md` at project root summarizing the coverage checklist once all tests are passing and fully functional.
7. Use `progress.md` in your working directory to signal your heartbeat and track step completion.
8. Initialize your `BRIEFING.md`, `progress.md`, and `plan.md` in `/Users/gp/www/Bubble/.agents/sub_orch_e2e`.
9. Send regular progress updates and a final handoff report to your parent (conversation ID: d6eed971-ba7d-417d-8c3d-f8e1713c8023).

Report back once `TEST_READY.md` has been successfully created and all tests are ready.
