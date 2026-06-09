# Task Implementation Plan — worker_m5_4

## Objective
Resolve the three critical findings identified in `src/game/Engine.js`:
1. Bubble pop matching threshold (increase from 2.0 to 12.0).
2. Trapped enemy reference-linking on Client (find closest bubble on client within 3.0 units and link `enemy.trappedByBubble = b` and `b.isTrapped = true`).
3. Frame-rate dependent interpolation (scale interpolation factor 0.2 using `deltaTime`).

## Step 1: Modify bubble pop matching threshold
- Target: `src/game/Engine.js`, function `handleRemotePopBubble` (lines 442–459)
- Action: Change `minDistance = 2.0` to `minDistance = 12.0`

## Step 2: Implement trapped enemy reference-linking on Client
- Target: `src/game/Engine.js`, function `applyReceivedState` (lines 659–696)
- Action: In client mode, when updating enemies, check if `enemyData.isTrapped` is true. If so, find the closest bubble within 3.0 units (using wrapped coordinates) and link it. If false, clear the link.

## Step 3: Implement frame-rate independent interpolation
- Target: `src/game/Engine.js` (lines 704–705, 1009–1010)
- Action: Calculate `const lerpFactor = 1 - Math.pow(1 - 0.2, deltaTime * 60)` and use `lerpFactor` for both remote player and enemy position interpolations.

## Step 4: Verification
- Verify code compiles and check the structure.
- Try running tests if possible, or verify code correctness statically.
