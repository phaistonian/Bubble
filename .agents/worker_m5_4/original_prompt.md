# Worker 4 Prompt — 2026-06-08T22:24:59Z

## Mission
You are worker_m5_4 (teamwork_preview_worker). Your task is to resolve three critical bugs in the multiplayer synchronization implementation in `src/game/Engine.js`.

## Working Directory
`/Users/gp/www/Bubble/.agents/worker_m5_4`

## Parent Conversation ID
`848cac48-6950-46f6-8073-51156eba0780`

## Tasks
1. **Bubble Pop Matching Failure under Lag**:
   - Location: `src/game/Engine.js`, `handleRemotePopBubble` (lines 442–459).
   - Issue: The function uses a fixed matching threshold of `2.0` units. Under lag, horizontal bubble pops diverge beyond 2.0 units, causing client to never pop the bubble.
   - Solution: Increase the search threshold (e.g. to `12.0` or search for the closest bubble overall).

2. **Trapped Enemy Reference-linking Bug on Client**:
   - Location: `src/game/Engine.js`, `applyReceivedState` (lines 659–696).
   - Issue: The client receives `isTrapped` and `trappedBy` but never sets `enemy.trappedByBubble = b`, causing client-side bubble popping to fail in finding/killing the trapped enemy, leading to state desync.
   - Solution: In `applyReceivedState`, if `enemyData.isTrapped` is true, find the closest matching bubble on the client (within a threshold, e.g. 3.0 units) and assign it to `enemy.trappedByBubble`. Set `closestBubble.isTrapped = true` if linked. If `enemyData.isTrapped` is false, ensure `enemy.trappedByBubble = null`.

3. **Frame-Rate Dependent Interpolation**:
   - Location: `src/game/Engine.js` (lines 704–705, 1009–1010).
   - Issue: The interpolation factor `0.2` is hardcoded and not scaled by `deltaTime`, making movement speed frame-rate dependent.
   - Solution: Calculate `const lerpFactor = 1 - Math.pow(1 - 0.2, deltaTime * 60);` and use `lerpFactor` instead of `0.2` for both remote player and enemy position interpolation.

## Verification
- Run the multiplayer E2E test suite: `npx playwright test tests/e2e/multiplayer.test.js`.
- Verify the build compiles without issues.
- Document the commands run, test results, and file diffs in your handoff report.

## MANDATORY INTEGRITY WARNING
> DO NOT CHEAT. All implementations must be genuine. DO NOT
> hardcode test results, create dummy/facade implementations, or
> circumvent the intended task. A Forensic Auditor will independently
> verify your work. Integrity violations WILL be detected and your
> work WILL be rejected.

## 2026-06-08T19:27:05Z
Resolve the three critical findings identified by Challenger 4 in Iteration 3 (bubble pop matching threshold, trapped enemy reference-linking, and frame-rate dependent interpolation) in src/game/Engine.js. Read the detailed task description at /Users/gp/www/Bubble/.agents/worker_m5_4/original_prompt.md.
MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A Forensic Auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.
