# Instructions for Worker 6

You must resolve the findings identified by Reviewer 10 regarding the E2E multiplayer test suite and game API definition.

## Required Tasks

### 1. Expose `animate` on `gameAPI` in `src/game/Engine.js`
In `src/game/Engine.js` inside `setupGlobalGameState()`, expose the `animate` method on the `gameAPI` object:
```javascript
            _setupRemotePlayer: () => self.setupRemotePlayer(),
            animate: () => self.animate()
```
This ensures the E2E test has access to run frames manually.

### 2. Fix assertion math in test `T2_NET_08` in `tests/e2e/multiplayer.test.js`
In `tests/e2e/multiplayer.test.js` under `T2_NET_08: Delta-time Lerping Math Integration`, the mocked clock returns `1/30` (~0.0333). However, the engine clamps `deltaTime` to `0.03` max, which results in a value of `3.2972` instead of `3.6`.
To fix this and represent a standard 60 FPS update:
- Change the mocked clock `getDelta` return value to `1 / 60` (which is under the 0.03 limit).
- Update the assertion to expect `2.0` instead of `3.6`.

Example updated test:
```javascript
    test('T2_NET_08: Delta-time Lerping Math Integration', async ({ page }) => {
      await page.goto('/');
      await page.waitForFunction(() => typeof window.__GAME__ !== 'undefined');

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

        window.__GAME__.clock.getDelta = () => 1 / 60; // 60 FPS
        
        const originalRAF = window.requestAnimationFrame;
        window.requestAnimationFrame = () => {};

        window.__GAME__.animate();

        window.requestAnimationFrame = originalRAF;

        return window.__GAME__.remotePlayer.x;
      });

      expect(lerpApplied).toBeCloseTo(2.0, 2);
    });
```

---

## Verifying
Run the full test suite using:
`npx playwright test tests/e2e/multiplayer.test.js`

Make sure all tests pass.

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A Forensic Auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

## 2026-06-08T19:43:58Z
Fix the missing animate method on gameAPI in `src/game/Engine.js` and correct the delta-time lerping math integration test `T2_NET_08` in `tests/e2e/multiplayer.test.js`. Follow the instructions at `/Users/gp/www/Bubble/.agents/worker_m5_6/original_prompt.md`.
MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A Forensic Auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.
