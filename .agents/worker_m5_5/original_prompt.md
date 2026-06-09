# Instructions for Worker 5

You must resolve the findings identified by Reviewer 8 regarding the WebRTC multiplayer synchronization logic and test suite.

## Required Tasks

### 1. Fix Gameplay Logic Regression in `src/game/Engine.js`
In `src/game/Engine.js:applyReceivedState`, when the host updates an enemy's state to not be trapped (`enemyData.isTrapped === false` or falsy), the client currently does:
```javascript
} else {
    enemy.trappedByBubble = null;
}
```
Modify this so that if `enemy.trappedByBubble` is set, we also set `enemy.trappedByBubble.isTrapped = false;` to reset the bubble's trapped status before clearing the reference.
```javascript
} else {
    if (enemy.trappedByBubble) {
        enemy.trappedByBubble.isTrapped = false;
    }
    enemy.trappedByBubble = null;
}
```

### 2. Fix E2E Test Flakiness in `T2_NET_06`
In `tests/e2e/multiplayer.test.js` under `T2_NET_06: Trapped Enemy Client Reference-linking`, replace `await page.waitForTimeout(100);` with:
```javascript
await clientPage.waitForFunction(() => {
  const enemy = window.__GAME__.enemies[0];
  const bubble = window.__GAME__.bubbles[0];
  return enemy && bubble && enemy.trappedByBubble === bubble && bubble.isTrapped === true;
});
```

### 3. Add Boundary Testing in `T2_NET_07`
In `tests/e2e/multiplayer.test.js` under `T2_NET_07: Remote Pop Bubble Matching Threshold`, add a boundary test to check that a bubble at distance > 12.0 is NOT matched/popped, but a bubble within 12.0 IS matched/popped.
For example:
- Spawn bubble at `(15, 5)`.
- Call `handleRemotePopBubble(28, 5)` (distance = 13.0).
- Assert bubble count is still 1.
- Call `handleRemotePopBubble(25, 5)` (distance = 10.0).
- Assert bubble count is 0.

### 4. Rewrite `T2_NET_08` to test real engine interpolation (Eliminate Facade Test)
In `tests/e2e/multiplayer.test.js`, replace the facade test `T2_NET_08` with a real integration test that mocks the game clock and asserts player position movement during `animate()`:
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

        window.__GAME__.clock.getDelta = () => 1 / 30; // 30 FPS
        
        const originalRAF = window.requestAnimationFrame;
        window.requestAnimationFrame = () => {};

        window.__GAME__.animate();

        window.requestAnimationFrame = originalRAF;

        return window.__GAME__.remotePlayer.x;
      });

      expect(lerpApplied).toBeCloseTo(3.6, 2);
    });
```

---

## Verifying
Run the full test suite using:
`npx playwright test tests/e2e/multiplayer.test.js`

Make sure all tests pass.

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A Forensic Auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

## 2026-06-08T19:36:36Z
Fix the gameplay logic regression in `src/game/Engine.js`, eliminate the facade test, fix test flakiness, and add boundary checks in `tests/e2e/multiplayer.test.js`. Follow the instructions at `/Users/gp/www/Bubble/.agents/worker_m5_5/original_prompt.md`.
MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A Forensic Auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.
