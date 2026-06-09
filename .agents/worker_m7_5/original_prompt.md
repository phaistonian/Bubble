## 2026-06-09T01:32:28Z

You are worker_m7_5, a versatile worker agent.
Your workspace directory is /Users/gp/www/Bubble.
Your working directory is /Users/gp/www/Bubble/.agents/worker_m7_5.

Your task is to fix the failing E2E tests by modifying the code and the test files, ensuring 100% pass rate.

Tasks:

1. Edit `/Users/gp/www/Bubble/index.html`:
- Move the `#btn-mute-toggle` button out of `#main-menu-overlay` div, and place it directly under `#ui-container` with style `position: absolute; bottom: 20px; right: 20px; z-index: 200; margin: 0;`.
- Move the `#btn-play-offline` button from `#host-game-overlay` into `#connection-lost-overlay`.

2. Edit `/Users/gp/www/Bubble/src/game/AudioManager.js`:
- In the constructor, define `this.fanfarePlaying = false;`.
- Change `this.fanfare = { playing: () => false };` to `this.fanfare = { playing: () => this.fanfarePlaying };`.

3. Edit `/Users/gp/www/Bubble/tests/e2e/ui_audio.test.js`:
- In `beforeEach` (around line 4), register a Playwright page init script via `await page.addInitScript(...)` to mock `AudioContext.prototype.state`, `resume`, and `suspend` as described below to bypass headless audio limitations:
```javascript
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
```
- In `T2_UI_02: LocalStorage Quota Exceeded`, replace the body of the test (which fills localStorage with 10MB) with:
```javascript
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
```

4. Edit `/Users/gp/www/Bubble/tests/e2e/movement.test.js`:
- Replace all static `await page.waitForTimeout(...)` calls in movement tests with dynamic `waitForFunction` polling:
  - `T1_MOVE_01`: use `await page.waitForFunction((oldX) => window.__GAME__.player.x > oldX, initialX, { timeout: 2000 });` and `await page.waitForFunction((oldX) => window.__GAME__.player.x < oldX, afterRightX, { timeout: 2000 });`
  - `T1_MOVE_02`: wait for peak jump height `await page.waitForFunction((oldY) => window.__GAME__.player.y > oldY, initialY, { timeout: 2000 });`, then wait for landing `await page.waitForFunction((oldY) => Math.abs(window.__GAME__.player.y - oldY) < 0.1 && window.__GAME__.player.vy === 0, initialY, { timeout: 5000 });`
  - `T1_MOVE_03`: wait for platform drop `await page.waitForFunction((oldY) => window.__GAME__.player.y < oldY, initialY, { timeout: 2000 });`
  - `T1_MOVE_04`: wait for wrap left `await page.waitForFunction(() => window.__GAME__.player.x < 5, { timeout: 2000 });`
  - `T1_MOVE_05`: wait for wrap top `await page.waitForFunction(() => window.__GAME__.player.y > window.__GAME__.world.height - 5, { timeout: 2000 });`
  - `T2_MOVE_01`: wait for landing `await page.waitForFunction(() => window.__GAME__.player.isGrounded === true && window.__GAME__.player.vy === 0, { timeout: 2000 });`
  - `T2_MOVE_03`: wait for wrap-around boundary condition `await page.waitForFunction(() => { const x = window.__GAME__.player.x; const width = window.__GAME__.world.width; return x >= 0 && x < width; }, { timeout: 2000 });`
  - `T2_MOVE_04`: wait for wrap top `await page.waitForFunction(() => window.__GAME__.player.y > window.__GAME__.world.height - 5, { timeout: 2000 });`

5. Edit `/Users/gp/www/Bubble/tests/e2e/bubbles.test.js`:
- `T1_BUB_02`: wait for `await page.waitForFunction((origX) => { const bubble = window.__GAME__.bubbles[0]; return bubble && Math.abs(bubble.x - origX) > 0.1; }, startX, { timeout: 2000 });`
- `T1_BUB_03`: wait for float upward `await page.waitForFunction((sY) => { const bubble = window.__GAME__.bubbles[0]; return bubble && bubble.y > sY + 1.0; }, startY, { timeout: 3000 });`
- `T1_BUB_04`: wait for bubble expiration array to empty `await page.waitForFunction(() => window.__GAME__.bubbles.length === 0, { timeout: 8000 });`

6. Edit `/Users/gp/www/Bubble/tests/e2e/enemies.test.js`:
- `T1_ENE_01`: replace `waitForTimeout` with `await page.waitForFunction((oldX) => window.__GAME__.enemies[0].x !== oldX, startX, { timeout: 3000 });` and similarly for `midX`.
- `T1_ENE_02`: wait for `await page.waitForFunction(() => window.__GAME__.enemies[0].vx > 0, { timeout: 2000 });`

7. Edit `/Users/gp/www/Bubble/tests/e2e/combinations.test.js`:
- Inject the same AudioContext mock init script in `beforeEach`.
- For WebRTC connect tests (`T3_COMB_01`, `T3_COMB_04`, `T3_COMB_06`), wait for SDP offer and answer generation:
  - After `await clientPage.click('#btn-connect');`, add:
    `await clientPage.waitForFunction(() => window.__GAME__.multiplayer.localOffer !== '');`
  - After `await page.click('#btn-accept-client');`, add:
    `await page.waitForFunction(() => window.__GAME__.multiplayer.localAnswer !== '');`
- `T3_COMB_02`: wait for trap `await page.waitForFunction(() => window.__GAME__.enemies[0].isTrapped === true, { timeout: 2000 });`
- `T3_COMB_05`: change `waitForTimeout(2000)` to `await page.waitForFunction(() => window.__GAME__.audioManager.bgMusic.playing() === true, { timeout: 5000 });`
- `T3_COMB_07`: wait for player to wrap to top before shooting:
  `await page.waitForFunction(() => window.__GAME__.player.y > window.__GAME__.world.height - 2, { timeout: 2000 });` before shooting.
- `T3_COMB_08`: wait for death sound `await page.waitForFunction(() => window.__SOUNDS__.includes('death'), { timeout: 2000 });`
- `T3_COMB_09`: wait for stage transition `await page.waitForFunction(() => window.__GAME__.stageManager.currentStage === 2, { timeout: 5000 });`

8. Edit `/Users/gp/www/Bubble/tests/e2e/scenarios.test.js`:
- Inject the same AudioContext mock init script in `beforeEach`.
- For WebRTC connect tests (`T4_SCEN_02`, `T4_SCEN_03`, `T4_SCEN_06`, `T4_SCEN_07`), wait for SDP offer/answer generation:
  - After `await clientPage.click('#btn-connect');`, add:
    `await clientPage.waitForFunction(() => window.__GAME__.multiplayer.localOffer !== '');`
  - After `await page.click('#btn-accept-client');`, add:
    `await page.waitForFunction(() => window.__GAME__.multiplayer.localAnswer !== '');`
- `T4_SCEN_01`: replace `waitForTimeout(2000)` with `await page.waitForFunction(() => window.__GAME__.stageManager.currentStage === 2, { timeout: 5000 });` for Stage 2, `currentStage === 3` for Stage 3, and wait for victory overlay: `await page.waitForFunction(() => { const overlay = document.getElementById('game-completed-overlay'); return overlay && overlay.style.display === 'flex'; }, { timeout: 5000 });`
- `T4_SCEN_02`: wait for stage 2 transition using `waitForFunction` on stage manager, and wait for client to receive connection lost overlay.
- `T4_SCEN_03`: use active ticking sleep for the 100ms wait: `await clientPage.waitForFunction((st) => Date.now() - st >= 100, Date.now(), { timeout: 1000 }).catch(() => {});`, and use `waitForFunction` to wait for remote Player position to sync to 30.
- `T4_SCEN_06`: wait for connection lost overlay visibility using `waitForFunction`.
- `T4_SCEN_07`: wait for fruit count to become > 0, then after collision wait for fruit count to become 0.

9. Build and run tests:
- Build: `node node_modules/vite/bin/vite.js build`
- Run Playwright: `node node_modules/@playwright/test/cli.js test`
- Ensure 100% of all E2E tests pass.

Write your handoff report to `/Users/gp/www/Bubble/.agents/worker_m7_5/handoff.md` and message back to me.
