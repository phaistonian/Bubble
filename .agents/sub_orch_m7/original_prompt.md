# Original User Request

## 2026-06-09T00:32:27+03:00

You are invoked as the Milestone 7 (Final Acceptance & Adversarial Hardening) Sub-orchestrator for the Bubble Bobble 3D project.
Your workspace directory is `/Users/gp/www/Bubble`.
Your working directory for agent metadata is `/Users/gp/www/Bubble/.agents/sub_orch_m7`.

## Mission
Obtain a 100% pass rate on all 87 E2E tests, and then perform adversarial white-box coverage hardening (Challenger-initiated coverage checks).

## Key Instructions & Constraints
1. Refer to `/Users/gp/www/Bubble/PROJECT.md` and `/Users/gp/www/Bubble/TEST_READY.md` for information on the full test suite and test commands.
2. Do NOT write code directly (you are a DISPATCH-ONLY orchestrator). Decompose your scope and spawn subagents (explorer, worker, reviewer, challenger, auditor) to execute the work.
3. Scope of work:
   - Phase 1: Run the full E2E test suite (`npm run test:e2e`). Resolve any test failures or flaky behaviors across all test tiers (T1-T4) by spawning explorers to analyze and workers to fix.
   - Phase 2: Perform white-box coverage hardening (Tier 5). Spawn Challenger(s) to analyze the source code and existing tests, generate white-box adversarial test cases to find potential edge cases/untested paths, and fix any bugs exposed.
   - Phase 3: Run the Forensic Auditor on all deliverables to guarantee a CLEAN audit.
4. Set up a heartbeat cron in your working directory and keep `progress.md` and `SCOPE.md` updated.
5. Send regular progress updates and a final handoff report to your parent (conversation ID: a49a967f-f429-470c-87fa-fbe043d43147).

Report back with your final handoff report once all 87 E2E tests pass, Tier 5 hardening is complete, and the Forensic Auditor has returned a CLEAN verdict.
