import { test, expect } from '@playwright/test';

test.describe('Intro UI, Audio & High Scores Tests', () => {
  test.beforeEach(async ({ page }) => {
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

    test('T1_UI_01: Start Menu Navigation', async ({ page }) => {
      await page.click('#btn-high-scores');
      expect(await page.isVisible('#high-scores-overlay')).toBe(true);

      await page.click('#btn-scores-back');
      expect(await page.isVisible('#high-scores-overlay')).toBe(false);

      await page.click('#btn-host-game');
      expect(await page.isVisible('#host-game-overlay')).toBe(true);
    });

    test('T1_UI_02: Audio Autoplay and Loop', async ({ page }) => {
      await page.click('#btn-single-player');
      
      const audioContextState = await page.evaluate(() => window.__GAME__.audioManager.context.state);
      const isLoopPlaying = await page.evaluate(() => window.__GAME__.audioManager.bgMusic.playing());
      
      expect(audioContextState).toBe('running');
      expect(isLoopPlaying).toBe(true);
    });

    test('T1_UI_03: Mute Toggle', async ({ page }) => {
      await page.click('#btn-single-player');
      await page.click('#btn-mute-toggle');

      const isMuted = await page.evaluate(() => window.__GAME__.audioManager.isMuted);
      const volume = await page.evaluate(() => window.__GAME__.audioManager.getVolume());
      expect(isMuted).toBe(true);
      expect(volume).toBe(0);
    });

    test('T1_UI_04: LocalStorage Score Persistence', async ({ page }) => {
      const sampleScores = [
        { name: 'AAA', score: 12000 },
        { name: 'BBB', score: 8000 }
      ];
      await page.evaluate((scores) => {
        localStorage.setItem('bubble_high_scores', JSON.stringify(scores));
      }, sampleScores);

      await page.reload();
      await page.waitForFunction(() => typeof window.__GAME__ !== 'undefined');

      await page.click('#btn-high-scores');
      const text = await page.textContent('#high-scores-list');
      expect(text).toContain('AAA');
      expect(text).toContain('12000');
      expect(text).toContain('BBB');
      expect(text).toContain('8000');
    });

    test('T1_UI_05: High Score Entry UI', async ({ page }) => {
      await page.evaluate(() => {
        window.__GAME__.score = 15000;
        window.__GAME__.triggerGameOver();
      });

      await page.fill('#score-name-input', 'BUB');
      await page.click('#btn-score-submit');

      const listText = await page.textContent('#high-scores-list');
      expect(listText).toContain('BUB');
      expect(listText).toContain('15000');
    });

    test('T2_UI_01: Extreme Name Inputs', async ({ page }) => {
      await page.evaluate(() => {
        window.__GAME__.score = 20000;
        window.__GAME__.triggerGameOver();
      });

      const longXSSName = '<script>alert(1)</script>EXTREME_LONG_NAME';
      await page.fill('#score-name-input', longXSSName);
      await page.click('#btn-score-submit');

      const listText = await page.textContent('#high-scores-list');
      // Should be sanitized/escaped and truncated to 3 characters
      expect(listText).not.toContain('<script>');
      expect(listText).toContain('20000');
    });

    test('T2_UI_02: LocalStorage Quota Exceeded', async ({ page }) => {
      await page.evaluate(() => {
        // Mock localStorage.setItem to throw QuotaExceededError
        localStorage.setItem = () => {
          throw new DOMException('Mocked quota exceeded', 'QuotaExceededError');
        };
        window.__GAME__.score = 9999;
        window.__GAME__.saveHighScore('AAA');
      });
      const hasSavedInTemp = await page.evaluate(() => window.__GAME__.highScoresTempMemory.some(s => s.score === 9999));
      expect(hasSavedInTemp).toBe(true);
    });

    test('T2_UI_03: Audio Context Blocked', async ({ page }) => {
      await page.evaluate(() => {
        // Mock blocked audio state
        window.__GAME__.audioManager.mockBlockedAutoplay();
        window.__GAME__.startGame();
      });

      const state = await page.evaluate(() => window.__GAME__.audioManager.context.state);
      expect(state).toBe('suspended');
      
      const frameRate = await page.evaluate(() => window.__GAME__.fps);
      expect(frameRate).toBeGreaterThan(45);
    });

    test('T2_UI_04: Rapid Mute Toggling', async ({ page }) => {
      await page.click('#btn-single-player');
      for (let i = 0; i < 20; i++) {
        await page.click('#btn-mute-toggle');
      }

      const isMuted = await page.evaluate(() => window.__GAME__.audioManager.isMuted);
      // Even number of clicks on muted initial toggling should return back to original state
      expect(isMuted).toBe(false);
    });

    test('T2_UI_05: Scoring Tie-Breaker', async ({ page }) => {
      await page.evaluate(() => {
        localStorage.clear();
        window.__GAME__.saveHighScore('AAA', 10000);
        window.__GAME__.saveHighScore('BBB', 10000);
      });

      await page.click('#btn-high-scores');
      const order = await page.evaluate(() => {
        const items = Array.from(document.querySelectorAll('.high-score-item'));
        return items.map(el => el.querySelector('.score-name').textContent);
      });

      expect(order[0]).toBe('AAA');
      expect(order[1]).toBe('BBB');
    });
  });
});
