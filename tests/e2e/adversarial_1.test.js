import { test, expect } from '@playwright/test';

test.describe('Adversarial and Edge Case Tests', () => {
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
    await page.waitForFunction(() => window.__THREE_APP__?.initialized === true, { timeout: 10000 });
  });

  test('ADV_01: Invalid WebRTC sync message formats (malformed payloads)', async ({ page }) => {
    // Check for window.__GAME__
    const hasGame = await page.evaluate(() => typeof window.__GAME__ !== 'undefined');
    expect(hasGame).toBe(true);

    // 1. Invalid JSON string
    const resultInvalidJSON = await page.evaluate(() => {
      try {
        window.__GAME__.syncManager.receiveMessage('{invalid_json');
        return 'safe';
      } catch (e) {
        return e.message;
      }
    });
    expect(resultInvalidJSON).toBe('safe');

    // 2. Empty JSON string/invalid structure
    const resultEmptyJSON = await page.evaluate(() => {
      try {
        window.__GAME__.syncManager.receiveMessage('[]');
        window.__GAME__.syncManager.receiveMessage('null');
        window.__GAME__.syncManager.receiveMessage('""');
        return 'safe';
      } catch (e) {
        return e.message;
      }
    });
    expect(resultEmptyJSON).toBe('safe');

    // 3. state_update message type with null data
    const resultNullData = await page.evaluate(() => {
      try {
        window.__GAME__.syncManager.receiveMessage(JSON.stringify({
          type: 'state_update',
          timestamp: Date.now(),
          data: null
        }));
        return 'safe';
      } catch (e) {
        return e.message;
      }
    });
    // This exposes a bug where accessing `data.x` throws: "Cannot read properties of null (reading 'x')"
    // We assert this failure / document it
    console.log('ADV_01 null data check result:', resultNullData);
    expect(resultNullData).toBe('safe');

    // 4. pop_bubble message type with missing/NaN coordinates
    const resultPopBubbleNaN = await page.evaluate(() => {
      try {
        window.__GAME__.syncManager.receiveMessage(JSON.stringify({
          type: 'pop_bubble',
          x: NaN,
          y: undefined
        }));
        return 'safe';
      } catch (e) {
        return e.message;
      }
    });
    expect(resultPopBubbleNaN).toBe('safe');
  });

  test('ADV_02: High latency and packet drop conditions', async ({ context, page }) => {
    // Set up Host
    await page.click('#btn-host-game');
    const joinCode = await page.textContent('#join-code-display');

    // Create client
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

    // Simulate high latency on both sides
    await page.evaluate(() => window.__GAME__.multiplayer.setNetworkCondition({ latency: 300 }));
    await clientPage.evaluate(() => window.__GAME__.multiplayer.setNetworkCondition({ latency: 300 }));

    // Simulate packet drops (drop 50% of state updates on the client side)
    await clientPage.evaluate(() => {
      const originalReceive = window.__GAME__.syncManager.receiveMessage;
      let counter = 0;
      window.__GAME__.syncManager.receiveMessage = function(rawData) {
        try {
          const parsed = JSON.parse(rawData);
          if (parsed.type === 'state_update') {
            counter++;
            if (counter % 2 === 0) {
              // Drop this packet!
              return;
            }
          }
        } catch(e) {}
        originalReceive.call(this, rawData);
      };
    });

    // Move host player to target x = 20
    await page.evaluate(() => {
      window.__GAME__.player.x = 20;
      window.__GAME__.player.vx = 0;
      window.__GAME__.player.vy = 0;
    });

    // Wait for client to receive updates and interpolate to host player's position
    let success = false;
    for (let i = 0; i < 100; i++) {
      await page.evaluate(() => {
        if (window.__GAME__) {
          window.__GAME__.player.x = 20;
          window.__GAME__.player.vx = 0;
          window.__GAME__.player.vy = 0;
          window.__GAME__.animate();
        }
      });
      await clientPage.evaluate(() => {
        if (window.__GAME__) window.__GAME__.animate();
      });
      await clientPage.waitForTimeout(100);
      const done = await clientPage.evaluate(() => {
        return window.__GAME__.remotePlayer && Math.abs(window.__GAME__.remotePlayer.x - 20) < 0.2;
      });
      if (done) {
        success = true;
        break;
      }
    }
    expect(success).toBe(true);

    const clientRemotePlayerX = await clientPage.evaluate(() => window.__GAME__.remotePlayer.x);
    expect(Math.abs(clientRemotePlayerX - 20)).toBeLessThan(0.2);

    await clientPage.close();
  });

  test('ADV_03: Screen wrap-around corner cases (moving off corners diagonally)', async ({ page }) => {
    const hasGame = await page.evaluate(() => typeof window.__GAME__ !== 'undefined');
    expect(hasGame).toBe(true);

    // Position remote player mesh near top-right corner (31.5, 17.5)
    // Target position is bottom-left corner (0.5, 0.5)
    // We want to ensure that it interpolates across the wrap-around boundaries
    // and DOES NOT interpolate backward across the screen.
    const positions = await page.evaluate(async () => {
      window.__GAME__.enableMultiplayer('client');
      const rp = window.__GAME__.remotePlayer;
      rp.x = 31.5;
      rp.y = 17.5;
      rp.targetX = 0.5;
      rp.targetY = 0.5;
      
      const recorded = [];
      const clock = window.__THREE_APP__.clock;
      // Mock clock to return constant small delta time for step-by-step update
      const originalGetDelta = clock.getDelta;
      clock.getDelta = () => 0.016; // ~60fps

      // Run update 10 times and record remote player coordinates
      for (let i = 0; i < 20; i++) {
        window.__GAME__.animate();
        recorded.push({ x: rp.x, y: rp.y });
      }

      clock.getDelta = originalGetDelta;
      return recorded;
    });

    // Check that remote player coordinates wrapped around instead of moving backward
    // Backward movement would mean going through x in [5, 27] or y in [4, 14]
    // Wrapped movement should stay near the border.
    for (const pos of positions) {
      const insideInvalidZoneX = pos.x > 5.0 && pos.x < 27.0;
      const insideInvalidZoneY = pos.y > 4.0 && pos.y < 14.0;
      // It shouldn't be in the middle of both dimensions simultaneously
      expect(insideInvalidZoneX && insideInvalidZoneY).toBe(false);
    }
  });

  test('ADV_04: LocalStorage quota exceeded recovery behavior', async ({ page }) => {
    // Mock localStorage.setItem to throw a QuotaExceededError
    await page.evaluate(() => {
      localStorage.setItem = () => {
        throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
      };
    });

    // Trigger saveHighScore
    const saved = await page.evaluate(() => {
      return window.__GAME__.saveHighScore('QUO', 8888);
    });

    expect(saved.name).toBe('QUO');
    expect(saved.score).toBe(8888);

    // Verify it saved to fallback memory
    const fallbackList = await page.evaluate(() => {
      return window.__GAME__.highScoresTempMemory;
    });
    expect(fallbackList.some(item => item.name === 'QUO' && item.score === 8888)).toBe(true);

    // Verify it is merged when retrieve scores
    const mergedList = await page.evaluate(() => {
      // Clear localStorage mocked item or make sure it returns fallback scores
      const StorageModule = window.__GAME__.uiController.constructor.name; // just access UI controller score list rendering
      return window.__GAME__.saveHighScore('XYZ', 0); // triggers getHighScores internally? No, let's call UIController score render
    });

    // Click high scores button
    await page.click('#btn-high-scores');

    // Check if score exists in UI
    const scoreText = await page.textContent('#high-scores-list');
    expect(scoreText).toContain('QUO');
    expect(scoreText).toContain('8888');
  });

  test('ADV_05: Sudden disconnection and recovery flows', async ({ context, page }) => {
    // Connect Host & Client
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
    await page.bringToFront();
    await page.fill('#signaling-input', clientOffer);
    await page.click('#btn-accept-client');
    await page.waitForFunction(() => window.__GAME__.multiplayer.localAnswer !== '');
    const hostAnswer = await page.evaluate(() => window.__GAME__.multiplayer.localAnswer);
    await clientPage.bringToFront();
    await clientPage.fill('#signaling-input', hostAnswer);
    await clientPage.click('#btn-complete-connect');

    await page.waitForFunction(() => window.__GAME__.multiplayer.connectionState === 'connected');

    // Trigger sudden disconnect from Host
    await page.evaluate(() => {
      window.__GAME__.pcm.handleDisconnect();
    });

    // Check that overlay is shown on host
    await page.waitForSelector('#connection-lost-overlay', { state: 'visible' });
    const isOverlayVisible = await page.isVisible('#connection-lost-overlay');
    expect(isOverlayVisible).toBe(true);

    // Recover by clicking Play Offline
    await page.click('#btn-play-offline');

    // Verify game state is recovered
    await page.waitForSelector('#connection-lost-overlay', { state: 'hidden' });
    const mode = await page.evaluate(() => window.__GAME__.mode);
    expect(mode).toBe('single_player');

    await clientPage.close();
  });

  // Challenger Gaps & Adversarial Tests
  test('ADV_MOVE_01: Player Slide Knockback Bug', async ({ page }) => {
    const vxAfterKnockback = await page.evaluate(() => {
      // Reset player state to clean values
      window.__GAME__.player.lives = 3;
      window.__GAME__.player.isInvincible = false;
      window.__GAME__.player.invincibilityTimer = 0;
      window.__GAME__.player.vx = 0;
      window.__GAME__.player.vy = 0;

      // Ensure keysPressed is empty so no key is registered
      window.__GAME__.keysPressed = {};

      // Trigger damage/knockback from an enemy to the right
      window.__GAME__.player.takeDamage(window.__GAME__.player.x + 2);

      // Save original clock getDelta
      const clock = window.__THREE_APP__.clock;
      const originalGetDelta = clock.getDelta;
      clock.getDelta = () => 0.016; // ~60fps

      // Run update 20 times (~320ms) to let knockback expire
      for (let i = 0; i < 20; i++) {
        window.__GAME__.animate();
      }

      // Restore clock getDelta
      clock.getDelta = originalGetDelta;

      return window.__GAME__.player.vx;
    });

    expect(vxAfterKnockback).toBe(0);
  });

  test('ADV_POP_01: Multiple Enemy Trapping Softlock', async ({ page }) => {
    await page.evaluate(() => {
      // Setup two active enemies at the same position
      const enemy0 = window.__GAME__.enemies[0];
      const enemy1 = window.__GAME__.enemies[1];

      enemy0.x = 10;
      enemy0.y = 10;
      enemy0.isDead = false;
      enemy0.isTrapped = false;
      enemy0.vx = 0;
      enemy0.vy = 0;

      enemy1.x = 10;
      enemy1.y = 10;
      enemy1.isDead = false;
      enemy1.isTrapped = false;
      enemy1.vx = 0;
      enemy1.vy = 0;

      // Position player and shoot bubble
      window.__GAME__.player.x = 9;
      window.__GAME__.player.y = 9.5;
      window.__GAME__.player.facing = 'right';
    });

    await page.keyboard.press('KeyX');

    // Wait for the bubble to trap the enemies
    await page.waitForFunction(() => {
      return window.__GAME__.bubbles.length > 0 && window.__GAME__.bubbles[0].isTrapped;
    }, { timeout: 2000 });

    const areBothTrappedBySameBubble = await page.evaluate(() => {
      const bubble = window.__GAME__.bubbles[0];
      const e0 = window.__GAME__.enemies[0];
      const e1 = window.__GAME__.enemies[1];
      return e0.trappedByBubble === bubble && e1.trappedByBubble === bubble;
    });

    expect(areBothTrappedBySameBubble).toBe(true);

    // Collide player to pop the bubble
    await page.evaluate(() => {
      const bubble = window.__GAME__.bubbles[0];
      window.__GAME__.player.x = bubble.x;
      window.__GAME__.player.y = bubble.y;
    });

    // Wait for bubble to pop (removed from array)
    await page.waitForFunction(() => window.__GAME__.bubbles.length === 0, { timeout: 2000 });

    // Verify that BOTH enemies are marked dead and not stuck in trapped state referencing a deleted bubble
    const enemy0Dead = await page.evaluate(() => window.__GAME__.enemies[0].isDead);
    const enemy1Dead = await page.evaluate(() => window.__GAME__.enemies[1].isDead);
    const enemy1Trapped = await page.evaluate(() => window.__GAME__.enemies[1].isTrapped);

    expect(enemy0Dead).toBe(true);
    expect(enemy1Dead).toBe(true);
    expect(enemy1Trapped).toBe(false);
  });

  test('ADV_WRAP_01: Screen Wrap-Around Fruit Collection Gap', async ({ page }) => {
    await page.evaluate(() => {
      // Clear existing fruits
      window.__GAME__.fruits.forEach(f => {
        if (f.mesh && window.__GAME__.rendererInstance) {
          window.__GAME__.rendererInstance.scene.remove(f.mesh);
        }
      });
      window.__GAME__.fruits.length = 0;

      // Spawn a fruit near the right boundary (31.9)
      const fruit = window.__GAME__.spawnFruitAt(31.9, 1.25);
      
      // Position player near the left boundary (0.1)
      window.__GAME__.player.x = 0.1;
      window.__GAME__.player.y = 1.25;
      window.__GAME__.player.vx = 0;
      window.__GAME__.player.vy = 0;
    });

    // Wait for fruit collection check to happen
    await page.waitForTimeout(200);

    const fruitCount = await page.evaluate(() => window.__GAME__.fruits.length);
    
    // Expected behavior: Visually, player is at 0.1 and fruit is at 31.9, which is 0.2 units away (wrapped).
    // They should collide and collect.
    // Actual behavior: Math.abs(player.x - fruit.x) is 31.8, so fruit is not collected.
    expect(fruitCount).toBe(0);
  });

  test('ADV_WRAP_02: Screen Wrap-Around Bubble-Player Pop Gap', async ({ page }) => {
    await page.evaluate(() => {
      // Reset player
      window.__GAME__.player.x = 0.1;
      window.__GAME__.player.y = 10;
      window.__GAME__.player.vx = 0;
      window.__GAME__.player.vy = 0;

      // Trap enemy in bubble
      const enemy = window.__GAME__.enemies[0];
      window.__GAME__.trapEnemy(enemy);

      // Teleport bubble near the right edge (31.9)
      window.__GAME__.bubbles[0].x = 31.9;
      window.__GAME__.bubbles[0].y = 10;
    });

    // Wait to see if bubble pops
    await page.waitForTimeout(200);

    const debugData = await page.evaluate(() => {
      const p = window.__GAME__.player;
      const b = window.__GAME__.bubbles[0];
      return b ? {
        px: p.x, py: p.y, pHeight: p.height,
        bx: b.x, by: b.y, bIsTrapped: b.isTrapped, bAge: b.age
      } : { noBubble: true };
    });
    console.log("DEBUG ADV_WRAP_02:", debugData);

    const bubbleCount = await page.evaluate(() => window.__GAME__.bubbles.length);

    // Expected behavior: Player at 0.1 should pop bubble at 31.9 via wrap-around collision.
    // Actual behavior: Distance is calculated as 31.8, so bubble remains.
    expect(bubbleCount).toBe(0);
  });

  test('ADV_WRAP_03: Screen Wrap-Around Bubble-Enemy Trap Gap', async ({ page }) => {
    await page.evaluate(() => {
      // Place enemy near left edge (0.1)
      window.__GAME__.enemies[0].x = 0.1;
      window.__GAME__.enemies[0].y = 10;
      window.__GAME__.enemies[0].isDead = false;
      window.__GAME__.enemies[0].isTrapped = false;
      window.__GAME__.enemies[0].vx = 0;
      window.__GAME__.enemies[0].vy = 0;

      // Player stands near right edge (31.1) facing right
      window.__GAME__.player.x = 31.1;
      window.__GAME__.player.y = 9.5; // aligned vertically
      window.__GAME__.player.facing = 'right';
    });

    // Shoot bubble towards right (should spawn at 31.9 and wrap-collide with enemy at 0.1)
    await page.keyboard.press('KeyX');

    // Wait and check if enemy is trapped
    await page.waitForFunction(() => {
      return window.__GAME__.enemies[0].isTrapped;
    }, { timeout: 2000 }).catch(() => {});

    const isTrapped = await page.evaluate(() => window.__GAME__.enemies[0].isTrapped);

    // Expected behavior: Bubble spawns at 31.9, wraps and traps enemy at 0.1 (dist 0.2 < 0.8).
    // Actual behavior: Distance is not wrapped, so enemy is not trapped.
    expect(isTrapped).toBe(true);
  });
});
