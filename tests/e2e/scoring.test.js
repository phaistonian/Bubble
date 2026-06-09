import { test, expect } from '@playwright/test';

test.describe('Popping & Scoring Tests', () => {
  test.beforeEach(async ({ page }) => {
    page.on('console', msg => console.log('BROWSER LOG:', msg.text()));
    page.on('pageerror', err => console.log('BROWSER ERROR:', err.message));
    await page.goto('/');
    await page.waitForFunction(() => window.__THREE_APP__?.initialized === true, { timeout: 5000 });
  });

  test('Smoke Test: Canvas Loads and Renders', async ({ page }) => {
    const initialized = await page.evaluate(() => window.__THREE_APP__?.initialized);
    expect(initialized).toBe(true);

    const canvasExists = await page.evaluate(() => !!document.getElementById('game-canvas'));
    expect(canvasExists).toBe(true);
  });

  test.describe('Feature tests (Requires window.__GAME__)', () => {
    test.beforeEach(async ({ page }) => {
      const hasGame = await page.evaluate(() => typeof window.__GAME__ !== 'undefined');
      if (!hasGame) {
        test.skip(true, 'Feature not yet implemented');
      }
    });

    test('T1_POP_01: Bubble Trapping', async ({ page }) => {
      await page.evaluate(() => {
        // Reset player state to avoid invincibility issues
        window.__GAME__.player.lives = 3;
        window.__GAME__.player.isInvincible = false;
        window.__GAME__.player.invincibilityTimer = 0;

        // Position enemy close to player, then shoot
        window.__GAME__.player.facing = 'right';
        window.__GAME__.enemies[0].x = window.__GAME__.player.x + 1.2;
        window.__GAME__.enemies[0].y = window.__GAME__.player.y + 0.5; // aligned vertically with bubble spawn (y + 0.8)
        window.__GAME__.enemies[0].vy = 0;
        window.__GAME__.enemies[0].vx = 0;
        window.__GAME__.enemies[0].isDead = false;
        window.__GAME__.enemies[0].isTrapped = false;
      });

      await page.keyboard.press('KeyX');
      
      await page.waitForFunction(() => window.__GAME__.bubbles[0]?.isTrapped === true, { timeout: 2000 });

      const trapped = await page.evaluate(() => window.__GAME__.bubbles[0]?.isTrapped);
      expect(trapped).toBe(true);
    });

    test('T1_POP_02: Pop Collision', async ({ page }) => {
      await page.evaluate(() => {
        const enemy = window.__GAME__.enemies[0];
        window.__GAME__.trapEnemy(enemy);
      });

      await page.waitForFunction(() => window.__GAME__.bubbles.length > 0, { timeout: 2000 });

      await page.evaluate(() => {
        // Move player into the bubble
        const bubble = window.__GAME__.bubbles[0];
        window.__GAME__.player.x = bubble.x;
        window.__GAME__.player.y = bubble.y;
      });

      await page.waitForFunction(() => window.__GAME__.bubbles.length === 0, { timeout: 2000 });

      const bubbleCount = await page.evaluate(() => window.__GAME__.bubbles.length);
      const enemyDead = await page.evaluate(() => window.__GAME__.enemies[0].isDead);
      expect(bubbleCount).toBe(0);
      expect(enemyDead).toBe(true);
    });

    test('T1_POP_03: Fruit Spawning', async ({ page }) => {
      await page.evaluate(() => {
        const enemy = window.__GAME__.enemies[0];
        window.__GAME__.trapEnemy(enemy);
      });

      await page.evaluate(() => {
        window.__GAME__.popBubble(window.__GAME__.bubbles[0]);
      });

      const fruitsCount = await page.evaluate(() => window.__GAME__.fruits.length);
      expect(fruitsCount).toBe(1);
    });

    test('T1_POP_04: Fruit Collection', async ({ page }) => {
      const startScore = await page.evaluate(() => window.__GAME__.score);

      await page.evaluate(() => {
        // Move player to a stable, wide platform first
        window.__GAME__.player.x = 13;
        window.__GAME__.player.y = 1.25;
        window.__GAME__.player.vx = 0;
        window.__GAME__.player.vy = 0;
        
        // Spawn fruit ahead of player on the platform
        const fruit = window.__GAME__.spawnFruitAt(14, 2.0);

        // Teleport player directly to the fruit position
        window.__GAME__.player.x = fruit.x;
        window.__GAME__.player.y = fruit.y;
      });

      await page.waitForFunction(() => window.__GAME__.fruits.length === 0, { timeout: 2000 });

      const endScore = await page.evaluate(() => window.__GAME__.score);
      const fruitsCount = await page.evaluate(() => window.__GAME__.fruits.length);
      expect(endScore).toBeGreaterThan(startScore);
      expect(fruitsCount).toBe(0);
    });

    test('T1_POP_05: High Value Fruits on Multi-Pop', async ({ page }) => {
      await page.evaluate(() => {
        window.__GAME__.trapEnemy(window.__GAME__.enemies[0]);
        window.__GAME__.trapEnemy(window.__GAME__.enemies[1]);
        // overlap bubbles
        window.__GAME__.bubbles[0].x = 10;
        window.__GAME__.bubbles[0].y = 10;
        window.__GAME__.bubbles[1].x = 10;
        window.__GAME__.bubbles[1].y = 10;
      });

      await page.evaluate(() => {
        // Pop them together
        window.__GAME__.popBubble(window.__GAME__.bubbles[0]);
      });

      const fruitValue = await page.evaluate(() => window.__GAME__.fruits[0].value);
      expect(fruitValue).toBeGreaterThan(500); // e.g. higher value melon instead of apple
    });

    test('T2_POP_01: Out-of-Bounds Pop Coordinate Sync', async ({ page }) => {
      await page.evaluate(() => {
        window.__GAME__.trapEnemy(window.__GAME__.enemies[0]);
        // Set bubble at wrap boundary
        window.__GAME__.bubbles[0].x = window.__GAME__.world.width - 0.1;
      });

      await page.evaluate(() => {
        window.__GAME__.popBubble(window.__GAME__.bubbles[0]);
      });

      const fruitX = await page.evaluate(() => window.__GAME__.fruits[0].x);
      const worldWidth = await page.evaluate(() => window.__GAME__.world.width);
      expect(fruitX).toBeLessThan(worldWidth);
    });

    test('T2_POP_02: Overlapping Bubble Chain Pop', async ({ page }) => {
      await page.evaluate(() => {
        window.__GAME__.trapEnemy(window.__GAME__.enemies[0]);
        window.__GAME__.trapEnemy(window.__GAME__.enemies[1]);
        window.__GAME__.trapEnemy(window.__GAME__.enemies[2]);
        // Overlap them
        window.__GAME__.bubbles[0].x = 10;
        window.__GAME__.bubbles[0].y = 10;
        window.__GAME__.bubbles[1].x = 10.5;
        window.__GAME__.bubbles[1].y = 10;
        window.__GAME__.bubbles[2].x = 11;
        window.__GAME__.bubbles[2].y = 10;
      });

      await page.evaluate(() => {
        window.__GAME__.player.x = 10;
        window.__GAME__.player.y = 10;
      });

      await page.waitForFunction(() => window.__GAME__.bubbles.length === 0, { timeout: 2000 });

      const remainingBubbles = await page.evaluate(() => window.__GAME__.bubbles.length);
      const scoreMultiplier = await page.evaluate(() => window.__GAME__.scoreMultiplier);
      expect(remainingBubbles).toBe(0);
      expect(scoreMultiplier).toBeGreaterThan(1);
    });

    test('T2_POP_03: Fruit Platform Fall-Through', async ({ page }) => {
      await page.evaluate(() => {
        // Move player away from the fruit fall paths to avoid premature collection
        window.__GAME__.player.x = 2;
        window.__GAME__.player.y = 10;
        window.__GAME__.player.vy = 0;

        // Solid platform
        const platSolid = window.__GAME__.world.platforms[0];
        platSolid.isPassThrough = false;
        window.__GAME__.spawnFruitAt(platSolid.x, platSolid.y + 5);

        // Pass-through platform
        const platPass = window.__GAME__.world.platforms[1];
        platPass.isPassThrough = true;
        window.__GAME__.spawnFruitAt(platPass.x - 4, platPass.y + 5); // far from solid platform, but on pass-through platform
      });

      await page.waitForFunction(() => {
        const fruits = window.__GAME__.fruits;
        return fruits.length === 2 && fruits[0].y <= 5.25 && fruits[1].y <= 0.5;
      }, { timeout: 4000 });

      const fruitsY = await page.evaluate(() => window.__GAME__.fruits.map(f => f.y));
      const platsY = await page.evaluate(() => window.__GAME__.world.platforms.map(p => p.y));

      expect(fruitsY[0]).toBeGreaterThanOrEqual(platsY[0]); // landed on solid
      expect(fruitsY[1]).toBeLessThan(platsY[1]); // fell through pass-through
    });

    test('T2_POP_04: Collection During Transition Fade', async ({ page }) => {
      await page.evaluate(() => {
        window.__GAME__.stageState = 'cleared';
        window.__GAME__.spawnFruitAt(window.__GAME__.player.x, window.__GAME__.player.y);
      });

      await page.waitForFunction(() => window.__GAME__.score > 0, { timeout: 2000 });

      const score = await page.evaluate(() => window.__GAME__.score);
      expect(score).toBeGreaterThan(0); // score increments even during transition
    });

    test('T2_POP_05: Double Collision (Death + Pop)', async ({ page }) => {
      await page.evaluate(() => {
        // Reset player state to clean values
        window.__GAME__.player.lives = 3;
        window.__GAME__.player.isInvincible = false;
        window.__GAME__.player.invincibilityTimer = 0;
        
        // Trap enemy 0 in bubble
        window.__GAME__.trapEnemy(window.__GAME__.enemies[0]);
        
        // Setup positions
        window.__GAME__.bubbles[0].x = 10;
        window.__GAME__.bubbles[0].y = 10;
        
        window.__GAME__.enemies[1].isDead = false;
        window.__GAME__.enemies[1].isTrapped = false;
        window.__GAME__.enemies[1].x = 10;
        window.__GAME__.enemies[1].y = 10;
        window.__GAME__.enemies[1].vy = 0;
        window.__GAME__.enemies[1].vx = 0;

        // Teleport player
        window.__GAME__.player.x = 10;
        window.__GAME__.player.y = 10;
        window.__GAME__.player.vx = 0;
        window.__GAME__.player.vy = 0;

        console.log("TEST INIT: player lives:", window.__GAME__.player.lives, "isInvincible:", window.__GAME__.player.isInvincible);
        console.log("TEST INIT: enemy[1] pos:", window.__GAME__.enemies[1].x, window.__GAME__.enemies[1].y, "isDead:", window.__GAME__.enemies[1].isDead);
        console.log("TEST INIT: bubble[0] pos:", window.__GAME__.bubbles[0].x, window.__GAME__.bubbles[0].y, "isTrapped:", window.__GAME__.bubbles[0].isTrapped);
      });

      await page.waitForFunction(() => {
        return window.__GAME__.player.lives === 2 && window.__GAME__.bubbles.length === 0;
      }, { timeout: 2000 });

      const stats = await page.evaluate(() => {
        return {
          lives: window.__GAME__.player.lives,
          bubbleCount: window.__GAME__.bubbles.length
        };
      });

      expect(stats.lives).toBe(2); // took damage
      expect(stats.bubbleCount).toBe(0); // bubble popped
    });
  });
});
