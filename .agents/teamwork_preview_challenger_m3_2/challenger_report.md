# Challenger Report — Milestone 3 (Independent Verification)

## Challenge Summary

**Overall risk assessment**: HIGH

While most features (bubble physics, pop chains, fruit fall-through, transition collections, and visual animations) are implemented correctly and robustly, there is a **critical physics/collision bug** in the enemy's solid platform push-out logic. Specifically, the simplified push-out math causes enemies to warp to the top of solid platforms when colliding from the side (walls) or from below (ceilings). This violates core arcade physics and allows enemies to phase through solid barriers.

---

## Challenges

### [Critical] Challenge 1: Enemy Solid Platform Warp-Through (Ceiling & Side Collision)

- **Assumption challenged**: The assumption that any intersection between an enemy and a solid platform where `enemy.y < platTop` should resolve by pushing the enemy to the top of the platform (`enemy.y = platTop`).
- **Attack scenario**: 
  1. An enemy jumps from below a solid platform. As soon as the enemy's head overlaps the bottom of the solid platform, the AABB overlap is detected. Since `enemy.y < platTop` is true, the enemy is immediately warped to the top of the platform instead of being blocked and falling down.
  2. An enemy walks horizontally into a solid platform block (a vertical wall). As soon as horizontal overlap occurs, since the vertical overlap is also true and `enemy.y < platTop` is true, the enemy is warped to the top of the block, bypassing the wall completely.
- **Blast radius**: Breaking of stage layouts and enemy pathing. Enemies cannot be contained by solid walls or solid ceilings; they will phase through them vertically and collect on the top-most surfaces.
- **Mitigation**: Implement a proper AABB separation resolver for enemies (similar to the one in `Physics.resolveCollisions` for the player), which calculates the overlap along both axes and resolves along the axis of minimum penetration, cap vertical velocity appropriately upon hitting a ceiling, and reverse horizontal velocity (bounce) upon hitting a wall.

### [Medium] Challenge 2: Micro-Platform Patrol Turn Cooldown Overshoot

- **Assumption challenged**: The assumption that a fixed `0.5` second turn cooldown is appropriate for all platform widths.
- **Attack scenario**: On a narrow platform of width 1.0 (such as micro-platforms), the distance between the left and right turn thresholds is tiny (~0.3 units). At a base movement speed of 2.0 units/sec, the enemy covers this distance in 0.15 seconds. Since the turn cooldown is set to 0.5 seconds, the enemy is locked from turning again when they reach the opposite edge, causing them to immediately walk off the platform and fall down.
- **Blast radius**: Enemies cannot stay on or patrol narrow platforms; they turn once and immediately fall off.
- **Mitigation**: Scale the turn cooldown dynamically based on movement speed, or use a positional offset check rather than a timer-based cooldown (e.g. only allow turning if moving towards the edge and the center of the enemy has crossed a certain point).

---

## Stress Test Results

### 1. Bubble Wrap-Around Shooting at Viewport Boundaries
- **Scenario**: Player is at the rightmost boundary (`x = 31.9`) facing right and shoots. Bubble is spawned at `32.7`.
- **Expected behavior**: Bubble coordinates wrap around horizontally, positioning it on the left side of the screen without visual glitching or gaps.
- **Actual/Predicted behavior**: In `Bubble.js`, wrapping is processed inside `update(deltaTime)`, which executes prior to the rendering cycle. The position wraps to `0.7` before any mesh is drawn.
- **Status**: **PASS**

### 2. Enemy Patrol Stability on Narrow Platforms (Width 1)
- **Scenario**: Enemy is placed on a micro-platform of width 1.0.
- **Expected behavior**: Enemy turns at the edges without rapid jittering (oscillating directions in consecutive frames).
- **Actual/Predicted behavior**: The `turnCooldown` of 0.5 seconds successfully prevents high-frequency direction flipping. However, as noted in Challenge 2, it causes the enemy to walk off the platform.
- **Status**: **PASS** (re jittering), **FAIL** (re patrol containment)

### 3. Solid Platform Push-Out Math
- **Scenario**: Enemy intersects a solid platform from below (ceiling collision) or from the side (wall collision).
- **Expected behavior**: Enemy is blocked by the ceiling and falls back down, or is blocked by the wall and bounces back.
- **Actual/Predicted behavior**: Due to simplified logic in `src/main.js` (line 903), the enemy is warped to the top of the platform.
- **Status**: **FAIL**

### 4. Pop Chain / Cascade and Coordinates at Wrap Boundaries
- **Scenario**: A bubble is popped near the wrap boundary, and adjacent bubbles are located across the wrap boundary.
- **Expected behavior**: The pop chain triggers the adjacent bubbles correctly, and the spawned fruit has wrapped coordinates.
- **Actual/Predicted behavior**: Toroidal wrap distance calculation (`32 - dx` and `18 - dy`) is correctly applied in the chain search. Spawned fruit coordinates are wrapped horizontally using modulo math.
- **Status**: **PASS**

### 5. Fruit Fall-Through and Collision Collection during Transitions
- **Scenario**: Level is cleared, player is immobilized in `'cleared'` state, and fruit lands on the platform.
- **Expected behavior**: Fruit lands on solid platform (does not fall through), falls through pass-through platform, and is successfully collected by the player.
- **Actual/Predicted behavior**: Pass-through platforms are skipped in the fruit landing check. Collection checks are active during transitions, and the `0.5` vertical tolerance below player's feet ensures collection even if the fruit lands at the player's feet.
- **Status**: **PASS**

---

## Unchallenged Areas

- **Multiplayer RTC synchronization**: The latency handling and state updates in real multi-peer settings were not challenged due to the CODE_ONLY environment and single-client testing constraints.
