import { test, expect } from '@playwright/test';

test.describe('Adversarial E2E Tests - Tier 2 & Tier 3', () => {
  test.beforeEach(async ({ page }) => {
    // Mock AudioContext to avoid autoplay issues in headless environments
    await page.addInitScript(() => {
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
    });
    await page.goto('/');
    await page.waitForFunction(() => window.__THREE_APP__?.initialized === true, { timeout: 5000 });
  });

  test.describe('Feature Check: Game Initialization', () => {
    test('Game should load global __GAME__ object', async ({ page }) => {
      const hasGame = await page.evaluate(() => typeof window.__GAME__ !== 'undefined');
      expect(hasGame).toBe(true);
    });
  });

  test.describe('Storage & High Score Ladder Gaps', () => {
    test.beforeEach(async ({ page }) => {
      await page.evaluate(() => {
        localStorage.clear();
      });
    });

    test('Bug/Gap: Invalid LocalStorage Entries (JSON Object)', async ({ page }) => {
      // Injecting a non-array JSON object which would crash standard Array methods
      await page.evaluate(() => {
        localStorage.setItem('bubble_high_scores', JSON.stringify({ name: 'HACK', score: 99999 }));
      });

      // Reload page and click high scores to trigger reading localStorage
      await page.reload();
      await page.waitForFunction(() => typeof window.__GAME__ !== 'undefined');

      // Click high scores button
      await page.click('#btn-high-scores');

      // The game should not crash; it should gracefully handle the invalid entry.
      expect(await page.isVisible('#high-scores-overlay')).toBe(true);

      // Verify that no fatal JS error occurred by evaluating something simple
      const hasGame = await page.evaluate(() => typeof window.__GAME__ !== 'undefined');
      expect(hasGame).toBe(true);
    });

    test('Bug/Gap: Invalid LocalStorage Entries (Malformed String)', async ({ page }) => {
      // Injecting a malformed non-JSON string
      await page.evaluate(() => {
        localStorage.setItem('bubble_high_scores', 'not-json-at-all');
      });

      await page.reload();
      await page.waitForFunction(() => typeof window.__GAME__ !== 'undefined');

      await page.click('#btn-high-scores');
      expect(await page.isVisible('#high-scores-overlay')).toBe(true);
    });

    test('Bug/Gap: High Score List Size Limit Exceeded', async ({ page }) => {
      // Arcade games generally have a high score limit (e.g. 10 entries).
      await page.evaluate(() => {
        for (let i = 1; i <= 15; i++) {
          window.__GAME__.saveHighScore(`P${i}`, 100 * i);
        }
      });

      await page.click('#btn-high-scores');
      const scoreCount = await page.evaluate(() => {
        return document.querySelectorAll('#high-scores-list .high-score-item').length;
      });

      // Exposes bug: There is no limit capped on the high score list size.
      console.log(`Current high score list size: ${scoreCount}`);
      expect(scoreCount).toBeLessThanOrEqual(10);
    });
  });

  test.describe('Multiplayer Networking & WebRTC Signaling Gaps', () => {
    test('Bug/Gap: Connection Drop via ICE State Change', async ({ page }) => {
      // Host a game to initialize PeerConnection
      await page.click('#btn-host-game');

      // Verify connectionState starts as connecting or disconnected
      const initialConnState = await page.evaluate(() => window.__GAME__.pcm.connectionState);
      expect(initialConnState).toBe('connecting');

      // Simulate a connection drop/failure by setting iceConnectionState to failed
      await page.evaluate(() => {
        const pcm = window.__GAME__.pcm;
        Object.defineProperty(pcm.pc, 'iceConnectionState', {
          get: () => 'failed',
          configurable: true
        });
        if (typeof pcm.pc.oniceconnectionstatechange === 'function') {
          pcm.pc.oniceconnectionstatechange();
        }
      });

      // Verify that the connection-lost-overlay is shown
      await page.waitForSelector('#connection-lost-overlay', { state: 'visible', timeout: 2000 });
      expect(await page.isVisible('#connection-lost-overlay')).toBe(true);
    });

    test('Bug/Gap: Accept Offer signaling failure handles error silently in UI', async ({ page }) => {
      // Host a game
      await page.click('#btn-host-game');

      // Put invalid SDP in the signaling input
      await page.fill('#signaling-input', 'INVALID OFFER SDP');

      // Click Accept Client which will fail to accept the invalid offer SDP
      await page.click('#btn-accept-client');

      // Give it time to catch the reject
      await page.waitForTimeout(500);

      // Verify that the SDP failed to parse, but no feedback is provided in the UI
      const overlayVisible = await page.isVisible('#host-game-overlay');
      expect(overlayVisible).toBe(true);
    });
  });

  test.describe('UI & Victory Overlay Gaps', () => {
    test('Bug/Gap: Victory Screen Visual Overlay Conflict', async ({ page }) => {
      await page.click('#btn-single-player');

      // Advance through all stages to trigger victory overlay
      await page.evaluate(() => {
        window.__GAME__.stageManager.currentStage = 1;
        window.__GAME__.enemies.forEach(e => e.isDead = true);
        window.__GAME__.checkStageClear();
      });
      await page.waitForTimeout(500);

      await page.evaluate(() => {
        window.__GAME__.stageManager.currentStage = 2;
        window.__GAME__.enemies.forEach(e => e.isDead = true);
        window.__GAME__.checkStageClear();
      });
      await page.waitForTimeout(500);

      await page.evaluate(() => {
        window.__GAME__.stageManager.currentStage = 3;
        window.__GAME__.enemies.forEach(e => e.isDead = true);
        window.__GAME__.checkStageClear();
      });

      // Wait for victory overlay to display
      await page.waitForSelector('#game-completed-overlay', { state: 'visible', timeout: 5000 });

      // Check if both victory AND game-over overlays are displayed at the same time
      const compOverlayDisp = await page.evaluate(() => {
        const el = document.getElementById('game-completed-overlay');
        return el ? window.getComputedStyle(el).display : 'none';
      });

      const gameOverOverlayDisp = await page.evaluate(() => {
        const el = document.getElementById('game-over-overlay');
        return el ? window.getComputedStyle(el).display : 'none';
      });

      console.log(`game-completed-overlay display: ${compOverlayDisp}`);
      console.log(`game-over-overlay display: ${gameOverOverlayDisp}`);

      // Exposes Bug: Both overlays display: flex simultaneously.
      expect(gameOverOverlayDisp).not.toBe('flex');
    });
  });

  test.describe('Audio Manager Muted Performance Overhead', () => {
    test('Bug/Gap: Synthesizer loop continues running when muted', async ({ page }) => {
      await page.click('#btn-single-player');
      
      // Mute the game
      await page.click('#btn-mute-toggle');
      const isMuted = await page.evaluate(() => window.__GAME__.audioManager.isMuted);
      expect(isMuted).toBe(true);

      const isBgmPlaying = await page.evaluate(() => window.__GAME__.audioManager.bgMusicPlaying);
      expect(isBgmPlaying).toBe(false);
    });
  });

  test.describe('Audio Manager - Rapid Muting & Async State Changes', () => {
    test('Bug/Gap: Play/Stop BGM race condition', async ({ page }) => {
      await page.click('#btn-single-player');
      await page.evaluate(async () => {
        const audio = window.__GAME__.audioManager;
        
        // 1. Force state to suspended temporarily
        let localState = 'suspended';
        Object.defineProperty(audio.ctx, 'state', {
          get: () => localState,
          configurable: true
        });

        // Mock resume to change localState to 'running' on resolution
        audio.ctx.resume = async function() {
          localState = 'running';
          return Promise.resolve();
        };

        // 2. Trigger playMusic which schedules startBGM
        audio.playMusic();

        // 3. Immediately stop the music BGM before the promise resolves
        audio.stopBGM();

        // 4. Wait for promise microtask queue to process
        await new Promise(resolve => setTimeout(resolve, 50));
      });

      const bgMusicPlaying = await page.evaluate(() => window.__GAME__.audioManager.bgMusicPlaying);
      
      // Expected behavior: BGM should NOT be playing after stopBGM was called.
      // Exposes Bug: The promise resolves and starts the BGM anyway!
      expect(bgMusicPlaying).toBe(false);
    });

    test('Bug/Gap: Rapid muting/unmuting does not cause audio state inconsistency', async ({ page }) => {
      await page.click('#btn-single-player');
      await page.evaluate(() => {
        const audio = window.__GAME__.audioManager;
        for (let i = 0; i < 50; i++) {
          audio.toggleMute();
        }
      });

      const isMuted = await page.evaluate(() => window.__GAME__.audioManager.isMuted);
      const masterGainValue = await page.evaluate(() => window.__GAME__.audioManager.masterGain.gain.value);

      // Verify that muted state matches the masterGain volume value
      if (isMuted) {
        expect(masterGainValue).toBe(0.0);
      } else {
        expect(masterGainValue).toBe(1.0);
      }
    });
  });

  test.describe('Multiplayer Mode - Stage Transition Race Conditions', () => {
    test('Bug/Gap: Multiplayer client_ready stage bypass race condition', async ({ page }) => {
      await page.evaluate(() => {
        window.__GAME__.enableMultiplayer('host');
      });

      const stageBefore = await page.evaluate(() => window.__GAME__.stageManager.currentStage);
      expect(stageBefore).toBe(1);

      // Simulate client sending client_ready message before level is cleared
      await page.evaluate(() => {
        window.__GAME__.syncManager.processMessage({ type: 'client_ready' });
      });

      const stageAfter = await page.evaluate(() => window.__GAME__.stageManager.currentStage);
      
      // Expected behavior: Host should NOT transition to the next stage since enemies are alive.
      // Exposes Bug: Host transitions to stage 2 immediately on client_ready without checks.
      expect(stageAfter).toBe(1);
    });

    test('Bug/Gap: Client stage_clear message on playing state forces transition', async ({ page }) => {
      await page.evaluate(() => {
        window.__GAME__.enableMultiplayer('client');
      });

      expect(await page.evaluate(() => window.__GAME__.stageManager.currentStage)).toBe(1);

      // Simulate first stage_clear message
      await page.evaluate(() => {
        window.__GAME__.syncManager.processMessage({ type: 'stage_clear' });
      });

      // Wait for transition to Stage 2
      await page.waitForTimeout(2000);
      expect(await page.evaluate(() => window.__GAME__.stageManager.currentStage)).toBe(2);
      expect(await page.evaluate(() => window.__GAME__.stageState)).toBe('playing');

      // Simulate another (delayed/stray) stage_clear message while playing Stage 2
      await page.evaluate(() => {
        window.__GAME__.syncManager.processMessage({ type: 'stage_clear' });
      });

      await page.waitForTimeout(2000);

      // Expected behavior: Client should NOT transition to Stage 3 because Stage 2 was not cleared.
      // Exposes Bug: Client transitions to Stage 3 immediately!
      const currentStage = await page.evaluate(() => window.__GAME__.stageManager.currentStage);
      expect(currentStage).toBe(2);
    });
  });

  test.describe('Enemy Patrolling Physics', () => {
    test('Bug/Gap: Enemy stuck in high-frequency jitter loop on 0.7 width platforms', async ({ page }) => {
      await page.click('#btn-single-player');

      // Spawn an enemy on a custom narrow platform of width 0.7
      await page.evaluate(() => {
        const game = window.__GAME__;
        
        const customPlat = {
          x: 16,
          y: 5,
          width: 0.7,
          height: 0.5,
          depth: 2,
          isPassThrough: false,
          mesh: null
        };
        game.stageManager.platforms = [customPlat];
        
        game.enemies.forEach(e => e.destroy());
        const enemy = new game.enemies[0].constructor(16, 5.25, 1.5, 0, window.__THREE_APP__.scene);
        game.enemies = [enemy];
      });

      // Run physics simulation for 1 second
      await page.waitForTimeout(1000);

      const jitterCount = await page.evaluate(() => window.__GAME__.enemies[0].jitterCount || 0);
      console.log(`Enemy jitter count on 0.7 width platform: ${jitterCount}`);

      // Expected behavior: Enemy should not jitter rapidly; it should walk off or turn normally.
      // Exposes Bug: Enemy jitters back and forth endlessly because turnCooldown (0.1s) and speed match perfectly.
      expect(jitterCount).toBeLessThan(5);
    });
  });

  test.describe('Particle & Pop Effects', () => {
    test('Bug/Gap: Bubble natural expiration does not trigger pop particle effects', async ({ page }) => {
      await page.click('#btn-single-player');

      await page.evaluate(() => {
        const game = window.__GAME__;
        game.spawnBubbleAt(16, 9);
      });

      const bubbleCountBefore = await page.evaluate(() => window.__GAME__.bubbles.length);
      expect(bubbleCountBefore).toBe(1);

      // Force bubble expiration
      await page.evaluate(() => {
        const game = window.__GAME__;
        game.bubbles[0].age = 5.0;
      });

      await page.waitForTimeout(100);

      const bubbleCountAfter = await page.evaluate(() => window.__GAME__.bubbles.length);
      expect(bubbleCountAfter).toBe(0);

      // Verify that bubble pop particles were added to the Three.js scene (SphereGeometry with radius 0.06)
      const particleCount = await page.evaluate(() => {
        const scene = window.__THREE_APP__.scene;
        let count = 0;
        scene.traverse(child => {
          if (child.isMesh && child.geometry && child.geometry.parameters && child.geometry.parameters.radius === 0.06) {
            count++;
          }
        });
        return count;
      });
      console.log(`Particles spawned on bubble expiration: ${particleCount}`);

      // Expected behavior: Pop particles should spawn when bubble naturally expires.
      // Exposes Bug: No particles are spawned on natural expiration!
      expect(particleCount).toBeGreaterThan(0);
    });

    test('Bug/Gap: Pop effects trigger correctly during bubble chain reaction', async ({ page }) => {
      await page.click('#btn-single-player');

      await page.evaluate(() => {
        const game = window.__GAME__;
        const b1 = game.spawnBubbleAt(16, 9);
        b1.isTrapped = true;
        const b2 = game.spawnBubbleAt(16.5, 9);
        b2.isTrapped = true;
        const b3 = game.spawnBubbleAt(17, 9);
        b3.isTrapped = true;
      });

      // Pop the first bubble
      await page.evaluate(() => {
        const game = window.__GAME__;
        game.popBubble(game.bubbles[0]);
      });

      await page.waitForTimeout(100);

      const bubbleCount = await page.evaluate(() => window.__GAME__.bubbles.length);
      expect(bubbleCount).toBe(0);

      // Count particle meshes in the Three.js scene (SphereGeometry with radius 0.06)
      const particleCount = await page.evaluate(() => {
        const scene = window.__THREE_APP__.scene;
        let count = 0;
        scene.traverse(child => {
          if (child.isMesh && child.geometry && child.geometry.parameters && child.geometry.parameters.radius === 0.06) {
            count++;
          }
        });
        return count;
      });
      console.log(`Particles spawned during chain reaction: ${particleCount}`);
      
      // Verification: 3 bubbles popped in chain reaction should trigger 3 sets of pop particles
      expect(particleCount).toBeGreaterThanOrEqual(36);
    });
  });
});
