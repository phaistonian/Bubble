import { test, expect } from '@playwright/test';

test.describe('Enemy AI Tests', () => {
  test.beforeEach(async ({ page }) => {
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

    test('T1_ENE_01: Enemy Patrol', async ({ page }) => {
      const startX = await page.evaluate(() => window.__GAME__.enemies[0].x);
      
      await page.waitForFunction((oldX) => window.__GAME__.enemies[0].x !== oldX, startX, { timeout: 3000 });
      const midX = await page.evaluate(() => window.__GAME__.enemies[0].x);
      
      await page.waitForFunction((oldX) => window.__GAME__.enemies[0].x !== oldX, midX, { timeout: 3000 });
      const endX = await page.evaluate(() => window.__GAME__.enemies[0].x);

      expect(midX).not.toEqual(startX);
      expect(endX).not.toEqual(midX);
    });

    test('T1_ENE_02: Enemy Wall Bounce', async ({ page }) => {
      await page.evaluate(() => {
        // Place enemy close to left wall, moving left
        window.__GAME__.enemies[0].x = 1;
        window.__GAME__.enemies[0].vx = -2;
      });

      await page.waitForFunction(() => window.__GAME__.enemies[0].vx > 0, { timeout: 2000 });

      const vx = await page.evaluate(() => window.__GAME__.enemies[0].vx);
      expect(vx).toBeGreaterThan(0); // Should bounce and move right
    });

    test('T1_ENE_03: Enemy Edge Turning', async ({ page }) => {
      await page.evaluate(() => {
        // Put standard enemy near left platform edge
        const plat = window.__GAME__.world.platforms[0];
        window.__GAME__.enemies[0].x = plat.x - plat.width / 2 + 0.1;
        window.__GAME__.enemies[0].vx = -2;
      });

      await page.waitForFunction(() => window.__GAME__.enemies[0].vx > 0, { timeout: 2000 });

      const vx = await page.evaluate(() => window.__GAME__.enemies[0].vx);
      expect(vx).toBeGreaterThan(0); // Should turn around instead of falling off
    });

    test('T1_ENE_04: Enemy Player Collision', async ({ page }) => {
      await page.evaluate(() => {
        window.__GAME__.player.lives = 3;
        window.__GAME__.player.isInvincible = false;
        window.__GAME__.player.invincibilityTimer = 0;
      });

      const initialLives = await page.evaluate(() => window.__GAME__.player.lives);

      await page.evaluate(() => {
        // Collide player and enemy
        window.__GAME__.player.x = window.__GAME__.enemies[0].x;
        window.__GAME__.player.y = window.__GAME__.enemies[0].y;
      });

      await page.waitForFunction(() => window.__GAME__.player.lives === 2, { timeout: 2000 });

      const currentLives = await page.evaluate(() => window.__GAME__.player.lives);
      const isInvincible = await page.evaluate(() => window.__GAME__.player.isInvincible);

      expect(currentLives).toBe(initialLives - 1);
      expect(isInvincible).toBe(true);
    });

    test('T1_ENE_05: Enemy Angry Speedup', async ({ page }) => {
      await page.evaluate(() => {
        // Fast forward level timer to expire (e.g. set time remaining to 0)
        window.__GAME__.levelTimer = 0;
      });

      await page.waitForFunction(() => window.__GAME__.enemies[0].isAngry === true, { timeout: 2000 });

      const isAngry = await page.evaluate(() => window.__GAME__.enemies[0].isAngry);
      const speed = await page.evaluate(() => Math.abs(window.__GAME__.enemies[0].vx));
      expect(isAngry).toBe(true);
      expect(speed).toBeGreaterThan(2);
    });

    test('T2_ENE_01: Intersection Push-Out', async ({ page }) => {
      await page.evaluate(() => {
        // Spawn enemy inside platform box at the center of platform
        const plat = window.__GAME__.world.platforms[0];
        window.__GAME__.enemies[0].x = plat.x;
        window.__GAME__.enemies[0].y = plat.y - 0.5; // inside platform
      });

      await page.waitForFunction(() => {
        const enemy = window.__GAME__.enemies[0];
        const plat = window.__GAME__.world.platforms[0];
        const platTop = plat.y + plat.height / 2;
        return enemy.y >= platTop - 0.01;
      }, { timeout: 2000 });

      const enemyY = await page.evaluate(() => window.__GAME__.enemies[0].y);
      const platY = await page.evaluate(() => window.__GAME__.world.platforms[0].y);
      expect(enemyY).toBeGreaterThanOrEqual(platY); // pushed to surface
    });

    test('T2_ENE_02: Patrol on Micro-Platform', async ({ page }) => {
      await page.evaluate(() => {
        // Micro-platform width 1, place enemy on it
        const p = window.__GAME__.world.platforms[0];
        p.width = 1;
        window.__GAME__.enemies[0].x = p.x + 0.5;
      });

      await page.waitForTimeout(500);

      const isJittering = await page.evaluate(() => window.__GAME__.enemies[0].jitterCount || 0);
      expect(isJittering).toBeLessThan(5); // should not jitter endlessly
    });

    test('T2_ENE_03: Bubble Freed Recovery', async ({ page }) => {
      await page.evaluate(() => {
        // Trap enemy
        window.__GAME__.trapEnemy(window.__GAME__.enemies[0]);
        // Set bubble age close to expiry
        window.__GAME__.bubbles[0].age = 4900; 
      });

      await page.waitForFunction(() => window.__GAME__.bubbles.length === 0, { timeout: 2000 });

      // Bubble popped automatically, enemy freed and angry
      const activeBubbles = await page.evaluate(() => window.__GAME__.bubbles.length);
      const isAngry = await page.evaluate(() => window.__GAME__.enemies[0].isAngry);
      expect(activeBubbles).toBe(0);
      expect(isAngry).toBe(true);
    });

    test('T2_ENE_04: Simultaneous Player Collision', async ({ page }) => {
      await page.evaluate(() => {
        window.__GAME__.enableCoop(); // Make sure multiplayer/coop mode has two local/synced players
        window.__GAME__.player1.lives = 3;
        window.__GAME__.player2.lives = 3;
        window.__GAME__.player1.isInvincible = false;
        window.__GAME__.player1.invincibilityTimer = 0;
        window.__GAME__.player2.isInvincible = false;
        window.__GAME__.player2.invincibilityTimer = 0;
        
        // Collide both player1 and player2 with the enemy
        window.__GAME__.player1.x = window.__GAME__.enemies[0].x;
        window.__GAME__.player1.y = window.__GAME__.enemies[0].y;
        window.__GAME__.player2.x = window.__GAME__.enemies[0].x;
        window.__GAME__.player2.y = window.__GAME__.enemies[0].y;
      });

      await page.waitForFunction(() => 
        window.__GAME__.player1.lives === 2 && window.__GAME__.player2.lives === 2,
        { timeout: 2000 }
      );

      const p1Lives = await page.evaluate(() => window.__GAME__.player1.lives);
      const p2Lives = await page.evaluate(() => window.__GAME__.player2.lives);
      expect(p1Lives).toBe(2);
      expect(p2Lives).toBe(2);
    });

    test('T2_ENE_05: Enraged Trapped Collision', async ({ page }) => {
      await page.evaluate(() => {
        const enemy = window.__GAME__.enemies[0];
        enemy.isAngry = true;
        window.__GAME__.trapEnemy(enemy);
        window.__GAME__.bubbles[0].age = 4900; // near expiry
      });

      await page.waitForTimeout(300);

      const isAngry = await page.evaluate(() => window.__GAME__.enemies[0].isAngry);
      expect(isAngry).toBe(true); // remains angry when freed
    });
  });
});
