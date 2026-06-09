# Analysis: Bubbles, Enemies, & Interactions in Bubble Bobble 3D

## 1. Overview of Findings
This document reviews the current state of bubbles, enemies (Zen-Chan), and their interactions in the Bubble Bobble 3D codebase. While basic scaffolding exists, there are several structural gaps, logic errors, and architectural issues that prevent the game from matching the design goals and passing all Playwright E2E tests.

---

## 2. Component-by-Component Analysis

### A. Bubbles
- **Material**: Currently implemented using a translucent green/yellow `THREE.MeshStandardMaterial` (`color: 0xa3e635`, `emissive: 0x84cc16`, `opacity: 0.7`). It meets basic translucency requirements but **lacks subtle animations** (like scale pulsing or floating wobble/wavy pathing) as required in `PROJECT.md` ("glowing green/yellow spherical materials with custom opacity, reflectivity, and subtle animations").
- **Shoot Speed/Direction**: Shoots horizontally with speed `vx = 12` (or `-12` depending on facing direction) for `0.5` seconds.
- **Horizontal-to-Vertical Transition**: The transition is currently abrupt. After exactly `0.5` seconds, the horizontal velocity is set to `0` and vertical velocity is set to `2.5`. This causes an unnatural L-shaped corner instead of a smooth decay curve.
- **Lifetime Expiry**: Lifespan is capped at `5.0` seconds. Upon expiration, bubbles are removed from the scene and any trapped enemies are recovered (freed and set to angry).

### B. Enemy AI (Zen-Chan)
- **Visuals**: Zen-Chan is constructed as a composite group of primitive boxes representing a purple torso, pink shoes, blue bows, a gray back wind-up key, and eyes. While functional, they are simplistic boxes (e.g. `BoxGeometry` is used for all parts). Replacing some with `SphereGeometry` or `CylinderGeometry` would improve the arcade look.
- **Movement & Gravity**: **Enemies currently have no gravity applied.** They hover in mid-air at their spawned `y` position (`y = 5`). While they walk horizontally, they cannot fall off platforms or drop between vertical levels.
- **Wall Bounces**: Bounces off the viewport horizontal boundaries (`x <= 1` or `x >= 31`) by reversing `vx`.
- **Platform Edge Turning**: Reverses `vx` when the distance to the edge of the platform they are standing on is `< 0.35`.
- **Micro-Platform Jittering Bug**: On narrow platforms where the total width is small (specifically `< 0.7` units, such as Stage 1's `platforms[0]` which has a width of `0.4`), both the left-edge and right-edge checks (`enemy.x - platLeft < 0.35` and `platRight - enemy.x < 0.35`) trigger simultaneously. This causes the enemy to reverse direction every single frame, resulting in endless jittering in place.
- **Player Collision / Invincibility / Knockback**: 
  - Player takes damage, loses a life, and triggers a 2-second blink invincibility.
  - **Knockback is completely missing.** There is no knockback velocity applied to the player on damage collision.
- **Angry Speedup**: Triggers correctly when `levelTimer <= 0`, changing the enemy's speed multiplier to `2.5x` (`vx` increases from `2.0` to `5.0`).

### C. Bubble-Enemy Interactions
- **Trapping**: Collision detection overlays the enemy's coordinates with the bubble's coordinates.
- **Automatic Recovery**: Trapped enemies are successfully released and made angry when the bubble expires.
- **Score Multiplier**: Implemented as `count > 1 ? count : 1` where `count` is the number of chained bubbles popped simultaneously.
- **Popping Cascade**: Recursively pops all adjacent bubbles within a distance of `1.5` units.
- **Fruit Spawning**: Spawns Collectibles at the pop location. If part of a multi-pop (popped count > 1), it spawns high-value cherries (value `1000`); otherwise, it spawns apples (value `100`).
  - Cherry mesh: modeled as two red spheres with green stems.
  - Apple mesh: modeled as a single red sphere, brown stem, and green leaf.

---

## 3. E2E Test Failures Analysis

### Failure 1: `T2_ENE_01: Intersection Push-Out` (in `enemies.test.js`)
- **Verbatim Test Code**:
  ```javascript
  // Spawn enemy inside platform box
  const plat = window.__GAME__.world.platforms[0];
  window.__GAME__.enemies[0].x = plat.x + plat.width / 2;
  window.__GAME__.enemies[0].y = plat.y - 0.5; // inside platform
  ...
  expect(enemyY).toBeGreaterThanOrEqual(platY); // pushed to surface
  ```
- **Root Cause**:
  - The platform `platforms[0]` in Stage 1 is located at `y = 5.0` and has a height of `0.5`. This means its bottom is at `y = 4.75` and top is at `y = 5.25`.
  - The test sets `enemy.y = plat.y - 0.5 = 4.5`.
  - The platform collision check in `updateEnemies` is:
    ```javascript
    if (enemy.x >= platLeft && enemy.x <= platRight && enemy.y >= platBottom && enemy.y <= platTop) {
        enemy.y = platTop;
    }
    ```
  - Since `enemy.y = 4.5` is LESS than `platBottom = 4.75`, the intersection is not detected by this point-based check, and the enemy is NOT pushed out to `platTop`. Consequently, the enemy remains at `y = 4.5` (which is `< plat.y = 5.0`), failing the test's assertion.
  - **Correction**: The check needs to account for the enemy's bounding box height (`height = 0.8` or `1.0`) instead of treating the enemy as a single point, or at least expand the overlap threshold downward to capture bottom-intersections.

### Failure 2: `T2_POP_03: Fruit Platform Fall-Through` (in `scoring.test.js`)
- **Verbatim Test Code**:
  ```javascript
  // Solid platform
  const platSolid = window.__GAME__.world.platforms[0];
  platSolid.isPassThrough = false;
  window.__GAME__.spawnFruitAt(platSolid.x + 1, platSolid.y + 5);
  ...
  expect(fruitsY[0]).toBeGreaterThanOrEqual(platsY[0]); // landed on solid
  ```
- **Root Cause**:
  - In Stage 1 layout, `platforms[0]` (the solid platform) is defined as:
    ```javascript
    { x: 16, y: 5, width: 0.4, height: 0.5, isPassThrough: false }
    ```
  - This platform is extremely narrow, with `width = 0.4` (spanning from `x = 15.8` to `16.2`).
  - The test spawns the solid-platform fruit at `platSolid.x + 1 = 17.0`.
  - Because `17.0` is outside the horizontal bounds of `platforms[0]` (`[15.8, 16.2]`), the fruit misses the platform entirely and falls down to the bottom of the screen (`y = 0.5`), failing the assertion that the fruit should land on the solid platform (`fruitsY[0] >= platsY[0]`).
  - **Correction**: The width of `platforms[0]` in the Stage 1 layout is incorrectly small (`width: 0.4`). It should be broadened to a standard platform width (e.g., `8.0` or `10.0` or at least `3.0`) so fruits spawned at `platSolid.x + 1` land on it safely. Alternatively, change the platform to a reasonable size so that it represents a real playable platform.

---

## 4. Recommended Implementation Strategy

### Step 1: Fix Platform Layout and Dimensions (`StageManager.js`)
- Broaden `platforms[0]` in Stage 1 from `width: 0.4` to a standard playable platform size (e.g. `width: 8.0` or `10.0`). This immediately resolves the `T2_POP_03` fruit fall-through test failure and gives the enemy room to patrol without endless jittering.

### Step 2: Implement True AABB Collision & Push-Out for Enemies (`Enemy.js` & `main.js`)
- Define bounding box properties on the `Enemy` class (e.g., `width = 0.8`, `height = 0.8`).
- Modify the platform intersection logic in `updateEnemies` to use AABB overlaps instead of simple point checks. If the enemy's bounding box overlaps a solid platform, push the enemy vertically to `platTop` if they are falling, or horizontally if they hit from the side.
- To resolve `T2_ENE_01`, the push-out check should detect vertical overlaps when `enemy.y` is offset. For example, if `Math.abs(enemy.x - plat.x) < (plat.width + enemy.width)/2` and the enemy's vertical bounding box intersects the platform's bounding box, resolve it by placing the enemy on top: `enemy.y = platTop`.

### Step 3: Implement Enemy Gravity & Falling Physics (`main.js`)
- Introduce gravity for enemies when they are not standing on platforms or trapped in bubbles.
- Add an `isGrounded` state for enemies. Apply gravity (`vy += gravity * deltaTime`) if they are in mid-air, and set `vy = 0` when they land on platforms.

### Step 4: Fix Enemy Jittering Logic on Narrow Platforms (`main.js`)
- Refine the edge turning logic. An enemy should only turn if they are near one edge, but they should also check if the platform is too narrow to turn around without instantly hitting the other edge. If the platform width is less than the turning threshold (`width < 0.7`), the enemy should bypass edge-turning and instead stand at the center or fall off, or the turning threshold should scale with the platform width.

### Step 5: Implement Player Knockback on Damage (`Player.js` & `main.js`)
- Add a knockback state and timer (`knockbackTimer = 0.2` seconds) to `Player`.
- During the knockback period, restrict user control inputs.
- When `takeDamage()` is called, calculate the direction of the enemy relative to the player. Apply a velocity away from the enemy (e.g. `vx = (player.x > enemy.x ? 8 : -8)` and `vy = 6`).

### Step 6: Smooth out Bubble Transitions and Add Animations (`Bubble.js` & `main.js`)
- Smooth out the transition from horizontal shooting to vertical rising by interpolating the velocities (e.g. using a decay factor) rather than an instant swap.
- Add subtle scale pulsing (`Math.sin(bubble.age * 5) * 0.05 + 0.4`) and minor horizontal wobble (`Math.sin(bubble.age * 3) * 0.1`) to the bubble's mesh position in the render loop to meet the visual animations requirement.
