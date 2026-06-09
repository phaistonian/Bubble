# Handoff Report — Codebase Exploration for Milestone 4

This report details the investigation of the Bubble Bobble 3D codebase to identify implemented systems, skeleton/placeholder components, and locate precise modification paths for the Milestone 4 features.

---

## 1. Observation

### Code Layout and Structure Observations
1. **`src/game/Engine.js`** is completely missing.
   * Direct Search: A search using `find_by_name` with pattern `*Engine*` in `/Users/gp/www/Bubble` returned 0 matches.
   * Instead, the game initialization, orchestrator loop (`animate()`), controls update, and global `window.__GAME__` object are all embedded directly inside `src/main.js`.
2. **`src/ui/UIController.js` and `src/ui/Storage.js`** are completely missing.
   * Direct Search: A directory search of `src/` returned only `game/` subdirectory and `main.js`.
   * Instead, UI events and settings toggles are handled by `setupUINav` in `src/main.js` (lines 267-400), and high score persistence is written in `renderHighScores` and `saveHighScore` in `src/main.js` (lines 169-206, 616-628).

### Missing Features & DOM Bindings in Tests
1. **Single-Player Fallback Button (`#btn-play-offline`)**:
   * E2E Test `tests/e2e/combinations.test.js` (line 276) asserts:
     ```javascript
     await page.click('#btn-play-offline');
     ```
   * However, `index.html` (lines 130-136) only contains `#btn-accept-client` and `#btn-host-back` inside the Host overlay:
     ```html
     <!-- Host Game Overlay -->
     <div id="host-game-overlay" class="overlay" style="display: none;">
       <h2>Host Multiplayer Game</h2>
       <div style="font-size: 20px; margin: 15px 0;">Join Code: <span id="join-code-display" style="font-weight: bold; color: #10b981;">-</span></div>
       <button id="btn-accept-client" class="menu-btn ui-interactive">Accept Client</button>
       <button id="btn-host-back" class="menu-btn ui-interactive">Back</button>
     </div>
     ```
     No element with ID `btn-play-offline` exists in `index.html` or `src/main.js`.
2. **Missing `nextStage()` method on `StageManager`**:
   * E2E Test `tests/e2e/combinations.test.js` (lines 84-86) calls:
     ```javascript
     window.__GAME__.stageManager.nextStage(); // Stage 2
     ```
   * `src/game/StageManager.js` does not contain `nextStage` method; only `loadLayout`, `clearStage`, and `createCheckeredMaterial` are declared.
3. **Player Collision with Remote (`isCollidingWithRemote`)**:
   * E2E Test `tests/e2e/combinations.test.js` (line 56-57) asserts:
     ```javascript
     const hostCollided = await page.evaluate(() => window.__GAME__.player.isCollidingWithRemote);
     ```
   * In `src/game/Player.js` (line 22), this flag is declared but never updated in the physics engine:
     ```javascript
     this.isCollidingWithRemote = false;
     ```
4. **AudioManager interface stubs**:
   * `PROJECT.md` states:
     ```
     - playMusic(trackName): Starts loop background music.
     - stopMusic(): Stops playing music.
     - playSound(effectName): Plays a single sound effect (e.g. shoot, pop, jump).
     ```
   * In `src/game/AudioManager.js`, these methods do not exist. Instead, mock sub-structures `bgMusic` and `fanfare` are returned (lines 14-20):
     ```javascript
     this.bgMusic = {
         playing: () => this.bgMusicPlaying
     };
     this.fanfare = {
         playing: () => false
     };
     ```
     `onPlaySound()` is a stub with no implementation (lines 33-35).
   * E2E Test `tests/e2e/combinations.test.js` (lines 224-226) overrides it as `window.__GAME__.audioManager.onPlaySound` to record played sounds:
     ```javascript
     window.__GAME__.audioManager.onPlaySound = (name) => window.__SOUNDS__.push(name);
     ```

---

## 2. Logic Chain

1. **Architecture Deviation**: The layout rules in `PROJECT.md` require specific classes (`Engine.js`, `UIController.js`, `Storage.js`) to decouple core game loops, visual representation, and storage. Their complete absence means the code violates the visual/logical boundary rules, and all these concerns are mixed inside `src/main.js`.
2. **Milestone 4 Implementation Deficiencies**:
   * **Bubble Trapping**: The trapping flag `isTrapped` and coordinates pinning are mostly complete inside `src/main.js` (lines 839-845, 1081-1095) and `src/game/Enemy.js`, but missing encapsulation inside `Bubble.js`.
   * **Cascade Popping**: Implemented recursively using a BFS queue in `popBubble` (lines 667-713) inside `src/main.js` and includes horizontal/vertical wrap-around checks. However, players cannot trigger pop checks on untrapped bubbles.
   * **Fruit Spawning/Falling**: Fruit 3D primitives are implemented in `Collectible.js`. Falling and landing are written in `src/main.js` (lines 1149-1171). However, the fruit landing logic checks platforms inline instead of using the `Collectible` or `Physics` class, and does not check for vertical screen wrap-around when spawning/falling.
   * **Stage Progression & Victory/Game Over**:
     * Progression resets enemies to hardcoded spawn positions `(10,5)`, `(15,5)`, `(20,5)` across all stages instead of layout-specific positions.
     * `nextStage()` on `StageManager.js` is missing, causing Tier 3 test failures when called.
     * Multiplayer host-client transition coordination lacks a proper message listener to set `waitingForClientReady = false`.
   * **High Score Persistence**: Sanitization (line 617), stable descending sorting (line 184), and tie-breaking are correctly coded inline in `src/main.js`, but are not extracted to a separate `Storage.js` module.

---

## 3. Caveats

- **No test executions**: Because command executions were blocked/timed out during the read-only exploration phase, tests could not be run locally to verify failures.
- **Scope limitation**: Multiplayer state synchronization logic and WebRTC mocks in `tests/mocks/` were not fully traced, as WebRTC multiplayer is assigned to Milestone 5, though some of its stubs impact Milestone 4 tests (e.g. `waitingForClientReady`).

---

## 4. Conclusion

The codebase contains all core layout coordinates and basic Three.js setup, but lacks architectural separation (`Storage.js`, `UIController.js`, `Engine.js`) and critical E2E interface bindings (`nextStage()`, `#btn-play-offline`, `isCollidingWithRemote`, `playSound()`).

To complete Milestone 4, the following implementations must be completed by the next agent:

### 1. Refactor Code Layout
* Create `/src/ui/Storage.js` to handle `localStorage` loading/saving of high scores.
* Create `/src/ui/UIController.js` to handle menus overlay navigation, click events, and HUD updates.
* Create `/src/game/Engine.js` to contain the main loop (`animate`) and entity list updates (`updateEnemies`, etc.), clean up `src/main.js` to be an entry point.

### 2. Implement Missing Methods / Elements
* **`index.html`**: Add `<button id="btn-play-offline" class="menu-btn ui-interactive">Play Offline</button>` inside the host game overlay.
* **`src/game/StageManager.js`**: Add a `nextStage()` method:
  ```javascript
  nextStage() {
      this.currentStage++;
      if (this.currentStage > 3) {
          document.getElementById('game-completed-overlay').style.display = 'flex';
      } else {
          const layout = this.stageLayouts[this.currentStage];
          if (layout) {
              this.loadLayout(layout);
          }
      }
  }
  ```
* **`src/game/Player.js` and `src/game/Physics.js`**: Implement player-to-player collision detection inside the physics update. If Player 1 and Player 2 overlap, set `isCollidingWithRemote = true` on both players, else `false`.
* **`src/game/AudioManager.js`**: Implement `playSound(effectName)` and invoke it when a player shoots, lands, pops, jumps, or dies. Make sure to call `onPlaySound(effectName)` within `playSound` to satisfy the combination test suite.

---

## 5. Verification Method

1. **Verify UI/Storage layout and buttons**:
   * Inspect `index.html` to confirm `#btn-play-offline` is inside `<div id="host-game-overlay">`.
   * Open the browser and test high-score submission, menu navigation, and single-player fallback.
2. **Run E2E test commands**:
   * Run the full Playwright E2E suite to confirm test passes:
     ```bash
     npm run test:e2e
     ```
   * Run the custom runner test to verify Milestone 4 features:
     ```bash
     node tests/run-tests.js
     ```
