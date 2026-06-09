import { test, expect } from '@playwright/test';

test.describe('Tier 4: Real-World Scenarios', () => {
  test.beforeEach(async ({ context, page }) => {
    await context.addInitScript(() => {
      const OriginalAudioContext = window.AudioContext || window.webkitAudioContext;
      if (OriginalAudioContext) {
        let mockedState = 'suspended';
        Object.defineProperty(OriginalAudioContext.prototype, 'state', {
          get: function() { return mockedState; },
          configurable: true
        });
        OriginalAudioContext.prototype.resume = async function() {
          mockedState = 'running';
          return Promise.resolve();
        };
        OriginalAudioContext.prototype.suspend = async function() {
          mockedState = 'suspended';
          return Promise.resolve();
        };
      }
      // Polyfill requestAnimationFrame with setTimeout to keep animation loops running in background tabs
      window.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 16);
    });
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

    test('T4_SCEN_01: Single Player Full Campaign Run', async ({ page }) => {
      // 1. Click Single Player
      await page.click('#btn-single-player');

      // 2. Play Stage 1: Clear enemies
      await page.evaluate(() => {
        window.__GAME__.score = 1000;
        window.__GAME__.enemies.forEach(e => e.isDead = true);
        window.__GAME__.checkStageClear();
      });
      await page.waitForFunction(() => window.__GAME__.stageManager.currentStage === 2, { timeout: 5000 }); // Wait for transition

      // 3. Stage 2: Hit enemy, lose life. Recover, clear enemies
      const initialLives = await page.evaluate(() => window.__GAME__.player.lives);
      await page.evaluate(() => {
        window.__GAME__.player.lives = 2; // lose a life
        window.__GAME__.score += 1500;
        window.__GAME__.enemies.forEach(e => e.isDead = true);
        window.__GAME__.checkStageClear();
      });
      await page.waitForFunction(() => window.__GAME__.stageManager.currentStage === 3, { timeout: 5000 }); // Wait for transition

      // 4. Stage 3: Defeat all. Win screen appears.
      await page.evaluate(() => {
        window.__GAME__.score += 2000;
        window.__GAME__.enemies.forEach(e => e.isDead = true);
        window.__GAME__.checkStageClear();
      });
      await page.waitForFunction(() => { const overlay = document.getElementById('game-completed-overlay'); return overlay && overlay.style.display === 'flex'; }, { timeout: 5000 });

      // 5. Check completed overlay
      expect(await page.isVisible('#game-completed-overlay')).toBe(true);

      // 6. Enter name "BUB" & submit
      await page.fill('#score-name-input', 'BUB');
      await page.click('#btn-score-submit');

      // 7. Check high score page
      const listText = await page.textContent('#high-scores-list');
      expect(listText).toContain('BUB');
      expect(listText).toContain('4500');
    });

    test('T4_SCEN_02: Host-Client Cooperative Campaign', async ({ context, page }) => {
      // 1. Host creates lobby
      await page.click('#btn-host-game');
      const joinCode = await page.textContent('#join-code-display');

      // 2. Client joins lobby
      const clientPage = await context.newPage();
      await clientPage.goto('/');
      await clientPage.waitForFunction(() => typeof window.__GAME__ !== 'undefined');
      await clientPage.click('#btn-join-game');
      await clientPage.fill('#join-code-input', joinCode);
      await clientPage.click('#btn-connect');

      // Sync SDPs
      await clientPage.waitForFunction(() => window.__GAME__.multiplayer.localOffer !== '');
      const clientOffer = await clientPage.evaluate(() => window.__GAME__.multiplayer.localOffer);
      await page.fill('#signaling-input', clientOffer);
      await page.click('#btn-accept-client');
      await page.waitForFunction(() => window.__GAME__.multiplayer.localAnswer !== '');
      const hostAnswer = await page.evaluate(() => window.__GAME__.multiplayer.localAnswer);
      await clientPage.fill('#signaling-input', hostAnswer);
      await clientPage.click('#btn-complete-connect');
      await page.waitForFunction(() => window.__GAME__.multiplayer.connectionState === 'connected');

      // 3. Spawns in Stage 1
      const hostStage = await page.evaluate(() => window.__GAME__.stageManager.currentStage);
      const clientStage = await clientPage.evaluate(() => window.__GAME__.stageManager.currentStage);
      expect(hostStage).toBe(1);
      expect(clientStage).toBe(1);

      // 4. Host shoots, traps Enemy A. Host pops it.
      await page.evaluate(() => {
        window.__GAME__.trapEnemy(window.__GAME__.enemies[0]);
        window.__GAME__.popBubble(window.__GAME__.bubbles[0]);
      });

      await page.waitForFunction(() => window.__GAME__.fruits.length > 0, { timeout: 2000 });
      await clientPage.waitForFunction(() => window.__GAME__.fruits.length > 0, { timeout: 2000 });

      // 5. Client collects fruit. Sync score.
      await clientPage.evaluate(() => {
        window.__GAME__.player.x = window.__GAME__.fruits[0].x;
        window.__GAME__.player.y = window.__GAME__.fruits[0].y;
      });

      await page.waitForFunction(() => window.__GAME__.score > 0, { timeout: 2000 });
      await clientPage.waitForFunction(() => window.__GAME__.score > 0, { timeout: 2000 });
      const score = await page.evaluate(() => window.__GAME__.score);
      const clientScore = await clientPage.evaluate(() => window.__GAME__.score);
      expect(score).toBeGreaterThan(0);
      expect(clientScore).toEqual(score);

      // 6. Transition to Stage 2
      await page.evaluate(() => {
        window.__GAME__.enemies.forEach(e => e.isDead = true);
        window.__GAME__.checkStageClear();
      });

      await page.waitForFunction(() => window.__GAME__.stageManager.currentStage === 2, { timeout: 5000 });
      await clientPage.waitForFunction(() => window.__GAME__.stageManager.currentStage === 2, { timeout: 5000 });

      // 7. Host disconnects (close page)
      await page.close();

      await clientPage.waitForFunction(() => { const overlay = document.getElementById('connection-lost-overlay'); return overlay && window.getComputedStyle(overlay).display !== 'none'; }, { timeout: 5000 });

      // 8. Client displays disconnected overlay
      const disconnectedOverlay = await clientPage.isVisible('#connection-lost-overlay');
      expect(disconnectedOverlay).toBe(true);

      await clientPage.close();
    });

    test('T4_SCEN_03: Bad Connection Sync Recovery', async ({ context, page }) => {
      // Connect
      await page.click('#btn-host-game');
      const joinCode = await page.textContent('#join-code-display');
      const clientPage = await context.newPage();
      await clientPage.goto('/');
      await clientPage.waitForFunction(() => typeof window.__GAME__ !== 'undefined');
      await clientPage.click('#btn-join-game');
      await clientPage.fill('#join-code-input', joinCode);
      await clientPage.click('#btn-connect');
      await clientPage.waitForFunction(() => window.__GAME__.multiplayer.localOffer !== '');
      const clientOffer = await clientPage.evaluate(() => window.__GAME__.multiplayer.localOffer);
      await page.fill('#signaling-input', clientOffer);
      await page.click('#btn-accept-client');
      await page.waitForFunction(() => window.__GAME__.multiplayer.localAnswer !== '');
      const hostAnswer = await page.evaluate(() => window.__GAME__.multiplayer.localAnswer);
      await clientPage.fill('#signaling-input', hostAnswer);
      await clientPage.click('#btn-complete-connect');
      await page.waitForFunction(() => window.__GAME__.multiplayer.connectionState === 'connected');

      // Inject 300ms latency and 10% packet loss
      await clientPage.evaluate(() => {
        window.__GAME__.multiplayer.setNetworkCondition({ latency: 300, loss: 0.1 });
      });

      // Host moves
      await page.evaluate(() => {
        window.__GAME__.player.x = 30;
      });

      await clientPage.waitForFunction((st) => Date.now() - st >= 100, Date.now(), { timeout: 1000 }).catch(() => {});
      const clientRemoteXBefore = await clientPage.evaluate(() => window.__GAME__.remotePlayer.x);
      expect(clientRemoteXBefore).toBeLessThan(30);

      // Disable latency
      await clientPage.evaluate(() => {
        window.__GAME__.multiplayer.setNetworkCondition({ latency: 0, loss: 0 });
      });

      await clientPage.waitForFunction(() => Math.abs(window.__GAME__.remotePlayer.x - 30) < 0.1, { timeout: 5000 });
      const clientRemoteXAfter = await clientPage.evaluate(() => window.__GAME__.remotePlayer.x);
      expect(Math.abs(clientRemoteXAfter - 30)).toBeLessThan(0.15);

      await clientPage.close();
    });

    test('T4_SCEN_04: Stress Test Input Spamming', async ({ page }) => {
      await page.click('#btn-single-player');

      // Spam keys and spawn bubbles
      await page.evaluate(() => {
        for (let i = 0; i < 50; i++) {
          window.__GAME__.player.x += (Math.random() - 0.5) * 5;
          window.__GAME__.player.y += (Math.random() - 0.5) * 2;
          if (i % 5 === 0) {
            window.__GAME__.spawnBubble();
          }
        }
      });

      await page.waitForTimeout(200);

      const fps = await page.evaluate(() => window.__GAME__.fps);
      const activeBubbles = await page.evaluate(() => window.__GAME__.bubbles.length);
      expect(fps).toBeGreaterThan(50);
      expect(activeBubbles).toBeLessThanOrEqual(10);
    });

    test('T4_SCEN_05: Session Restore & Audio State Mute', async ({ page }) => {
      await page.click('#btn-mute-toggle'); // Mute setting in intro menu
      
      await page.reload();
      await page.waitForFunction(() => typeof window.__GAME__ !== 'undefined');

      await page.click('#btn-single-player');
      
      await page.evaluate(() => {
        window.__GAME__.score = 5000;
        window.__GAME__.exitToMainMenu();
      });

      const savedMute = await page.evaluate(() => localStorage.getItem('audio_muted'));
      const scoreSaved = await page.evaluate(() => {
        const scores = JSON.parse(localStorage.getItem('bubble_high_scores') || '[]');
        return scores.some(s => s.score === 5000);
      });

      expect(savedMute).toBe('true');
      expect(scoreSaved).toBe(true);
    });

    test('T4_SCEN_06: Host Disconnection Migration', async ({ context, page }) => {
      // Connect
      await page.click('#btn-host-game');
      const joinCode = await page.textContent('#join-code-display');
      const clientPage = await context.newPage();
      await clientPage.goto('/');
      await clientPage.waitForFunction(() => typeof window.__GAME__ !== 'undefined');
      await clientPage.click('#btn-join-game');
      await clientPage.fill('#join-code-input', joinCode);
      await clientPage.click('#btn-connect');
      await clientPage.waitForFunction(() => window.__GAME__.multiplayer.localOffer !== '');
      const clientOffer = await clientPage.evaluate(() => window.__GAME__.multiplayer.localOffer);
      await page.fill('#signaling-input', clientOffer);
      await page.click('#btn-accept-client');
      await page.waitForFunction(() => window.__GAME__.multiplayer.localAnswer !== '');
      const hostAnswer = await page.evaluate(() => window.__GAME__.multiplayer.localAnswer);
      await clientPage.fill('#signaling-input', hostAnswer);
      await clientPage.click('#btn-complete-connect');
      await page.waitForFunction(() => window.__GAME__.multiplayer.connectionState === 'connected');

      // Go to Stage 2
      await page.evaluate(() => {
        window.__GAME__.stageManager.currentStage = 2;
        window.__GAME__.score = 1200;
      });

      // Wait for client to synchronize the score
      await clientPage.waitForFunction(() => window.__GAME__.score === 1200, { timeout: 3000 });

      await page.close(); // Host crashes

      await clientPage.waitForFunction(() => { const overlay = document.getElementById('connection-lost-overlay'); return overlay && window.getComputedStyle(overlay).display !== 'none'; }, { timeout: 5000 });

      // Client freezes game and shows overlay with stats preserved
      const overlayVisible = await clientPage.isVisible('#connection-lost-overlay');
      const clientScore = await clientPage.evaluate(() => window.__GAME__.score);
      expect(overlayVisible).toBe(true);
      expect(clientScore).toBe(1200);

      await clientPage.close();
    });

    test('T4_SCEN_07: Dual Player Score Race', async ({ context, page }) => {
      // Connect
      await page.click('#btn-host-game');
      const joinCode = await page.textContent('#join-code-display');
      const clientPage = await context.newPage();
      await clientPage.goto('/');
      await clientPage.waitForFunction(() => typeof window.__GAME__ !== 'undefined');
      await clientPage.click('#btn-join-game');
      await clientPage.fill('#join-code-input', joinCode);
      await clientPage.click('#btn-connect');
      await clientPage.waitForFunction(() => window.__GAME__.multiplayer.localOffer !== '');
      const clientOffer = await clientPage.evaluate(() => window.__GAME__.multiplayer.localOffer);
      await page.fill('#signaling-input', clientOffer);
      await page.click('#btn-accept-client');
      await page.waitForFunction(() => window.__GAME__.multiplayer.localAnswer !== '');
      const hostAnswer = await page.evaluate(() => window.__GAME__.multiplayer.localAnswer);
      await clientPage.fill('#signaling-input', hostAnswer);
      await clientPage.click('#btn-complete-connect');
      await page.waitForFunction(() => window.__GAME__.multiplayer.connectionState === 'connected');

      await page.evaluate(() => {
        window.__GAME__.trapEnemy(window.__GAME__.enemies[0]);
        window.__GAME__.popBubble(window.__GAME__.bubbles[0]); // fruit spawns
      });

      await page.waitForFunction(() => window.__GAME__.fruits.length > 0, { timeout: 2000 });

      // Player A (Host) and Player B (Client) race. Host touches first.
      await page.evaluate(() => {
        window.__GAME__.player.x = window.__GAME__.fruits[0].x;
        window.__GAME__.player.y = window.__GAME__.fruits[0].y;
        window.__GAME__.checkFruitCollisions();
      });

      await page.waitForFunction(() => window.__GAME__.fruits.length === 0, { timeout: 2000 });
      await clientPage.waitForFunction(() => window.__GAME__.fruits.length === 0, { timeout: 2000 });

      const hostScore = await page.evaluate(() => window.__GAME__.score);
      const clientScore = await clientPage.evaluate(() => window.__GAME__.score);
      const fruitCountOnClient = await clientPage.evaluate(() => window.__GAME__.fruits.length);

      expect(hostScore).toBeGreaterThan(0);
      expect(clientScore).toBe(hostScore); // Client score matches host score
      expect(fruitCountOnClient).toBe(0); // Fruit removed on both screens

      await clientPage.close();
    });
  });
});
