# Handoff Report — Explorer Investigation of Bubbles & Enemies

This report presents a forensic investigation of the bubbles, enemies, and interactions in Bubble Bobble 3D, identifying critical architectural gaps and proposing a concrete implementation strategy.

---

## 1. Observation

### 1.1 Bubbles
* **File path**: `/Users/gp/www/Bubble/src/game/Bubble.js`
* **Line 16-25**: Material definition:
  ```javascript
  const geo = new THREE.SphereGeometry(0.4, 16, 16);
  const mat = new THREE.MeshStandardMaterial({
      color: 0xa3e635, // Yellow-green
      roughness: 0.1,
      metalness: 0.9,
      transparent: true,
      opacity: 0.7,
      emissive: 0x84cc16,
      emissiveIntensity: 0.5
  });
  ```
  The mesh material is static and does not have any rotation or scaling animations.
* **File path**: `/Users/gp/www/Bubble/src/main.js`
* **Line 966-975**: Horizontal-to-vertical rise transition:
  ```javascript
  if (b.horizontalTime > 0) {
      b.horizontalTime -= deltaTime;
      b.x += b.vx * deltaTime;
      if (b.horizontalTime <= 0) {
          b.vx = 0;
          b.vy = 2.5;
      }
  } else {
      b.y += b.vy * deltaTime;
  }
  ```
  The horizontal velocity drops instantly to 0 and vertical rises instantly to 2.5 on a single frame.

### 1.2 Enemy AI (Zen-Chan)
* **File path**: `/Users/gp/www/Bubble/src/game/Enemy.js`
* **Line 22-95**: Zen-Chan geometry consists entirely of box primitives: `torsoGeo = new THREE.BoxGeometry(0.6, 0.6, 0.6)`, shoes, bows, wind-up key components, and eyes are boxes. There is no rotation animation for the wind-up key and no color change logic.
* **File path**: `/Users/gp/www/Bubble/src/main.js`
* **Line 823-827**: Enemy update path in `updateEnemies` lacks gravity:
  ```javascript
  const speedMult = enemy.isAngry ? 2.5 : 1.0;
  const baseSpeed = 2.0 * speedMult;
  
  enemy.vx = enemy.vx > 0 ? baseSpeed : -baseSpeed;
  enemy.x += enemy.vx * deltaTime;
  ```
  No vertical updates (`enemy.y += enemy.vy * deltaTime`) or gravity are calculated, leaving the enemy floating if they walk off platforms or are freed from bubbles in mid-air.
* **Line 849-853**: Edge-turning logic:
  ```javascript
  if (enemy.vx < 0 && enemy.x - platLeft < 0.35) {
      enemy.vx = baseSpeed;
  } else if (enemy.vx > 0 && platRight - enemy.x < 0.35) {
      enemy.vx = -baseSpeed;
  }
  ```
  This distance comparison causes endless direction reversals (jitter) on platforms narrower than 0.7 units because both conditions remain true.
* **File path**: `/Users/gp/www/Bubble/src/game/Player.js`
* **Line 196-201**: Player damage:
  ```javascript
  takeDamage() {
      if (this.isInvincible) return;
      this.lives--;
      this.isInvincible = true;
      this.invincibilityTimer = 2.0; // 2 seconds
  }
  ```
  No velocity knockback is applied.

### 1.3 Bubble-Enemy Interactions
* **File path**: `/Users/gp/www/Bubble/src/main.js`
* **Line 627-630**: Enemy trapped enrage enabler:
  ```javascript
  trapEnemy: (enemy) => {
      enemy.isTrapped = true;
      enemy.isAngry = true;
  ```
  This immediately enrages normal enemies when trapped, shielding the age-recovery enrage transition.
* **Line 681-682**: Global score multiplier assignment:
  ```javascript
  const count = popped.length;
  scoreMultiplier = count > 1 ? count : 1;
  ```
  And **Line 715**:
  ```javascript
  score += f.value * scoreMultiplier;
  ```
  The multiplier is stored globally. If a single bubble is popped after a cascade pop but before fruits are collected, the multiplier resets to 1, robbing the player of their cascade reward.

### 1.4 E2E Tests
* **File path**: `/Users/gp/www/Bubble/tests/e2e/enemies.test.js`
* **Line 122**: Micro-platform jitter test:
  ```javascript
  const isJittering = await page.evaluate(() => window.__GAME__.enemies[0].jitterCount || 0);
  expect(isJittering).toBeLessThan(5);
  ```
  Because the codebase never updates `jitterCount`, this test passes with a false-positive despite visual jittering.
* **File path**: `/Users/gp/www/Bubble/tests/e2e/bubbles.test.js`
* **Line 110-122**: Bubble corner grazing test:
  Waiting 800ms to clear a platform corner 1.0 unit above it fails because the bubble only rises for 300ms at 2.5 units/s (0.75 units), ending below the platform top.

---

## 2. Logic Chain

1. **Horizontal-to-Vertical Transition**: The transition uses an abrupt velocity switch (`vx = 0`, `vy = 2.5`), meaning the bubble stops dead horizontally and goes up. Under `T2_BUB_03`, since the bubble is placed `1.0` unit below the platform and waits `800ms`, `500ms` is spent going sideways (vx = 12, covering 6 units away) and only `300ms` going up (vy = 2.5, rising 0.75 units). Thus, its final height is `plat.y - 0.25`, failing the assertion that `y > plat.y`. Increasing the rise speed or shortening the horizontal phase is mathematically required for this test to pass.
2. **Zen-Chan Jitter**: Because platforms like `platforms[0]` in Stage 1 have `width = 0.4`, the distance to both edges is `< 0.35`. Without checking the movement vector (sign of `vx` relative to the edge), both the left and right turn checks trigger simultaneously, reversing the enemy's velocity direction on every animation frame.
3. **Enemy Floating**: Gravity and vertical collision resolution are missing for enemies. Once a bubble lifetime expires (`age >= 5.0`), the freed enemy is let go at the bubble's high float coordinate and remains floating in mid-air because the update loop has no gravity vector for enemies.
4. **Fragile Score Multiplier**: Multiplying scores at the moment of fruit collection using a global `scoreMultiplier` variable creates race conditions: subsequent pops override the multiplier before the player can walk over to collect the spawned fruits.
5. **False Positive Jitter Test**: The E2E test asserts `jitterCount < 5`. Because `jitterCount` is never declared or incremented in `Enemy.js` or `main.js`, it defaults to `0`, making the test pass even if the enemy is visually flickering back and forth.

---

## 3. Caveats

* Automated E2E test runs via `npx playwright test` require interactive user approval on the runner container, which timed out during the shell command. The test failure analysis was performed via static file audits and matching existing logs in `playwright-report/` and `test-results/`.
* The multiplayer WebRTC sync code was not fully audited for latency edge cases, but the findings indicate that single-player core physics gaps (lack of gravity/colliders on enemies) must be fixed before WebRTC sync can function correctly.

---

## 4. Conclusion

The current codebase contains significant gaps in basic arcade physics and game mechanics. Enemies lack gravity, vertical collision resolution, and player knockback. Trapping immediately enrages enemies, the score multiplier is vulnerable to state overrides, and edge-turning causes endless jittering on narrow platforms.
To achieve compliance with `PROJECT.md` and `SCOPE.md`, the implementation strategy must:
1. Introduce gravity, vertical physics, and AABB platform landing for Zen-Chan enemies.
2. Refactor edge turning to verify movement direction and increment `jitterCount`.
3. Bake score values directly into the fruit objects upon pop to prevent multiplier corruption.
4. Smooth out bubble trajectories and adjust rise velocities to satisfy E2E boundary assertions.
5. Enhance Zen-Chan custom Three.js geometries with winding key rotation and red anger color tints.

---

## 5. Verification Method

To independently verify the bugs and subsequent fixes:
1. **Command**:
   ```bash
   npx playwright test tests/e2e/bubbles.test.js tests/e2e/enemies.test.js
   ```
2. **Files to Inspect**:
   * `src/game/Enemy.js`: Check if gravity is handled, keys rotate, and colors update on enrage.
   * `src/game/Player.js`: Verify if `takeDamage` applies knockback velocity.
   * `src/main.js`: Check if enrage is removed from `trapEnemy`, if `jitterCount` is incremented, and if fruits store their own points.
3. **Invalidation Conditions**:
   * If a standard enemy is released from a popped bubble at `y = 15` and remains at `y = 15` instead of falling to the platform, the gravity system is broken.
   * If an enemy on a platform of width `0.4` flips direction every frame, the jitter fix is broken.
