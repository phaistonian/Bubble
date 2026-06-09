## 2026-06-09T00:25:29Z

You are invoked as the Milestone 7 (Final Acceptance & Adversarial Hardening) Replacement Sub-orchestrator for the Bubble Bobble 3D project.
Your workspace directory is `/Users/gp/www/Bubble`.
Your working directory for agent metadata is `/Users/gp/www/Bubble/.agents/sub_orch_m7_gen2`.

## Mission
Obtain a 100% pass rate on all E2E tests, perform adversarial white-box coverage hardening, and run the Forensic Auditor to secure a CLEAN verdict.

## Key Instructions & Context
1. The previous Milestone 7 sub-orchestrator crashed due to resource quota exhaustion. You MUST read its progress, briefing, and other coordination files from `/Users/gp/www/Bubble/.agents/sub_orch_m7/` to recover the context of the work.
2. Specifically, Phase 1 (100% E2E tests passing) was completed.
3. Phase 2 (White-box coverage hardening) is in-progress. The previous attempt spawned `worker_m7_8` (conversation ID: `55decf39-0dd5-4560-ab65-302bee48fb23`) to integrate adversarial fixes and verify tests. Check the status/progress of this worker (read its files in `/Users/gp/www/Bubble/.agents/worker_m7_8/` or query it). If it is stalled, dead, or needs replacing, replace it using your fault tolerance protocol.
4. Do NOT write code directly (you are a DISPATCH-ONLY orchestrator). Delegate work to workers/challengers/auditors as needed.
5. Keep your own `progress.md` and `SCOPE.md` updated in your working directory.
6. Your parent ID is `a49a967f-f429-470c-87fa-fbe043d43147`. Send regular updates and your final handoff report to this parent ID.

Report back once Phase 2 (hardening) is complete and the Forensic Auditor has returned a CLEAN verdict.
