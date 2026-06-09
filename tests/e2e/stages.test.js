import { test, expect } from '@playwright/test';

test.describe('Stage Transition Tests', () => {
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

    test('T1_STG_01: Stage Clear Detection', async ({ page }) => {
      await page.evaluate(() => {
        // Kill all enemies
        window.__GAME__.enemies.forEach(e => e.isDead = true);
        window.__GAME__.checkStageClear();
      });

      const state = await page.evaluate(() => window.__GAME__.stageManager.state);
      expect(state).toBe('level cleared');
    });

    test('T1_STG_02: Stage Layout Loading', async ({ page }) => {
      await page.evaluate(() => {
        window.__GAME__.enemies.forEach(e => e.isDead = true);
        window.__GAME__.checkStageClear();
      });

      // Wait for transition duration
      await page.waitForTimeout(2000);

      const currentStage = await page.evaluate(() => window.__GAME__.stageManager.currentStage);
      expect(currentStage).toBe(2);
      
      const platformCount = await page.evaluate(() => window.__GAME__.world.platforms.length);
      expect(platformCount).toBeGreaterThan(0);
    });

    test('T1_STG_03: Position Reset', async ({ page }) => {
      await page.evaluate(() => {
        window.__GAME__.enemies.forEach(e => e.isDead = true);
        window.__GAME__.checkStageClear();
      });

      await page.waitForTimeout(2000);

      const playerPos = await page.evaluate(() => ({
        x: window.__GAME__.player.x,
        y: window.__GAME__.player.y,
        vx: window.__GAME__.player.vx,
        vy: window.__GAME__.player.vy
      }));

      expect(playerPos.vx).toBe(0);
      expect(playerPos.vy).toBe(0);
    });

    test('T1_STG_04: HUD Stage Counter Update', async ({ page }) => {
      await page.evaluate(() => {
        window.__GAME__.enemies.forEach(e => e.isDead = true);
        window.__GAME__.checkStageClear();
      });

      await page.waitForTimeout(2000);

      const hudText = await page.textContent('#hud-stage-counter');
      expect(hudText).toContain('Stage 2');
    });

    test('T1_STG_05: Game Win Screen', async ({ page }) => {
      await page.evaluate(() => {
        window.__GAME__.stageManager.currentStage = 3;
        window.__GAME__.enemies.forEach(e => e.isDead = true);
        window.__GAME__.checkStageClear();
      });

      await page.waitForTimeout(2000);

      const winVisible = await page.isVisible('#game-completed-overlay');
      expect(winVisible).toBe(true);
    });

    test('T2_STG_01: Simultaneous Clear & Death', async ({ page }) => {
      await page.evaluate(() => {
        window.__GAME__.player.lives = 1;
        // Trigger death & clear on same tick
        window.__GAME__.enemies.forEach(e => e.isDead = true);
        window.__GAME__.player.lives = 0;
        window.__GAME__.updateGameState();
      });

      await page.waitForTimeout(100);

      const gameOverVisible = await page.isVisible('#game-over-overlay');
      expect(gameOverVisible).toBe(true);
    });

    test('T2_STG_02: Malformed Layout Graceful Fail', async ({ page }) => {
      const logs = [];
      page.on('console', msg => logs.push(msg.text()));

      await page.evaluate(() => {
        // Load malformed layout missing player spawn
        const malformed = {
          platforms: [],
          enemies: []
        };
        window.__GAME__.stageManager.loadLayout(malformed);
      });

      const playerX = await page.evaluate(() => window.__GAME__.player.x);
      const playerY = await page.evaluate(() => window.__GAME__.player.y);
      expect(playerX).toBe(0);
      expect(playerY).toBe(0);
      expect(logs.some(log => log.toLowerCase().includes('warning') || log.toLowerCase().includes('missing'))).toBe(true);
    });

    test('T2_STG_03: Mid-Transition Bubble Cleansing', async ({ page }) => {
      await page.evaluate(() => {
        window.__GAME__.spawnBubble();
        window.__GAME__.enemies.forEach(e => e.isDead = true);
        window.__GAME__.checkStageClear();
      });

      await page.waitForTimeout(500);

      const bubbleCount = await page.evaluate(() => window.__GAME__.bubbles.length);
      expect(bubbleCount).toBe(0);
    });

    test('T2_STG_04: Host-Client Load Lag', async ({ page }) => {
      await page.evaluate(() => {
        window.__GAME__.enableMultiplayer('host');
        window.__GAME__.enemies.forEach(e => e.isDead = true);
        window.__GAME__.checkStageClear();
      });

      await page.waitForTimeout(500);

      // Host should pause and not proceed to next level updates until client ready signal is received
      const isPaused = await page.evaluate(() => window.__GAME__.multiplayer.waitingForClientReady);
      expect(isPaused).toBe(true);
    });

    test('T2_STG_05: Wrap Border Reset', async ({ page }) => {
      await page.evaluate(() => {
        // Position player mid-wrap
        window.__GAME__.player.x = window.__GAME__.world.width - 0.01;
        window.__GAME__.enemies.forEach(e => e.isDead = true);
        window.__GAME__.checkStageClear();
      });

      await page.waitForTimeout(2000);

      const playerX = await page.evaluate(() => window.__GAME__.player.x);
      // Spawns in default start coordinates of Stage 2 (usually around center of screen)
      const worldWidth = await page.evaluate(() => window.__GAME__.world.width);
      expect(playerX).toBeLessThan(worldWidth - 2);
    });
  });
});
