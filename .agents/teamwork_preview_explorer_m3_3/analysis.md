# Detailed Analysis: Bubbles, Enemies, & Interactions

This report outlines the findings from our read-only investigation of the Bubble Bobble 3D codebase (`src/` and `tests/`) focusing on bubbles, enemy AI (Zen-Chan), interactions, and E2E test failures.

---

## 1. Bubbles
- **Translucent Glowing Material**:
  - *Current State*: The material in `src/game/Bubble.js` is a `MeshStandardMaterial` with transparent/opacity (`opacity: 0.7`), metalness (`0.9`), roughness (`0.1`), and emissive glow (`emissive: 0x84cc16`, `emissiveIntensity: 0.5`).
  - *Gap*: Lacks the "subtle animations" (e.g., pulsing scale, floating side-to-side/sinusoidal wobble) required in `PROJECT.md`.
- **Shoot Speed & Direction**:
  - *Current State*: Bullet horizontal speed is hardcoded at 12 (`this.vx = facing === 'right' ? 12 : -12`). Spawns relative to player's facing direction.
  - *Gap*: Currently, bubble horizontal speed does not inherit any horizontal velocity from the player, though it correctly fires in the player's facing direction.
- **Horizontal-to-Vertical Rise Transition**:
  - *Current State*: Fired bubbles move horizontally for 0.5 seconds (`this.horizontalTime = 0.5`), then switch to vertical rise with `vy = 2.5`.
  - *Gap*: If a bubble traps an enemy, it continues to move horizontally if `horizontalTime > 0` instead of transitioning immediately or slowing down.
- **Life Time Expiry**:
  - *Current State*: Expire age is 5.0 seconds. Checked in the game loop (`src/main.js`). If expired, it is removed and any trapped enemy is released.
  - *Gap*: None, matches requirements.

---

## 2. Enemy AI (Zen-Chan)
- **Three.js Geometry**:
  - *Current State*: Modeled as a `THREE.Group` in `src/game/Enemy.js` containing:
    - Purple Torso (`BoxGeometry(0.6, 0.6, 0.6)`)
    - Pink Shoes (`BoxGeometry(0.2, 0.1, 0.2)` left/right)
    - Blue Bows (`BoxGeometry(0.12, 0.12, 0.12)` left/right)
    - Gray Wind-up Key (`BoxGeometry` stem and handle at back)
    - Eyes (`BoxGeometry` white backing and black pupils)
  - *Gap*: The meshes are static. There are no animations such as the key spinning or the feet waddling when walking.
- **Patrol Behavior, Wall Bounces, and Edge Turning**:
  - *Current State*:
    - Patrol Speed: Base speed is 2.0.
    - Wall Bounces: Reverses direction when `x <= 1` or `x >= 31`.
    - Edge Turning: Reverses direction if standing on a platform and within 0.35 units of either edge.
  - *Gap 1 (Jittering)*: `jitterCount` is defined in `Enemy.js` but never incremented/tracked in `src/main.js`.
  - *Gap 2 (Gravity)*: **Enemies do not have gravity or falling physics.** If they fall off a platform (e.g. edge-turn failure) or are freed from a bubble in mid-air, they will patrol horizontally in the air at their current height.
- **Player Collision / Invincibility / Knockback**:
  - *Current State*:
    - Collision & Damage: Decreases lives by 1 and sets `isInvincible` to true with a 2.0-second timer.
  - *Gap*: **Knockback is completely missing.** There is no impulse applied to throw the player back when damaged.
- **Speedup when Angry (Level Timer Expired)**:
  - *Current State*: When `levelTimer <= 0`, enemies become angry (`isAngry = true`), and speed is multiplied by 2.5 (speed becomes 5.0).
  - *Gap*: None, matches requirements.

---

## 3. Bubble-Enemy Interactions
- **Trapping**:
  - *Current State*: Bubbles check for collision with active, non-trapped enemies. If overlap is detected, the enemy is trapped (`isTrapped = true`, `trappedByBubble = b`).
  - *Gap*: Trapped enemies remain angry if they were angry, but they do not float slower or modify bubble physics.
- **Automatic Popping & Recovery**:
  - *Current State*: If the bubble age reaches 5.0s, the bubble is removed, the enemy is freed and becomes angry (`isAngry = true`).
  - *Gap*: Freed enemies float in the air (due to no gravity) instead of falling back down to platforms.
- **Score Multiplier & Popping Cascade**:
  - *Current State*: Touching a trapped bubble triggers a BFS-based pop cascade of all bubbles within a distance of 1.5. Score multiplier equals the number of popped bubbles.
  - *Gap*: None, works as designed.
- **Fruit Spawning**:
  - *Current State*: Pop cascades spawn a fruit with value 1000 (cherry), whereas single pops spawn value 100 (apple).
  - *Gap 1 (Melon Missing)*: `PROJECT.md` specifies red apples, green/striped melons, and orange cherries. Currently, melons are not implemented.
  - *Gap 2 (Cherry Color)*: Cherries in `src/game/Collectible.js` are colored red (`0xef4444`), which is identical to apples. They should be orange (`0xf97316` or similar).
- **Particle & Pop Effects**:
  - *Current State*: Popping bubbles and defeating enemies simply removes their meshes from the scene.
  - *Gap*: **Particle systems and pop effects are completely missing.** There are no dynamic bubble pops or star sparkling.

---

## 4. E2E Tests Analysis & Failures
Statically tracing the Playwright test suites reveals two major test failures in the current codebase:

### Failure 1: `tests/e2e/enemies.test.js` -> `T2_ENE_01: Intersection Push-Out`
- **Verbatim Test Logic**:
  ```javascript
  await page.evaluate(() => {
    const plat = window.__GAME__.world.platforms[0];
    window.__GAME__.enemies[0].x = plat.x + plat.width / 2;
    window.__GAME__.enemies[0].y = plat.y - 0.5; // inside platform
  });
  await page.waitForTimeout(100);
  const enemyY = await page.evaluate(() => window.__GAME__.enemies[0].y);
  const platY = await page.evaluate(() => window.__GAME__.world.platforms[0].y);
  expect(enemyY).toBeGreaterThanOrEqual(platY); // pushed to surface
  ```
- **Codebase Bug**:
  In `src/main.js` (`updateEnemies`), the push-out check is:
  ```javascript
  if (enemy.x >= platLeft && enemy.x <= platRight && enemy.y >= platBottom && enemy.y <= platTop) {
      enemy.y = platTop;
  }
  ```
  Since `plat.y = 5.0` and `plat.height = 0.5`, we have `platBottom = 4.75` and `platTop = 5.25`.
  The test spawns the enemy at `y = plat.y - 0.5 = 4.5`.
  Since `4.5 >= 4.75` is `false`, the enemy is not considered inside the platform and is **not pushed out**.
  Thus, `enemy.y` remains `4.5`, which is less than `platY` (5.0), causing the test to **FAIL**.
- **Root Cause**:
  1. The enemy lacks dimensions (`width` / `height` properties), meaning the check only checks the single point `(enemy.x, enemy.y)`.
  2. The point-check is too narrow and fails to detect when the enemy overlaps from below or overlaps via its body volume.

### Failure 2: `tests/e2e/scoring.test.js` -> `T2_POP_04: Collection During Transition Fade`
- **Verbatim Test Logic**:
  ```javascript
  await page.evaluate(() => {
    window.__GAME__.stageState = 'cleared';
    window.__GAME__.spawnFruitAt(window.__GAME__.player.x, window.__GAME__.player.y);
  });
  await page.waitForTimeout(100);
  const score = await page.evaluate(() => window.__GAME__.score);
  expect(score).toBeGreaterThan(0);
  ```
- **Codebase Bug**:
  In `src/main.js` (`animate` loop):
  ```javascript
  if (window.__GAME__.stageState === 'playing') {
      ...
      window.__GAME__.checkFruitCollisions();
      ...
  }
  ```
  Since the test sets `stageState = 'cleared'`, the condition `stageState === 'playing'` is false.
  The entire update block is skipped, meaning `checkFruitCollisions()` is **never called**.
  The fruit is never collected, the score remains 0, and the test **FAILS**.
- **Root Cause**:
  The game loop restricts fruit updates and collisions exclusively to the `'playing'` state, ignoring the transition states (like `'cleared'` or `'level cleared'`).

---

## 5. Recommended Implementation Strategy

### A. Resolve E2E Test Failures
1. **Fix `T2_ENE_01: Intersection Push-Out`**:
   - Define `width` and `height` properties on the `Enemy` class (e.g., `width = 0.8; height = 1.0;`).
   - Rewrite the solid platform push-out resolution in `src/main.js` to use an AABB volume overlap (similar to the player's collision check) rather than a single-point containment check. If the enemy overlaps a solid platform, push it vertically up to `platTop` or resolve horizontally as appropriate.
2. **Fix `T2_POP_04: Collection During Transition Fade`**:
   - Move `window.__GAME__.checkFruitCollisions()` and fruit updates in `src/main.js` so they run even when `stageState === 'cleared'` or `'level cleared'`, OR allow the collision check during the transition fade.

### B. Implement Missing Gameplay & AI Features
3. **Player Knockback**:
   - In `Player.js` -> `takeDamage()`, accept the hazard's source position or direction:
     `takeDamage(sourceX)`
   - Apply a horizontal and vertical velocity impulse to the player upon taking damage:
     `this.vx = (this.x < sourceX) ? -8 : 8; this.vy = 6;`
     This will hurl the player away from the enemy.
4. **Enemy Gravity & Falling**:
   - Apply gravity to active, non-trapped enemies in `updateEnemies()`:
     `enemy.vy += gravity * deltaTime; enemy.y += enemy.vy * deltaTime;`
   - Resolve platform collisions for enemies using `Physics.resolveCollisions(enemy, platforms)` or a dedicated enemy collision resolver.
   - If an enemy is standing on a platform, set `enemy.vy = 0` and allow normal patrol.
5. **Bubble & Enemy Animations**:
   - *Bubbles*: In `Bubble.js` or the game loop, add a subtle sinusoidal waddle to the bubble mesh scale or horizontal position during the rising phase:
     `this.mesh.scale.setScalar(1.0 + Math.sin(this.age * 5) * 0.05);`
     `this.x += Math.sin(this.age * 3) * 0.02;` (during rise).
   - *Zen-Chan*: Animate the wind-up key mesh in the update loop by rotating it:
     `enemy.keyMesh.rotation.x += deltaTime * 5;`
     Waddle the feet meshes based on a sine wave of the enemy's horizontal movement:
     `leftShoe.position.y = 0.05 + Math.abs(Math.sin(this.x * 4)) * 0.08;`

### C. Implement Missing Assets & Aesthetics
6. **Green/Striped Melons**:
   - Update `src/game/Collectible.js` to support three tiers of fruits:
     - Value <= 100: Apple (Red)
     - 100 < Value <= 500: Melon (Green/striped sphere using a canvas texture or composite striped green boxes)
     - Value > 500: Cherry (Orange)
7. **Correct Cherry Color**:
   - Change the cherry material color in `src/game/Collectible.js` from `0xef4444` (red) to orange (`0xf97316`).
8. **Particle Systems & Pop Effects**:
   - Create a `ParticleEffect` class (or system) using `THREE.Points` or small sprite clusters.
   - When a bubble pops or an enemy is defeated, spawn a temporary particle emitter at the entity coordinates. Animate the particles outward with high speed and decay their size/opacity over 0.5 seconds.
