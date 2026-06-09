import { test, expect } from '@playwright/test';

test.describe('Tier 3: Combinations Tests', () => {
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
      // Web Worker based timer to bypass background tab throttling
      const workerCode = `
        const timeouts = new Map();
        const intervals = new Map();
        self.onmessage = (e) => {
          const { type, id, delay } = e.data;
          if (type === 'setTimeout') {
            const timer = setTimeout(() => {
              self.postMessage({ type: 'timeout', id });
              timeouts.delete(id);
            }, delay);
            timeouts.set(id, timer);
          } else if (type === 'clearTimeout') {
            const timer = timeouts.get(id);
            if (timer) {
              clearTimeout(timer);
              timeouts.delete(id);
            }
          } else if (type === 'setInterval') {
            const timer = setInterval(() => {
              self.postMessage({ type: 'interval', id });
            }, delay);
            intervals.set(id, timer);
          } else if (type === 'clearInterval') {
            const timer = intervals.get(id);
            if (timer) {
              clearInterval(timer);
              intervals.delete(id);
            }
          }
        };
      `;
      const blob = new Blob([workerCode], { type: 'application/javascript' });
      const workerUrl = URL.createObjectURL(blob);
      const worker = new Worker(workerUrl);

      const timeouts = new Map();
      const intervals = new Map();
      let nextTimerId = 1;

      worker.onmessage = (e) => {
        const { type, id } = e.data;
        if (type === 'timeout') {
          const cb = timeouts.get(id);
          if (cb) {
            timeouts.delete(id);
            try { cb(); } catch (err) { console.error(err); }
          }
        } else if (type === 'interval') {
          const cb = intervals.get(id);
          if (cb) {
            try { cb(); } catch (err) { console.error(err); }
          }
        }
      };

      const originalSetTimeout = window.setTimeout;
      const originalClearTimeout = window.clearTimeout;
      const originalSetInterval = window.setInterval;
      const originalClearInterval = window.clearInterval;

      window.setTimeout = (cb, delay = 0, ...args) => {
        if (typeof cb !== 'function') return originalSetTimeout(cb, delay, ...args);
        const id = nextTimerId++;
        timeouts.set(id, () => cb(...args));
        worker.postMessage({ type: 'setTimeout', id, delay });
        return id;
      };

      window.clearTimeout = (id) => {
        if (timeouts.has(id)) {
          timeouts.delete(id);
          worker.postMessage({ type: 'clearTimeout', id });
        } else {
          originalClearTimeout(id);
        }
      };

      window.setInterval = (cb, delay = 0, ...args) => {
        if (typeof cb !== 'function') return originalSetInterval(cb, delay, ...args);
        const id = nextTimerId++;
        intervals.set(id, () => cb(...args));
        worker.postMessage({ type: 'setInterval', id, delay });
        return id;
      };

      window.clearInterval = (id) => {
        if (intervals.has(id)) {
          intervals.delete(id);
          worker.postMessage({ type: 'clearInterval', id });
        } else {
          originalClearInterval(id);
        }
      };

      window.requestAnimationFrame = (cb) => {
        return window.setTimeout(() => cb(performance.now()), 16);
      };
      window.cancelAnimationFrame = (id) => {
        window.clearTimeout(id);
      };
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

    test('T3_COMB_01: Multiplayer Wrap-Around Sync', async ({ context, page }) => {
      // Connect Host and Client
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
      await clientPage.waitForFunction(() => window.__GAME__.multiplayer.connectionState === 'connected');

      // Position Host at right edge, Client at left edge
      await page.evaluate(() => {
        window.__GAME__.player.y = 10;
        window.__GAME__.player.vy = 0;
        window.__GAME__.player.x = window.__GAME__.world.width - 1.5;
      });
      await clientPage.evaluate(() => {
        window.__GAME__.player.y = 10;
        window.__GAME__.player.vy = 0;
        window.__GAME__.player.x = 1.5;
      });

      // Latch isCollidingWithRemote to hasCollidedWithRemote to prevent race conditions
      await page.evaluate(() => {
        window.__GAME__.player.hasCollidedWithRemote = false;
        let colliding = false;
        Object.defineProperty(window.__GAME__.player, 'isCollidingWithRemote', {
          get: () => colliding,
          set: (val) => {
            colliding = val;
            if (val) window.__GAME__.player.hasCollidedWithRemote = true;
          },
          configurable: true
        });
      });
      await clientPage.evaluate(() => {
        window.__GAME__.player.hasCollidedWithRemote = false;
        let colliding = false;
        Object.defineProperty(window.__GAME__.player, 'isCollidingWithRemote', {
          get: () => colliding,
          set: (val) => {
            colliding = val;
            if (val) window.__GAME__.player.hasCollidedWithRemote = true;
          },
          configurable: true
        });
      });

      // Move Host right, Client left to trigger wrap-around and collision
      await page.keyboard.down('ArrowRight');
      await clientPage.keyboard.down('ArrowLeft');

      // Assertions - wait for collision to register on both sides
      await page.waitForFunction(() => window.__GAME__?.player?.hasCollidedWithRemote === true, { timeout: 15000 });
      await clientPage.waitForFunction(() => window.__GAME__?.player?.hasCollidedWithRemote === true, { timeout: 15000 });

      // Clean up keys
      await page.keyboard.up('ArrowRight');
      await clientPage.keyboard.up('ArrowLeft');
      await clientPage.close();
    });

    test('T3_COMB_02: Wrap-Around Bubble Trap', async ({ page }) => {
      await page.evaluate(() => {
        // Place player near right border facing right
        window.__GAME__.player.x = window.__GAME__.world.width - 1;
        window.__GAME__.player.facing = 'right';
        // Place enemy near left border
        window.__GAME__.enemies[0].x = 1;
        window.__GAME__.enemies[0].y = window.__GAME__.player.y;
      });

      await page.keyboard.press('KeyX');
      await page.waitForFunction(() => window.__GAME__.enemies[0].isTrapped === true, { timeout: 5000 });

      const isTrapped = await page.evaluate(() => window.__GAME__.enemies[0].isTrapped);
      expect(isTrapped).toBe(true);
    });

    test('T3_COMB_03: Score Accumulation & High Score Save', async ({ page }) => {
      await page.evaluate(() => {
        window.__GAME__.score = 1000;
        window.__GAME__.stageManager.nextStage(); // Stage 2
        window.__GAME__.score += 2000;
        window.__GAME__.stageManager.nextStage(); // Stage 3
        window.__GAME__.player.lives = 0;
        window.__GAME__.updateGameState(); // Game over trigger
      });

      await page.fill('#score-name-input', 'WIN');
      await page.click('#btn-score-submit');

      const text = await page.textContent('#high-scores-list');
      expect(text).toContain('WIN');
      expect(text).toContain('3000');
    });

    test('T3_COMB_04: Coop Multi-Pop Fruit Sync', async ({ context, page }) => {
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
      await clientPage.waitForFunction(() => window.__GAME__.multiplayer.connectionState === 'connected');

      // Trap enemy A and B on Host
      await page.evaluate(() => {
        window.__GAME__.trapEnemy(window.__GAME__.enemies[0]); // A
        window.__GAME__.trapEnemy(window.__GAME__.enemies[1]); // B
      });

      // Wait for state sync to propagate to Client
      await clientPage.waitForFunction(() => window.__GAME__?.bubbles?.length >= 2, { timeout: 10000 });

      // Pop both on client
      await clientPage.evaluate(() => {
        window.__GAME__.popBubble(window.__GAME__.bubbles[0]);
        window.__GAME__.popBubble(window.__GAME__.bubbles[1]);
      });

      // Wait for pop events and fruits to spawn/sync back to Host
      await page.waitForFunction(() => window.__GAME__?.fruits?.length >= 2, { timeout: 10000 });

      // Collect fruit on Host
      await page.evaluate(() => {
        window.__GAME__.player.x = window.__GAME__.fruits[0].x;
        window.__GAME__.player.y = window.__GAME__.fruits[0].y;
      });

      // Wait for collection to register and score sync to client
      await clientPage.waitForFunction(() => window.__GAME__?.score > 0, { timeout: 10000 });
      await clientPage.close();
    });

    test('T3_COMB_05: Transition Audio Sync', async ({ page }) => {
      await page.click('#btn-single-player');
      
      await page.evaluate(() => {
        window.__GAME__.enemies.forEach(e => e.isDead = true);
        window.__GAME__.checkStageClear();
      });

      const audioState = await page.evaluate(() => ({
        bgMusicStopped: !window.__GAME__.audioManager.bgMusic.playing(),
        fanfarePlaying: window.__GAME__.audioManager.fanfare.playing()
      }));

      expect(audioState.bgMusicStopped).toBe(true);
      expect(audioState.fanfarePlaying).toBe(true);

      // wait for transition to next stage
      await page.waitForFunction(() => window.__GAME__.audioManager.bgMusic.playing() === true, { timeout: 5000 });
      const bgMusicPlaying = await page.evaluate(() => window.__GAME__.audioManager.bgMusic.playing());
      expect(bgMusicPlaying).toBe(true);
    });

    test('T3_COMB_06: Multiplayer Stage Transition', async ({ context, page }) => {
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
      await clientPage.waitForFunction(() => window.__GAME__.multiplayer.connectionState === 'connected');

      // Host pops last enemy
      await page.evaluate(() => {
        window.__GAME__.enemies.forEach(e => e.isDead = true);
        window.__GAME__.checkStageClear();
      });

      // Verify both are on Stage 2
      await page.waitForFunction(() => window.__GAME__.stageManager.currentStage === 2, { timeout: 15000 });
      await clientPage.waitForFunction(() => window.__GAME__.stageManager.currentStage === 2, { timeout: 15000 });
      await clientPage.close();
    });

    test('T3_COMB_07: Jump-Shoot Wrap-Around Physics', async ({ page }) => {
      await page.evaluate(() => {
        window.__GAME__.player.x = 1.0; // Place player where there is no platform underneath
        window.__GAME__.player.y = 0.5;
        window.__GAME__.player.vy = -10; // falling out bottom wrapping to top
      });

      await page.waitForFunction(() => {
        const y = window.__GAME__.player.y;
        return y > 16 && y < 17.1;
      }, { timeout: 5000 });
      await page.keyboard.press('KeyX');
      await page.waitForFunction(() => window.__GAME__.bubbles.length > 0, { timeout: 5000 });

      const bubbleY = await page.evaluate(() => window.__GAME__.bubbles[0].y);
      const worldHeight = await page.evaluate(() => window.__GAME__.world.height);
      // should spawn at wrapped position near top
      expect(bubbleY).toBeGreaterThan(worldHeight - 3);
    });

    test('T3_COMB_08: Enraged Enemy Player Collision & Death SFX', async ({ page }) => {
      await page.click('#btn-single-player');
      
      await page.evaluate(() => {
        window.__GAME__.audioManager.onPlaySound = (name) => window.__SOUNDS__.push(name);
        window.__SOUNDS__ = [];
        window.__GAME__.scoreMultiplier = 5;

        // make enemy enraged and collide
        const enemy = window.__GAME__.enemies[0];
        enemy.isAngry = true;
        window.__GAME__.player.x = enemy.x;
        window.__GAME__.player.y = enemy.y;
      });

      await page.waitForFunction(() => window.__SOUNDS__.includes('death'), { timeout: 5000 });

      const state = await page.evaluate(() => ({
        sounds: window.__SOUNDS__,
        multiplier: window.__GAME__.scoreMultiplier
      }));

      expect(state.sounds).toContain('death');
      expect(state.multiplier).toBe(1);
    });

    test('T3_COMB_09: Persistent Score HUD Mute Toggle', async ({ page }) => {
      await page.click('#btn-single-player');
      
      // Clear stage
      await page.evaluate(() => {
        window.__GAME__.enemies.forEach(e => e.isDead = true);
        window.__GAME__.checkStageClear();
      });

      // Toggle mute during transition
      await page.click('#btn-mute-toggle');

      await page.waitForFunction(() => window.__GAME__.stageManager.currentStage === 2, { timeout: 10000 });

      const isMuted = await page.evaluate(() => window.__GAME__.audioManager.isMuted);
      const stage = await page.evaluate(() => window.__GAME__.stageManager.currentStage);
      expect(isMuted).toBe(true);
      expect(stage).toBe(2);
    });

    test('T3_COMB_10: WebRTC Connection Failure & Single-Player Fallback', async ({ page }) => {
      await page.click('#btn-host-game');
      // simulate client disconnect/failure timeout
      await page.evaluate(() => {
        window.__GAME__.multiplayer.simulateTimeout();
      });

      await page.waitForTimeout(500);

      await page.click('#btn-play-offline');
      const mode = await page.evaluate(() => window.__GAME__.mode);
      expect(mode).toBe('single_player');
    });
  });
});
