import { test, expect } from '@playwright/test';

test.describe('Player Movement Tests', () => {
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

    test('T1_MOVE_01: Walk Left & Right', async ({ page }) => {
      const initialX = await page.evaluate(() => window.__GAME__.player.x);
      
      await page.keyboard.down('ArrowRight');
      await page.waitForFunction((oldX) => window.__GAME__.player.x > oldX, initialX, { timeout: 2000 });
      await page.keyboard.up('ArrowRight');
      
      const afterRightX = await page.evaluate(() => window.__GAME__.player.x);
      expect(afterRightX).toBeGreaterThan(initialX);
      expect(await page.evaluate(() => window.__GAME__.player.facing)).toBe('right');

      await page.keyboard.down('ArrowLeft');
      await page.waitForFunction((oldX) => window.__GAME__.player.x < oldX, afterRightX, { timeout: 2000 });
      await page.keyboard.up('ArrowLeft');

      const afterLeftX = await page.evaluate(() => window.__GAME__.player.x);
      expect(afterLeftX).toBeLessThan(afterRightX);
      expect(await page.evaluate(() => window.__GAME__.player.facing)).toBe('left');
    });

    test('T1_MOVE_02: Jump and Land', async ({ page }) => {
      await page.waitForFunction(() => window.__GAME__.player.isGrounded === true && window.__GAME__.player.vy === 0, { timeout: 2000 });
      const initialY = await page.evaluate(() => window.__GAME__.player.y);

      await page.keyboard.press('Space');
      
      // Query mid-air
      await page.waitForFunction((oldY) => window.__GAME__.player.y > oldY, initialY, { timeout: 2000 });
      const midAirY = await page.evaluate(() => window.__GAME__.player.y);
      const vy = await page.evaluate(() => window.__GAME__.player.vy);
      expect(vy).toBeGreaterThan(0);
      expect(midAirY).toBeGreaterThan(initialY);

      // Wait to land
      await page.waitForFunction((oldY) => Math.abs(window.__GAME__.player.y - oldY) < 0.1 && window.__GAME__.player.vy === 0, initialY, { timeout: 5000 });
      const landedY = await page.evaluate(() => window.__GAME__.player.y);
      expect(landedY).toBeCloseTo(initialY, 1);
    });

    test('T1_MOVE_03: Drop Down Platform', async ({ page }) => {
      const initialY = await page.evaluate(() => window.__GAME__.player.y);

      await page.keyboard.down('ArrowDown');
      await page.keyboard.press('Space');
      await page.keyboard.up('ArrowDown');

      await page.waitForFunction((oldY) => window.__GAME__.player.y < oldY, initialY, { timeout: 2000 });
      const droppedY = await page.evaluate(() => window.__GAME__.player.y);
      expect(droppedY).toBeLessThan(initialY);
    });

    test('T1_MOVE_04: Horizontal Wrap-Around', async ({ page }) => {
      // Teleport player near right edge
      await page.evaluate(() => {
        window.__GAME__.player.x = window.__GAME__.world.width - 1;
        window.__GAME__.player.vx = 5;
      });

      await page.waitForFunction(() => window.__GAME__.player.x < 5, { timeout: 2000 });

      const wrappedX = await page.evaluate(() => window.__GAME__.player.x);
      expect(wrappedX).toBeLessThan(5); // should wrap to left edge
    });

    test('T1_MOVE_05: Vertical Wrap-Around', async ({ page }) => {
      // Teleport player near bottom edge falling
      const wrapped = await page.evaluate(async () => {
        const p = window.__GAME__.player;
        const worldHeight = window.__GAME__.world.height;
        p.y = 0.5;
        p.vy = -5;

        return new Promise((resolve) => {
          const check = () => {
            if (p.y > worldHeight - 5) {
              resolve(true);
            } else {
              requestAnimationFrame(check);
            }
          };
          check();
          setTimeout(() => resolve(false), 2000);
        });
      });

      expect(wrapped).toBe(true);
    });

    test('T2_MOVE_01: Platform Corner Snagging', async ({ page }) => {
      // Position player slightly overlapping platform corner
      await page.evaluate(() => {
        const plat = window.__GAME__.world.platforms[0];
        window.__GAME__.player.x = plat.x - 0.2;
        window.__GAME__.player.y = plat.y - 1.0;
        window.__GAME__.player.vy = 8; // jump upward
      });

      await page.waitForFunction(() => window.__GAME__.player.isGrounded === true && window.__GAME__.player.vy === 0, { timeout: 2000 });

      const resolvedX = await page.evaluate(() => window.__GAME__.player.x);
      const landed = await page.evaluate(() => window.__GAME__.player.isGrounded);
      expect(landed).toBe(true);
      const platX = await page.evaluate(() => window.__GAME__.world.platforms[0].x);
      expect(resolvedX).toBeGreaterThanOrEqual(platX);
    });

    test('T2_MOVE_02: Jump Key Spam Prevention', async ({ page }) => {
      const initialY = await page.evaluate(() => window.__GAME__.player.y);

      // Spam jump
      for (let i = 0; i < 5; i++) {
        await page.keyboard.press('Space');
        await page.waitForTimeout(50);
      }

      await page.waitForTimeout(300);
      const midY = await page.evaluate(() => window.__GAME__.player.y);
      
      // Let's verify peak jump height is not infinitely high
      expect(midY).toBeLessThan(initialY + 10);
    });

    test('T2_MOVE_03: Extreme Velocity Wrap-around', async ({ page }) => {
      await page.evaluate(() => {
        window.__GAME__.player.x = 2;
        window.__GAME__.player.vx = -100; // Extreme speed left
      });

      await page.waitForFunction(() => { const x = window.__GAME__.player.x; const width = window.__GAME__.world.width; return x >= 0 && x < width; }, { timeout: 2000 });

      const x = await page.evaluate(() => window.__GAME__.player.x);
      const worldWidth = await page.evaluate(() => window.__GAME__.world.width);
      expect(x).toBeLessThan(worldWidth);
      expect(x).toBeGreaterThanOrEqual(0);
    });

    test('T2_MOVE_04: Fall-Through Wrap-Around', async ({ page }) => {
      // Teleport to lowest platform
      await page.evaluate(() => {
        const lowestPlat = window.__GAME__.world.platforms.reduce((acc, p) => p.y < acc.y ? p : acc);
        window.__GAME__.player.x = lowestPlat.x + lowestPlat.width / 2;
        window.__GAME__.player.y = lowestPlat.y;
      });

      // Drop down
      await page.keyboard.down('ArrowDown');
      await page.keyboard.press('Space');
      await page.keyboard.up('ArrowDown');

      await page.waitForFunction(() => window.__GAME__.player.y > window.__GAME__.world.height - 5, { timeout: 2000 });

      const y = await page.evaluate(() => window.__GAME__.player.y);
      // wrapped to top
      const worldHeight = await page.evaluate(() => window.__GAME__.world.height);
      expect(y).toBeGreaterThan(worldHeight - 5);
    });

    test('T2_MOVE_05: Opposing Inputs', async ({ page }) => {
      await page.keyboard.down('ArrowLeft');
      await page.keyboard.down('ArrowRight');
      await page.waitForTimeout(200);

      const vx = await page.evaluate(() => window.__GAME__.player.vx);
      // Should handle gracefully: either 0 or the last input direction
      expect(Math.abs(vx)).toBeLessThanOrEqual(5);

      await page.keyboard.up('ArrowLeft');
      await page.keyboard.up('ArrowRight');
    });
  });
});
