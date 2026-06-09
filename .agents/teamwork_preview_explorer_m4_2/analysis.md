# Milestone 4 Analysis Report — Trapping & Scoring

## Executive Summary
This report details the current implementation status of Milestone 4 (Trapping & Scoring) for Bubble Bobble 3D. The investigation indicates that the gameplay mechanics, state updates, fruit spawning, stage progression, and high score persistence required for Milestone 4 are **functionally complete** and align with E2E test assertions. However, there are significant **architectural discrepancies** between the actual file layout and the layout defined in `PROJECT.md`. Specifically, the game loop (`Engine.js`), UI DOM management (`UIController.js`), and high-score storage wrapper (`Storage.js`) do not exist as independent modules; their logic is merged directly into `src/main.js`.

---

## 1. Feature-by-Feature State Analysis

### A. Bubble Trapping and Pop Collisions
* **How Trapping Works**: 
  - Firing bubbles are managed in the `animate()` loop in `src/main.js`.
  - On each tick, active, non-trapped bubbles check for AABB overlaps with active, non-trapped enemies:
    ```javascript
    if (Math.abs(b.x - enemy.x) < 0.8 && Math.abs(b.y - enemy.y) < 0.8)
    ```
  - Upon collision, both the bubble and enemy state variables (`isTrapped`, `trappedByBubble`) are set to `true`, and the enemy's coordinates are locked to the bubble's position.
* **How Popping Works**:
  - The `animate()` loop verifies if the player intersects with a trapped bubble:
    ```javascript
    const inside = Math.abs(p.x - b.x) < 0.8 && b.y >= p.y && b.y <= p.y + p.height;
    ```
  - When true, it triggers `window.__GAME__.popBubble(b)`.
  - **Bubble Chain Popping**: `popBubble` employs a queue-based search to pop all overlapping bubbles within a distance of `1.5` units, applying wrap-around adjustments (32x18 coordinate wrapping) to compute distances.
  - **Lifetime Expiry**: If a trapped bubble is not popped within 5 seconds (`age >= 5.0`), it is destroyed, and the trapped enemy is released and enters an enraged state (`isAngry = true`).

### B. Scoring and Collectibles (Fruits)
* **Score Increments**: 
  - Popping a single bubble yields `100` points. Popping multiple bubbles in a chain increases the base points to `1000` and applies a multiplier equal to the number of popped bubbles (e.g. 2 bubbles popped together gives `2000` points).
* **Fruit Spawning**:
  - Trapped enemies pop to spawn fruits via `spawnFruitAt(x, y, value)`.
  - Coordinates wrap around `worldWidth = 32` horizontally if they spawn at wrap edges.
  - Three types of fruits are visually modeled (using Three.js primitives in `src/game/Collectible.js`):
    - **Green Melon** (`value >= 800`): Sphere body with dark green stripes.
    - **Orange Cherry** (`300 <= value < 800`): Dual orange spheres with green stems.
    - **Red Apple** (`value < 300`): Red sphere with brown stem and green leaf.
* **Fruit Platform Fall-Through and Collision**:
  - In `animate()`, fruits fall vertically at `10` units/sec unless they hit a platform.
  - If `platform.isPassThrough` is true, the landing check is skipped, allowing the fruit to fall through to `y = 0.5`.
  - If the platform is solid, the fruit is halted and positioned at `platform.y + platform.height / 2`.
  - Player-fruit collection (`checkFruitCollisions()`) is active during transition animations, ensuring the player can collect fruits even after a stage is cleared.

### C. Stage Transitions and Progression
* **Clear Detection**:
  - When all enemies are dead, `checkStageClear()` sets the stage state to `level cleared`, wipes active bubbles, and registers a `setTimeout` of 1800ms to transition to the next level.
* **Layout Loading**:
  - `StageManager.loadLayout()` clears the current stage platforms and spawns new ones from predefined stage layouts (Stages 1, 2, and 3).
  - If a malformed layout (missing player spawn) is loaded, it logs a console warning and defaults the player spawn to `(0, 0, 0)`.
* **State Resets**:
  - Upon entering a new stage, the player's positions and velocities are reset (`vx = 0, vy = 0`), active bubbles/fruits are cleaned, and enemies are re-instantiated.
* **Simultaneous Clear & Death**:
  - Checked on the same tick. If player lives drop to 0, `updateGameState()` immediately flags the game over screen, prioritizing death over stage clears.
* **Coop / Multiplayer Transition Pause**:
  - Under `multiplayer_host` mode, clearing the stage sets `waitingForClientReady = true` and halts automatic layout progression until the client signals ready.

### D. High Scores Persistence & LocalStorage
* **High Score Storage**:
  - Scores are persisted under the key `bubble_high_scores` as a JSON array of `{ name, score }` objects.
* **Sanitization and Name Handling**:
  - The player's name input is HTML-escaped/sanitized and truncated to 3 characters:
    ```javascript
    const sanitized = (name || 'AAA').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').substring(0, 3).toUpperCase();
    ```
* **Quota Exceeded Fallback**:
  - If `localStorage` is full, `saveHighScore` falls back to storing the record in a temporary array `window.__GAME__.highScoresTempMemory`.
* **Rendering & Tie-Breaker**:
  - High scores are displayed in descending order. A stable sort ensures that equal scores maintain chronological insertion order (tie-breaker verification).

---

## 2. Gaps and Layout Violations

We have identified several discrepancies between the codebase status and the structure outlined in `PROJECT.md`:

| Expected File Path | Current State | Notes |
|--------------------|---------------|-------|
| `src/game/Engine.js` | **Missing** | The game loop is directly defined as `animate()` in `src/main.js`. |
| `src/ui/UIController.js` | **Missing** | DOM overlays, menus, buttons, and HUD management are defined in `src/main.js`. |
| `src/ui/Storage.js` | **Missing** | LocalStorage API operations and fallback high score structures are handled inside `src/main.js` functions. |

---

## 3. Recommended Implementation Strategy

To successfully complete Milestone 4 and align with layout compliance, we recommend the following refactoring steps:

1. **Extract high score storage into `src/ui/Storage.js`**:
   - Create the `Storage` class or module to encapsulate all `localStorage` reads, writes, error catching (quota exceeded), and descending stable-sort ranking logic.
   - Expose clean wrapper functions: `getScores()`, `saveScore(name, score)`.

2. **Extract HUD and screen overlays into `src/ui/UIController.js`**:
   - Create a `UIController` class to manage overlays (Victory, Game Over, High Scores lists).
   - Relocate the DOM event listeners and menu transition states from `src/main.js`.
   - Implement `updateHUD(stage, score, lives)` and `renderHighScores(scores)` inside this module.

3. **Separate game loop into `src/game/Engine.js`**:
   - Relocate `requestAnimationFrame` (`animate`), the main update loop, control handlers, and system triggers (collision updates, ticks, timer) into an `Engine` orchestrator class.
   - Keep `src/main.js` clean, serving only as the entry point that instantiates the `Engine` and visual canvas components.

4. **Integration and Verification**:
   - Import the newly created modules back into `src/main.js` (or `src/game/Engine.js`).
   - Run the E2E verification tests (`tests/e2e/scoring.test.js` and `tests/e2e/stages.test.js`) to guarantee that all exposed global interfaces (`window.__GAME__`) remain intact and function correctly.
