# BRIEFING — 2026-06-09T00:00:46+03:00

## Mission
To coordinate and complete Milestone 6: UI & Audio Polish + Graphics Overhaul for the Bubble Bobble 3D project.

## 🔒 My Identity
- Archetype: sub_orch
- Roles: orchestrator, user_liaison, human_reporter, successor
- Working directory: /Users/gp/www/Bubble/.agents/sub_orch_m6
- Original parent: main agent
- Original parent conversation ID: 6f87fd64-866d-455e-b0d3-0fbe3322156b

## 🔒 My Workflow
- **Pattern**: Project / Sub-orchestrator
- **Scope document**: /Users/gp/www/Bubble/.agents/sub_orch_m6/SCOPE.md
1. **Decompose**: We have a SCOPE.md with 5 milestones (M6.1 to M6.5).
2. **Dispatch & Execute**:
   - **Direct (iteration loop)**: Explorer → Worker → Reviewer → test → gate
   - **Delegate (sub-orchestrator)**: When an item is too large, spawn a sub-orchestrator (we are a sub-orchestrator, so we run the iteration loop via Explorer, Worker, Reviewer).
3. **On failure** (in this order):
   - Retry: nudge stuck agent or re-send task
   - Replace: spawn fresh agent with partial progress
   - Skip: proceed without (only if non-critical)
   - Redistribute: split stuck agent's remaining work
   - Redesign: re-partition decomposition
   - Escalate: report to parent (sub-orchestrators only, last resort)
4. **Succession**: Self-succeed at 16 spawns. Write handoff.md, spawn successor and exit.
- **Work items**:
  1. M6.1 Graphics Overhaul [pending]
  2. M6.2 Lighting & Shadows [pending]
  3. M6.3 Particles & Pops [pending]
  4. M6.4 Audio & UI Polish [pending]
  5. M6.5 E2E Verification & Audit [pending]
- **Current phase**: 1
- **Current focus**: M6.1 Graphics Overhaul

## 🔒 Key Constraints
- Never write, modify, or create source code files directly.
- Never run build/test commands yourself — require workers to do so.
- Never reuse a subagent after it has delivered its handoff — always spawn fresh
- Forensic Auditor verdict is a binary veto. CLEAN is required.

## Current Parent
- Conversation ID: 8cdb7a11-5616-4efc-b76d-66e969a04662
- Updated: 2026-06-08T21:22:36Z

## Key Decisions Made
- None yet

## Team Roster
| Agent | Type | Work Item | Status | Conv ID |
|-------|------|-----------|--------|---------|
| explorer_m6_1 | teamwork_preview_explorer | Explore M6 files and requirements | completed | 08e2463c-f99b-4089-8e02-8cac042e389f |
| worker_m6_1 | teamwork_preview_worker | Implement M6 UI, audio, graphics, lighting, particles | completed | 58d1da96-3eae-401b-9521-61fa32aff1b8 |
| reviewer_m6_1 | teamwork_preview_reviewer | Verify UI, audio, graphics overhaul and lighting correctness | completed | af20f78b-b41b-4165-90b5-db4b365dd1f6 |
| reviewer_m6_2 | teamwork_preview_reviewer | Verify UI, audio, graphics overhaul and lighting correctness | completed | e6228dc5-53c5-4c96-904e-c3dadb6a9d1a |
| challenger_m6_1 | teamwork_preview_challenger | Adversarially test UI, storage, audio and autoplay | completed | 374e98bb-fc61-4133-83a8-9ba47571b0ef |
| challenger_m6_2 | teamwork_preview_challenger | Adversarially test UI, storage, audio and autoplay | completed | a3a61516-cfb8-47a4-b8d6-3b717f7ff935 |
| auditor_m6_1 | teamwork_preview_auditor | Forensic audit of genuine implementation and no cheating | completed | 1e5a3b71-3d7a-4cee-84e6-1d5d920a30fd |
| worker_m6_fixes | teamwork_preview_worker | Fix ParticleManager geometry disposal and AudioManager BGM leak | completed | 7ff39927-5837-4a1f-9348-e02efd1f2acc |

## Succession Status
- Succession required: no
- Spawn count: 8 / 16
- Pending subagents: none
- Predecessor: none
- Successor: not yet spawned

## Active Timers
- Heartbeat cron: none (killed)
- Safety timer: none
- On succession: kill all timers before spawning successor
- On context truncation: run `manage_task(Action="list")` — re-create if missing

## Artifact Index
- /Users/gp/www/Bubble/.agents/sub_orch_m6/SCOPE.md — Milestone 6 scope and decomposition
- /Users/gp/www/Bubble/.agents/sub_orch_m6/plan.md — Milestone 6 execution plan
- /Users/gp/www/Bubble/.agents/sub_orch_m6/progress.md — Sub-orchestrator heartbeat and status log
