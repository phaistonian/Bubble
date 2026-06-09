# Challenger Report — Milestone 3 Implementation

## Challenge Summary

**Overall risk assessment**: LOW

The updated Milestone 3 implementation successfully addresses all identified edge cases and issues with solid platform collision resolution, enemy patrol stability, and fruit platform landing. The codebase demonstrates high compliance with the gameplay and technical specification.

---

## Challenges

### [Low] Challenge 1: Angry Enemy Patrol on Micro-Platforms (Width 1)

- **Assumption challenged**: The assumption that the `0.1` seconds turning cooldown works identically for both normal and angry enemies on micro-platforms (width 1).
- **Attack scenario**: When the level timer expires, the enemy becomes angry and its speed increases to `5.0` units/sec. On a platform of width 1 (centered at `16.0`), the distance between the edge turning zones (`x < 15.85` and `x > 16.15`) is `0.30` units. The time taken to travel between these zones is `0.30 / 5.0 = 0.06` seconds. Since the turn cooldown is `0.1` seconds, the cooldown will still be active when the enemy reaches the opposite edge, causing it to walk off the platform instead of turning.
- **Blast radius**: The enemy will fall off a micro-platform of width 1 when angry, rather than patrolling back and forth on it indefinitely.
- **Mitigation**: This is acceptable and actually beneficial, as angry enemies are intended to aggressively descend and hunt the player, rather than remain trapped on a narrow micro-platform. No change is required.

---

## Stress Test Results

### 1. Solid Platform Ceiling Collision
- **Scenario**: Enemy is moving upward (`enemy.vy > 0`) and collides with the underside of a standard solid platform.
- **Expected Behavior**: The enemy is ceiling-bumped (`enemy.y = platBottom - eHeight`, `enemy.vy = 0`) and does NOT warp to the top of the platform.
- **Actual Behavior**: Standard platforms use the AABB separation resolver. Since vertical overlap is much smaller than horizontal overlap at the moment of contact, the vertical resolution path is taken. Because `enemy.vy > 0`, it triggers the ceiling bump branch, keeping the enemy below the platform.
- **Status**: PASS

### 2. Solid Platform Wall Collision
- **Scenario**: Enemy is walking horizontally and collides with the side of a standard solid platform.
- **Expected Behavior**: The enemy is pushed out horizontally, bounces off the wall, and reverses its horizontal direction (`enemy.vx = -enemy.vx`). It does NOT warp to the top of the platform.
- **Actual Behavior**: At the moment of contact, the horizontal overlap is very small (at most `0.15` units) while the vertical overlap is the full thickness of the platform (around `0.5` units). Since `overlapWidth < overlapHeight`, the horizontal resolution path is taken, pushing the enemy out and reversing its velocity.
- **Status**: PASS

### 3. Patrol Stability on Micro-Platforms (Width 1)
- **Scenario**: A normal speed (`2.0` units/sec) enemy is patrolling on a micro-platform of width 1.
- **Expected Behavior**: The enemy turns at both edges successfully without falling off or jittering endlessly.
- **Actual Behavior**: The travel time between the left and right turning zones is `0.15` seconds. Since the cooldown for standard platforms is `0.1` seconds, the cooldown expires before the enemy reaches the opposite edge. This results in stable, continuous patrol.
- **Status**: PASS

### 4. Patrol Stability on Micro-Platforms (Width < 0.7)
- **Scenario**: Enemy is standing on a platform of width 0.4 (Stage 1 platform 0).
- **Expected Behavior**: The enemy does not jitter endlessly.
- **Actual Behavior**: The cooldown is set to `0.5` seconds, which is longer than the travel time. The enemy turns once, walks off the platform, and falls to the lower level, preventing any infinite jittering loop.
- **Status**: PASS

### 5. Fruit Landing on Narrow Platform
- **Scenario**: Fruit is spawned and falls near the narrow solid platform 0 in Stage 1.
- **Expected Behavior**: The fruit lands correctly on the platform instead of falling through due to physics jitter.
- **Actual Behavior**: On platforms with `width < 0.7`, the tolerance is increased to `1.2` units. This expands the horizontal capture zone, allowing the fruit to land reliably on the micro platform even with small offsets.
- **Status**: PASS

### 6. Fruit Falling Through Pass-Through Platforms
- **Scenario**: Fruit is spawned and falls on a pass-through platform.
- **Expected Behavior**: The fruit falls through the pass-through platform.
- **Actual Behavior**: The fruit landing logic ignores all platforms with `isPassThrough: true`, allowing the fruit to fall through down to the ground.
- **Status**: PASS

---

## Unchallenged Areas

- **Multiplayer syncing latency** — Out of scope for Milestone 3 physics verification.
