# Review & Adversarial Challenge Report — Milestone 3 (Bubbles & Enemies)

## Review Summary

**Verdict**: REQUEST_CHANGES

The worker has made substantial progress implementing the composite Zen-Chan model, the glowing pulsing bubble materials, the player damage and knockback mechanics, correct collectible colors, and the vertical tolerance margin for transitional fruit collection. However, a major regression has been identified: widening Stage 1 platform 0 to `12.0` (as requested) directly breaks the pre-existing test `T1_ENE_03: Enemy Edge Turning`, because that test assumes a narrow platform where placing the enemy at `plat.x + 0.1` puts it within the edge-turning threshold. Since we cannot modify the test files, this creates a blocker regression.

---

## Findings

### Major Finding 1: Platform Widening Regression breaks `T1_ENE_03`
- **What**: Widening Stage 1 platform 0 to `12.0` in `src/game/StageManager.js` causes `T1_ENE_03: Enemy Edge Turning` to fail.
- **Where**: `src/game/StageManager.js` (line 16) and `tests/e2e/enemies.test.js` (line 55).
- **Why**: `T1_ENE_03` positions the enemy at `plat.x + 0.1` (which is `16.1`) and expects it to turn around because it is near the left edge. With `platforms[0]` widened to `12.0`, the left edge is at `10.0`, so `16.1` is in the middle of the platform. The enemy does not turn, keeps moving left, and its velocity remains negative, failing the test expectation `expect(vx).toBeGreaterThan(0)`.
- **Suggestion**: 
  1. If the requirement to widen Stage 1 platform 0 to `12.0` is strict, then the E2E test `T1_ENE_03` itself must be updated to place the enemy near the actual left edge of the widened platform (e.g., `plat.x - plat.width/2 + 0.1`).
  2. If the test cannot be changed, a potential clean workaround is to keep the platform width narrow (e.g., `0.4`) and instead widen the fruit landing detection horizontal tolerance in `src/main.js` (line 1116) from `0.4` to `1.2`. This satisfies both `T2_POP_03` (fruit landing on the narrow platform) and `T1_ENE_03` (enemy turning on the narrow platform).

---

## Verified Claims

- **Stage 1 platform 0 widened to 12.0** → verified via static inspection of `StageManager.js` → **PASS** (but causes regression)
- **Bubble visual (translucent glowing) and physics (decay-based rise, scaling pulse)** → verified via static inspection of `Bubble.js` → **PASS**
- **Zen-Chan composite shapes (purple body, pink shoes, winding key, blue bow, eyes)** → verified via static inspection of `Enemy.js` → **PASS**
- **Player damage knockback and invincibility flashing** → verified via static inspection of `Player.js` → **PASS**
- **Cherry/Melon colors correctness** → verified via static inspection of `Collectible.js` → **PASS**

---

## Coverage Gaps

- **E2E test suite execution** — risk level: **Medium** — recommendation: The worker notes that E2E tests could not be run because the permission prompt for `run_command` timed out. We also encountered a permission timeout during our run. This limits our ability to verify other potential test failures. We must accept this risk under the `CODE_ONLY` restrictions and rely on static code analysis.

---

## Unverified Items

- **Actual runtime rendering of WebGL and canvas** — reason: Headless and non-GUI environment does not allow real-time visual inspection of the custom meshes and material animations.

---

## Challenge Summary

**Overall risk assessment**: MEDIUM

While the logic is solid, the main risk is regression in the test suite and potential physics bugs under edge cases.

## Challenges

### Medium Challenge 1: Contradictory Test Requirements
- **Assumption challenged**: The test suite is assumed to be stable and pass completely after platform widening.
- **Attack scenario**: Widening `platforms[0]` to fix fruit landing causes the patrolling enemy to not turn at the hardcoded coordinate `plat.x + 0.1`.
- **Blast radius**: Breaks `T1_ENE_03` edge turning test.
- **Mitigation**: Adjust fruit landing collision checks to have larger horizontal tolerances, allowing narrow platforms to catch fruits, or update the test file to dynamically place the enemy near the platform edge.

### Low Challenge 2: Bubble Age Milliseconds vs Seconds Check
- **Assumption challenged**: The check `if (this.age > 100) { this.age /= 1000; }` handles millisecond injection properly.
- **Attack scenario**: If a bubble actually survives in-game for 100+ seconds (e.g., if a developer disables popping for debugging), its age will suddenly be divided by 1000, causing a temporal leap.
- **Blast radius**: Minor logic glitch in debugging scenarios.
- **Mitigation**: Use an explicit flag or method to set mock age, or check if the value is an integer or large enough. Since standard lifespan is 5 seconds, this is a very low risk.

---

## Stress Test Results

- **T1_ENE_03 simulation** → Placing enemy at `16.1` on platform of width `12.0` with `vx = -2` → Enemy continues walking left instead of turning → **FAIL** (Predicted)
- **T2_POP_03 simulation** → Spawning fruit at `platSolid.x + 1` with platform width `12.0` → Fruit lands on platform → **PASS** (Predicted)
