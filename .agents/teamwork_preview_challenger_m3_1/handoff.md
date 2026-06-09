# Handoff Report — Milestone 3 Verification

## 1. Observation

- **Solid Platform Collision Push-Out Teleportation**:
  - Exact file path: `src/main.js` (lines 903-909)
  - Code quote:
    ```javascript
    } else {
        // Solid Platform: ensure they are pushed out to the top of solid platforms when intersecting them from below (T2_ENE_01)
        if (enemy.y < platTop) {
            enemy.y = platTop;
            enemy.vy = 0;
            enemy.isGrounded = true;
        }
    }
    ```

- **Enemy Patrol Turn Cooldown**:
  - Exact file path: `src/main.js` (lines 928-941)
  - Code quote:
    ```javascript
    if (!enemy.turnCooldown || enemy.turnCooldown <= 0) {
        if (enemy.vx < 0 && (enemy.x - platLeft) < 0.35) {
            enemy.vx = baseSpeed;
            reversed = true;
        } else if (enemy.vx > 0 && (platRight - enemy.x) < 0.35) {
            enemy.vx = -baseSpeed;
            reversed = true;
        }

        if (reversed) {
            enemy.jitterCount = (enemy.jitterCount || 0) + 1;
            enemy.turnCooldown = 0.5; // Cooldown to avoid micro-platform jittering (T2_ENE_02)
        }
    }
    ```

- **Multiplayer State Desynchronization**:
  - Exact file path: `src/main.js` (lines 783-817, 1075-1087)
  - Code quote showing only player position and enemy coordinates are synchronized, with no client bubble/pop transmission channels:
    ```javascript
    if (window.__GAME__.mode === 'multiplayer_host' && window.__GAME__.multiplayer.connectionState === 'connected') {
        window.__GAME__.multiplayer.sendStateUpdate({
            x: player.x,
            y: player.y,
            enemies: window.__GAME__.enemies.map(e => ({ x: e.x, y: e.y, isDead: e.isDead, isTrapped: e.isTrapped }))
        });
    }
    ```

- **Post-Level-Clear Freeze**:
  - Exact file path: `src/main.js` (lines 967-1010)
  - Code quote showing player updates are only run when `stageState === 'playing'`, meaning the player is frozen during transitions:
    ```javascript
    if (window.__GAME__.stageState === 'playing') {
        const player = window.__GAME__.player;
        player.updateControls(keysPressed);
        player.update(deltaTime);
        ...
    ```

- **Memory Leak in Three.js Entities**:
  - Exact file paths: `src/game/Player.js` (lines 214-218), `src/game/Enemy.js` (lines 151-156), `src/game/StageManager.js` (lines 158-165)
  - Code quotes:
    - Player:
      ```javascript
      destroy() {
          if (this.scene && this.mesh) {
              this.scene.remove(this.mesh);
          }
      }
      ```
    - Enemy:
      ```javascript
      destroy() {
          if (this.scene && this.mesh) {
              this.scene.remove(this.mesh);
              this.mesh = null;
          }
      }
      ```
    - StageManager:
      ```javascript
      clearStage() {
          this.platforms.forEach(plat => {
              if (plat.mesh) {
                  this.scene.remove(plat.mesh);
              }
          });
          this.platforms = [];
      }
      ```

- **Test Infrastructure Permission Timeout**:
  - Observed a timeout when attempting to run Playwright E2E tests due to shell command permission prompts:
    `Encountered error in step execution: Permission prompt for action 'command' on target 'npx playwright test...' timed out waiting for user response.`

---

## 2. Logic Chain

1. **Warp-through Teleportation**: The enemy collision resolution block in `src/main.js` handles overlaps on solid platforms by tele-porting the enemy to `platTop` whenever `enemy.y < platTop`. If the enemy hits the bottom of a platform while jumping/walking up, its `enemy.y` is below `platTop`, so it instantly warps to the top instead of being blocked.
2. **AI Platform Fall-off**: When an enemy turns on a narrow platform, it sets `turnCooldown = 0.5`. Since traveling across a narrow platform (width $\le 1.7$ at normal speed, $\le 3.2$ at angry speed) takes less than 0.5 seconds, the enemy reaches the opposite edge while the cooldown is active. The edge check is skipped, causing the enemy to walk off the edge.
3. **Multiplayer Desynchronization**: Because the client cannot transmit bubble shooting or popping events back to the host, client interactions are never simulated by the host. The host continues to broadcast the old enemy state, which overrides the client's state and causes popped enemies to resurrect.
4. **Transition Collectible Lockout**: When the level is cleared, player movement is frozen. Fruits spawned from bubbles popped far away fall down, but the player cannot move to collect them before the stage manager loads the next level, resulting in lost score points.
5. **GPU Memory Leakage**: `THREE.WebGLRenderer` caches geometries and materials. Simply removing a mesh from a scene does not release these GPU caches. Since Player, Enemy, and platforms do not call `.dispose()` on their geometries and materials, repeated stage loads or game restarts leak GPU memory.

---

## 3. Caveats

- Playwright tests could not be run because the shell command execution timed out on user permission prompts.
- WebRTC latency behavior under poor network conditions was not verified dynamically.
- Performance profiling of Three.js draw calls was not executed.

---

## 4. Conclusion

The Milestone 3 implementation successfully adds custom visual dinosaur characters, Zen-Chan shapes, and bubble animations. However, it fails crucial adversarial challenges:
1. Enemies warp through solid platforms from below.
2. Enemies fall off narrow platforms due to global turn cooldown.
3. Multiplayer desynchronization occurs when clients interact with bubbles.
4. Distant fruits are uncollectible when level transitions freeze the player.
5. Geometries and materials leak on scene/level changes.

---

## 5. Verification Method

To verify these issues:
1. Inspect the codebase at the lines indicated in section 1.
2. If shell commands are available, E2E tests can be launched via:
   ```bash
   npx playwright test tests/e2e/bubbles.test.js tests/e2e/enemies.test.js tests/e2e/scoring.test.js
   ```
3. Observe that Playwright tests pass for some behaviors (like `T2_ENE_02`) only because the tests do not assert that the enemy stays on the platform, checking only that the jitter count is low.
