import { test, expect } from '@playwright/test';

test.describe('WebRTC Multiplayer Tests', () => {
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

    test('T1_NET_01: Host Code Generation', async ({ page }) => {
      await page.click('#btn-host-game');
      const joinCode = await page.textContent('#join-code-display');
      expect(joinCode).toBeTruthy();
      expect(joinCode.length).toBeGreaterThan(4);
    });

    test('T1_NET_02: Client Peer Connection', async ({ context, page }) => {
      // Set up Host
      await page.click('#btn-host-game');
      const joinCode = await page.textContent('#join-code-display');

      // Create another page in the same context representing the client
      const clientPage = await context.newPage();
      await clientPage.goto('/');
      await clientPage.waitForFunction(() => typeof window.__GAME__ !== 'undefined');

      // Client joins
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

      const hostState = await page.evaluate(() => window.__GAME__.multiplayer.connectionState);
      const clientState = await clientPage.evaluate(() => window.__GAME__.multiplayer.connectionState);

      expect(hostState).toBe('connected');
      expect(clientState).toBe('connected');

      await clientPage.close();
    });

    test('T1_NET_03: Player Position Sync', async ({ context, page }) => {
      // Setup connection between Host (page) and Client (clientPage)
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

      // Host moves right
      await page.keyboard.down('ArrowRight');
      await page.waitForTimeout(300);
      await page.keyboard.up('ArrowRight');

      const hostX = await page.evaluate(() => window.__GAME__.player.x);
      
      // Wait for sync on client side
      await clientPage.waitForFunction(hx => {
        return window.__GAME__?.remotePlayer && Math.abs(window.__GAME__.remotePlayer.x - hx) < 0.05;
      }, hostX);
      const remotePlayerX = await clientPage.evaluate(() => window.__GAME__.remotePlayer.x);

      expect(remotePlayerX).toBeCloseTo(hostX, 1);
      await clientPage.close();
    });

    test('T1_NET_04: Bubble Shooting Sync', async ({ context, page }) => {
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

      // Client shoots bubble
      await clientPage.keyboard.press('KeyX');
      await page.waitForFunction(() => window.__GAME__?.bubbles?.length === 1);

      const hostBubbleCount = await page.evaluate(() => window.__GAME__.bubbles.length);
      const clientBubbleCount = await clientPage.evaluate(() => window.__GAME__.bubbles.length);
      expect(hostBubbleCount).toBe(1);
      expect(clientBubbleCount).toBe(1);

      await clientPage.close();
    });

    test('T1_NET_05: Enemy Sync on Client', async ({ context, page }) => {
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

      // Observe enemy positions on both
      const hostEnemyX = await page.evaluate(() => window.__GAME__.enemies[0].x);
      await clientPage.waitForFunction(hx => {
        return window.__GAME__?.enemies?.[0] && Math.abs(window.__GAME__.enemies[0].x - hx) < 0.05;
      }, hostEnemyX);
      const clientEnemyX = await clientPage.evaluate(() => window.__GAME__.enemies[0].x);

      expect(clientEnemyX).toBeCloseTo(hostEnemyX, 1);
      await clientPage.close();
    });

    test('T2_NET_01: Malformed Join Code', async ({ page }) => {
      await page.click('#btn-join-game');
      await page.fill('#join-code-input', 'INVALID_CODE_XYZ_123');
      await page.click('#btn-connect');

      await page.waitForFunction(() => {
        const msg = document.getElementById('connection-status-msg');
        return msg && msg.textContent.includes('Failed to connect');
      });
      const statusText = await page.textContent('#connection-status-msg');
      expect(statusText).toContain('Failed to connect');
      
      const isBackBtnVisible = await page.isVisible('#btn-join-back');
      expect(isBackBtnVisible).toBe(true);
    });

    test('T2_NET_02: Lag Spike Interpolation', async ({ context, page }) => {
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

      // Simulate packet delay
      await clientPage.evaluate(() => window.__GAME__.multiplayer.setNetworkCondition({ latency: 400 }));

      // Host moves
      await page.evaluate(() => {
        window.__GAME__.player.x = 25;
      });

      await page.waitForTimeout(100);
      // Client shouldn't snap immediately, but start sliding
      const currentClientRemoteX = await clientPage.evaluate(() => window.__GAME__.remotePlayer.x);
      expect(currentClientRemoteX).toBeLessThan(25);

      await clientPage.waitForFunction(() => {
        return window.__GAME__?.remotePlayer && Math.abs(window.__GAME__.remotePlayer.x - 25) < 0.05;
      });
      const finalClientRemoteX = await clientPage.evaluate(() => window.__GAME__.remotePlayer.x);
      expect(finalClientRemoteX).toBeCloseTo(25, 1);

      await clientPage.close();
    });

    test('T2_NET_03: Double Trap Conflict', async ({ context, page }) => {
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

      // Simulate simultaneous hit
      await page.evaluate(() => {
        window.__GAME__.enemies[0].x = 15;
        // Host and client shoot on same tick
        window.__GAME__.hostShootBubble(15);
        window.__GAME__.clientShootBubble(15);
      });

      await page.waitForFunction(() => {
        const enemy = window.__GAME__?.enemies?.[0];
        return enemy && enemy.trappedBy !== undefined;
      });
      const trapOwner = await page.evaluate(() => window.__GAME__.enemies[0].trappedBy);
      await clientPage.waitForFunction(owner => {
        const enemy = window.__GAME__?.enemies?.[0];
        return enemy && enemy.trappedBy === owner;
      }, trapOwner);

      // Verify that Host local arbitration resolved it to a single trap ownership
      const clientTrapOwner = await clientPage.evaluate(() => window.__GAME__.enemies[0].trappedBy);
      expect(trapOwner).toBeDefined();
      expect(clientTrapOwner).toEqual(trapOwner); // Synced

      await clientPage.close();
    });

    test('T2_NET_04: Mid-Game Disconnection', async ({ context, page }) => {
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

      // Kill the client
      await clientPage.close();

      await page.waitForSelector('#connection-lost-overlay', { state: 'visible' });

      const connectionLostOverlay = await page.isVisible('#connection-lost-overlay');
      expect(connectionLostOverlay).toBe(true);
    });

    test('T2_NET_05: Update Rate Throttle', async ({ context, page }) => {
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

      // Host triggers high-rate updates
      await page.evaluate(() => {
        for (let i = 0; i < 100; i++) {
          window.__GAME__.multiplayer.sendStateUpdate({ tick: i, x: i });
        }
      });

      await page.waitForTimeout(200);

      const parsedUpdatesCount = await clientPage.evaluate(() => window.__GAME__.multiplayer.receivedUpdatesCount);
      // Should throttle and not parse all 100 updates
      expect(parsedUpdatesCount).toBeLessThan(100);

      await clientPage.close();
    });

    test('T2_NET_06: Trapped Enemy Reference Linking', async ({ context, page }) => {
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

      // Client spawns a bubble at (10, 5)
      await clientPage.evaluate(() => {
        const b = window.__GAME__.spawnBubbleAt(10, 5);
        b.isTrapped = false;
      });

      // Host updates state to say enemy[0] is trapped at (10, 5.2)
      await page.evaluate(() => {
        window.__GAME__.enemies[0].x = 10;
        window.__GAME__.enemies[0].y = 5.2;
        window.__GAME__.enemies[0].isTrapped = true;
        window.__GAME__.enemies[0].trappedBy = 'player2';
      });

      await clientPage.waitForFunction(() => {
        const enemy = window.__GAME__.enemies[0];
        const bubble = window.__GAME__.bubbles[0];
        return enemy && bubble && enemy.trappedByBubble === bubble && bubble.isTrapped === true;
      });

      // Verify that client has linked the enemy to the bubble
      const clientLinked = await clientPage.evaluate(() => {
        const enemy = window.__GAME__.enemies[0];
        const bubble = window.__GAME__.bubbles[0];
        return enemy.trappedByBubble === bubble && bubble.isTrapped === true;
      });
      expect(clientLinked).toBe(true);

      await clientPage.close();
    });

    test('T2_NET_07: Remote Pop Bubble Matching Threshold', async ({ context, page }) => {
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

      // Client spawns a bubble at (15, 5)
      await clientPage.evaluate(() => {
        window.__GAME__.spawnBubbleAt(15, 5);
      });

      // Call handleRemotePopBubble at (28, 5) (distance = 13.0, which is > 12.0)
      await clientPage.evaluate(() => {
        window.__GAME__.handleRemotePopBubble(28, 5);
      });

      // Assert bubble count is still 1
      let bubbleCount = await clientPage.evaluate(() => window.__GAME__.bubbles.length);
      expect(bubbleCount).toBe(1);

      // Call handleRemotePopBubble at (25, 5) (distance = 10.0, which is < 12.0)
      await clientPage.evaluate(() => {
        window.__GAME__.handleRemotePopBubble(25, 5);
      });

      // Assert bubble count is 0
      bubbleCount = await clientPage.evaluate(() => window.__GAME__.bubbles.length);
      expect(bubbleCount).toBe(0);

      await clientPage.close();
    });

    test('T2_NET_08: Delta-time Lerping Math Integration', async ({ page }) => {
      const lerpApplied = await page.evaluate(() => {
        window.__GAME__.remotePlayer = {
          x: 0,
          y: 0,
          z: 0,
          targetX: 10,
          targetY: 0,
          mesh: {
            position: {
              set: (x, y, z) => {
                window.__GAME__.remotePlayer.x = x;
                window.__GAME__.remotePlayer.y = y;
                window.__GAME__.remotePlayer.z = z;
              }
            }
          }
        };

        window.__THREE_APP__.clock.getDelta = () => 1 / 60; // 60 FPS
        
        const originalRAF = window.requestAnimationFrame;
        window.requestAnimationFrame = () => {};

        window.__GAME__.animate();

        window.requestAnimationFrame = originalRAF;

        return window.__GAME__.remotePlayer.x;
      });

      expect(lerpApplied).toBeCloseTo(2.0, 2);
    });
  });
});
