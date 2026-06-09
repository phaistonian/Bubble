# Milestone 3 - Bubbles & Enemies Investigation Report

This analysis identifies discrepancies between the current code implementation and the requirements defined in `PROJECT.md` and `SCOPE.md`, analyzes the E2E test coverage/failures, and outlines a concrete recommended implementation strategy.

---

## 1. Findings & Gaps Analysis

### 1.1 Bubbles
* **Visual Material**:
  * **Current state**: In `src/game/Bubble.js`, the bubble uses a `THREE.SphereGeometry` and a standard `THREE.MeshStandardMaterial` with `transparent: true`, `opacity: 0.7`, and emissive settings (`emissive: 0x84cc16`, `emissiveIntensity: 0.5`).
  * **Gap**: The material lacks the "subtle animations" (like scale pulsing or vertex distortion) and custom "reflectivity" mentioned in `PROJECT.md`. It has a static, rigid scale and texture.
* **Trajectory & Transitions**:
  * **Current state**: Trajectory starts with a horizontal movement phase for `0.5` seconds, followed by a vertical rise phase at a speed of `2.5`.
  * **Gap**: The transition is an abrupt, instantaneous switch from horizontal velocity (`vx = 12` or `-12`) to vertical velocity (`vx = 0, vy = 2.5`). A smoother decay curve (e.g., exponential velocity decay for horizontal and ease-in for vertical) is needed to match authentic arcade physics.
* **Lifetime Expiry**:
  * **Current state**: Bubbles age and are removed from the active array after `5.0` seconds, which is correct and matches `T1_BUB_04`.

### 1.2 Enemy AI (Zen-Chan)
* **Visual Geometry**:
  * **Current state**: Modeled as basic box primitives (Purple torso box, pink shoe boxes, blue bow boxes, gray wind-up key boxes, and black/white eye boxes).
  * **Gap**: The winding key does not rotate. The torso does not change color to red when enraged. Primitives are completely boxy (could use spheres, cylinders, and capsules to look more polished and organic, matching `PROJECT.md` visual constraints).
* **Movement Physics**:
  * **Gap 1: Lack of Gravity**: Enemies do not have vertical velocity updates or gravity applied in the main game loop (`updateEnemies`). They float in mid-air if they walk off platforms or are released from bubbles.
  * **Gap 2: Narrow Platform Jitter**: The edge-turning logic checks if the distance from the platform edge is `< 0.35`. For narrow platforms (width `< 0.7`), both the left and right edge turning conditions are met simultaneously. Since it does not check if the enemy is actually moving *towards* the edge, the velocity direction flips (`positive` -> `negative` -> `positive` -> `negative`) every single frame, causing endless jitter.
  * **Gap 3: Missing Inner Wall Bounces**: Enemies only bounce off the outer screen boundaries (`x <= 1` or `x >= 31`). They walk straight through the vertical walls of solid platforms within the stage layout.
* **Player Collision**:
  * **Gap**: The collision triggers damage and invincibility, but **knockback** is completely missing.

### 1.3 Bubble-Enemy Interactions
* **Enrage Trapping Bug**:
  * **Current state**: `trapEnemy` immediately sets `enemy.isAngry = true` upon trapping.
  * **Gap**: Normal enemies should remain calm inside the bubble and only become angry if they escape due to age-expiry (recovery). Trapping them should not automatically trigger enrage mode.
* **Score Multiplier & Fruit Spawning Bug**:
  * **Current state**: `popBubble` computes `scoreMultiplier = count` (where `count` is the number of bubbles popped in a cascade) and spawns fruits. Fruit collection applies `score += f.value * scoreMultiplier`.
  * **Gap**: Since `scoreMultiplier` is a global variable, it persists until the next pop. If the player pops a single bubble *after* a cascade pop but *before* collecting the fruits, the multiplier resets to 1, and the cascade fruits yield only standard scores. Conversely, collecting a single-pop fruit while a cascade multiplier is still active incorrectly multiplies its score. The multiplier should be baked into the individual fruit objects or resolved immediately.
  * **Gap**: Only red apples (value 100) and cherries (value 1000) are spawned. Melon (value 2000) is mentioned in `PROJECT.md` but is not implemented.

### 1.4 E2E Test Analysis
* **Flaky & Blocked Tests**:
  * `T2_ENE_02: Patrol on Micro-Platform` asserts that `jitterCount` is less than 5. However, since the codebase never increments or defines `jitterCount`, this test passes with a false-positive, shielding the actual horizontal jittering bugs.
  * `T2_BUB_03: Bubble Corner Grazing` expects the bubble to float past the platform corner in `800ms`. With `500ms` horizontal drift, it only rises for `300ms` at `2.5` units/s (total rise: `0.75` units). Since it starts `1.0` units below the corner, its final `y` is `plat.y - 0.25` (below the platform), which causes this test to fail.
  * WebRTC test runner execution requires interactive approval, which can time out in automated headless environments unless properly configured or bypassed for local unit validation.

---

## 2. Concrete Recommended Implementation Strategy

### 2.1 Refining Bubbles
1. **Material Polish**:
   * Add a scaling update in the loop to make the bubble pulsate slightly:
     `this.mesh.scale.setScalar(1.0 + Math.sin(this.age * 6) * 0.05);`
   * Adjust material parameters to increase reflectivity (e.g., set `roughness = 0.05` and `metalness = 0.8` on standard material).
2. **Smooth Trajectory Transition**:
   * Instead of an abrupt velocity step, apply a lerp or decay function:
     ```javascript
     if (b.horizontalTime > 0) {
         b.horizontalTime -= deltaTime;
         // Decelerate horizontal speed smoothly
         b.vx *= Math.max(0, b.horizontalTime / 0.5);
         b.x += b.vx * deltaTime;
         // Accelerate vertical speed smoothly
         b.vy = 2.5 * (1.0 - b.horizontalTime / 0.5);
         b.y += b.vy * deltaTime;
     } else {
         b.y += 2.5 * deltaTime;
     }
     ```

### 2.2 Re-architecting Enemy AI (Zen-Chan)
1. **Physics Engine Expansion for Enemies**:
   * Apply gravity to active patrolling (non-trapped) enemies in `main.js`:
     `enemy.vy += gravity * deltaTime;`
     `enemy.y += enemy.vy * deltaTime;`
   * Resolve platform collisions using AABB checks, grounding the enemy on top of platforms.
   * When an enemy is freed from a bubble (recovery), gravity will naturally pull them down to the nearest platform.
2. **Robust Edge-Turning**:
   * Only reverse direction if the enemy is moving *towards* the edge.
     ```javascript
     if (enemy.vx < 0 && enemy.x - platLeft < 0.35) {
         enemy.vx = baseSpeed;
         enemy.jitterCount = (enemy.jitterCount || 0) + 1;
     } else if (enemy.vx > 0 && platRight - enemy.x < 0.35) {
         enemy.vx = -baseSpeed;
         enemy.jitterCount = (enemy.jitterCount || 0) + 1;
     }
     ```
   * Increment `enemy.jitterCount` on reversals so E2E test assertions detect actual jitter.
3. **Solid Platform Wall Bounces**:
   * Integrate horizontal collision checks between enemies and solid platform boundaries. If an enemy collides horizontally with a solid platform boundary, reverse `enemy.vx` (similar to the outer bounds bounce).
4. **Player Knockback**:
   * Apply a knockback force to the player in `Player.takeDamage(enemy)`:
     ```javascript
     takeDamage(enemy) {
         if (this.isInvincible) return;
         this.lives--;
         this.isInvincible = true;
         this.invincibilityTimer = 2.0;
         
         // Apply knockback
         const dir = (this.x > enemy.x) ? 1 : -1;
         this.vx = dir * 10;
         this.vy = 6;
     }
     ```
5. **Visual Enhancements**:
   * Group key meshes inside `Enemy.js` and rotate them in the update loop:
     `this.keyMeshGroup.rotation.x += deltaTime * 5;`
   * Update torso material color when `enemy.isAngry` is true:
     `this.torsoMat.color.setHex(this.isAngry ? 0xef4444 : 0x8b5cf6);`

### 2.3 Enhancing Bubble-Enemy Interactions
1. **Enrage Separation**:
   * Remove `enemy.isAngry = true` from `trapEnemy`.
   * Only set `enemy.isAngry = true` during age-expiry recovery.
2. **Score Multiplier & Fruit Spawning Fix**:
   * Remove the global `scoreMultiplier`.
   * Instead, calculate the score multiplier during the pop cascade and bake the final score value directly into each spawned fruit instance:
     `gameAPI.spawnFruitAt(bubble.x, bubble.y, val * scoreMultiplier);`
   * When the player collects the fruit, simply add its stored value to the score:
     `score += f.value;`
   * Map fruit values to visual meshes (Cherry, Apple, and Melon) using primitive groups.

### 2.4 Fixing E2E Bubble Corner Grazing
* Increase the vertical rise speed of the bubble or decrease the horizontal phase duration slightly so that within `800ms`, the vertical rise distance exceeds `1.0` unit, satisfying the test assertion.
