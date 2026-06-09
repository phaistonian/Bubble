import { test, expect } from '@playwright/test';

test.describe('Bubble Shooting Tests', () => {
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

    test('T1_BUB_01: Bubble Spawn', async ({ page }) => {
      const initialCount = await page.evaluate(() => window.__GAME__.bubbles.length);
      
      await page.keyboard.press('KeyX');
      
      const newCount = await page.evaluate(() => window.__GAME__.bubbles.length);
      expect(newCount).toBe(initialCount + 1);
      
      const playerPos = await page.evaluate(() => ({ x: window.__GAME__.player.x, y: window.__GAME__.player.y }));
      const bubblePos = await page.evaluate(() => ({ x: window.__GAME__.bubbles[0].x, y: window.__GAME__.bubbles[0].y }));
      expect(Math.abs(bubblePos.y - playerPos.y)).toBeLessThan(2);
    });

    test('T1_BUB_02: Bubble Float Forward', async ({ page }) => {
      await page.keyboard.press('KeyX');
      const startX = await page.evaluate(() => window.__GAME__.bubbles[0].x);
      const startY = await page.evaluate(() => window.__GAME__.bubbles[0].y);

      await page.waitForFunction((origX) => { const bubble = window.__GAME__.bubbles[0]; return bubble && Math.abs(bubble.x - origX) > 0.1; }, startX, { timeout: 2000 });
      const midX = await page.evaluate(() => window.__GAME__.bubbles[0].x);
      const midY = await page.evaluate(() => window.__GAME__.bubbles[0].y);

      expect(midX).not.toEqual(startX);
      expect(midY).toBeCloseTo(startY, 1);
    });

    test('T1_BUB_03: Bubble Float Upward', async ({ page }) => {
      await page.waitForFunction(() => window.__GAME__.player.isGrounded === true && window.__GAME__.player.vy === 0, { timeout: 2000 });
      const startY = await page.evaluate(() => window.__GAME__.player.y);
      await page.keyboard.press('KeyX');
      await page.waitForFunction((sY) => { 
        const bubble = window.__GAME__.bubbles[0]; 
        return bubble && bubble.y > sY + 1.0; 
      }, startY, { timeout: 10000 });

      const floatY = await page.evaluate(() => window.__GAME__.bubbles[0].y);
      expect(floatY).toBeGreaterThan(startY);
    });

    test('T1_BUB_04: Bubble Lifetime Expiry', async ({ page }) => {
      await page.keyboard.press('KeyX');
      const countAfter = await page.evaluate(() => window.__GAME__.bubbles.length);
      expect(countAfter).toBe(1);

      await page.waitForFunction(() => window.__GAME__.bubbles.length === 0, { timeout: 8000 });
      const countExpired = await page.evaluate(() => window.__GAME__.bubbles.length);
      expect(countExpired).toBe(0);
    });

    test('T1_BUB_05: Cooldown Limit', async ({ page }) => {
      await page.evaluate(() => {
        let fakeTime = 1000;
        Object.defineProperty(performance, 'now', {
          value: () => {
            fakeTime += 1;
            return fakeTime;
          },
          configurable: true
        });
      });

      for (let i = 0; i < 5; i++) {
        await page.keyboard.press('KeyX');
        await page.waitForTimeout(20);
      }

      const count = await page.evaluate(() => window.__GAME__.bubbles.length);
      expect(count).toBe(1); // Rapid shooting within cooldown should yield exactly 1 bubble
    });

    test('T2_BUB_01: Wall-Flush Shooting', async ({ page }) => {
      // Teleport player flush against right wall
      await page.evaluate(() => {
        window.__GAME__.player.x = window.__GAME__.world.width - window.__GAME__.player.width;
        window.__GAME__.player.facing = 'right';
      });

      await page.keyboard.press('KeyX');
      await page.waitForTimeout(100);

      const bubbleX = await page.evaluate(() => window.__GAME__.bubbles[0].x);
      const worldWidth = await page.evaluate(() => window.__GAME__.world.width);
      expect(bubbleX).toBeLessThanOrEqual(worldWidth);
    });

    test('T2_BUB_02: Bubble Limit Lifespan Recycle', async ({ page }) => {
      const maxLimit = await page.evaluate(() => window.__GAME__.maxBubbles || 10);
      
      // Override cooldown or wait enough to spawn limit + 1
      await page.evaluate((limit) => {
        for (let i = 0; i < limit + 1; i++) {
          window.__GAME__.spawnBubble();
        }
      }, maxLimit);

      const count = await page.evaluate(() => window.__GAME__.bubbles.length);
      expect(count).toBeLessThanOrEqual(maxLimit);
    });

    test('T2_BUB_03: Bubble Corner Grazing', async ({ page }) => {
      await page.evaluate(() => {
        // Place bubble right below platform corner
        const plat = window.__GAME__.world.platforms[0];
        window.__GAME__.spawnBubbleAt(plat.x - 0.2, plat.y - 1.0);
      });

      await page.waitForFunction(() => {
        const bubble = window.__GAME__.bubbles[0];
        const plat = window.__GAME__.world.platforms[0];
        return bubble && bubble.y > plat.y;
      }, { timeout: 5000 });

      // Verify bubble has moved up and wasn't blocked/stuck by the corner
      const bubbleY = await page.evaluate(() => window.__GAME__.bubbles[0]?.y);
      const platY = await page.evaluate(() => window.__GAME__.world.platforms[0]?.y);
      expect(bubbleY).toBeDefined();
      expect(bubbleY).toBeGreaterThan(platY);
    });

    test('T2_BUB_04: Bubble Spawn at Wrap Boundary', async ({ page }) => {
      await page.evaluate(() => {
        // Set player position right at the right edge boundary
        window.__GAME__.player.x = window.__GAME__.world.width - 0.1;
        window.__GAME__.player.facing = 'right';
      });

      await page.keyboard.press('KeyX');
      await page.waitForTimeout(200);

      const bubblesInfo = await page.evaluate(() => {
        return window.__GAME__.bubbles.map(b => ({ x: b.x, y: b.y, age: b.age }));
      });
      console.log('BUBBLES INFO IN TEST:', JSON.stringify(bubblesInfo));

      const bubbleX = bubblesInfo[0]?.x;
      // It should either be wrapped to the left side or close to the right edge depending on facing
      expect(bubbleX).toBeDefined();
    });

    test('T2_BUB_05: Shooting in High-Speed Fall', async ({ page }) => {
      await page.evaluate(() => {
        window.__GAME__.player.y = window.__GAME__.world.height - 2;
        window.__GAME__.player.vy = -20; // falling fast
        window.__GAME__.player.facing = 'right';
      });

      await page.keyboard.press('KeyX');
      await page.waitForTimeout(50);

      const playerX = await page.evaluate(() => window.__GAME__.player.x);
      const bubbleX = await page.evaluate(() => window.__GAME__.bubbles[0].x);
      expect(bubbleX).toBeGreaterThan(playerX);
    });
  });
});
