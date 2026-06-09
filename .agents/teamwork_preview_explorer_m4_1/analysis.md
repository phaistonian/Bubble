# Milestone 4: Trapping & Scoring Exploration and Analysis

This document outlines the current state, architectural layout, and gaps of the Trapping & Scoring requirements (Milestone 4) for Bubble Bobble 3D, based on a comprehensive investigation of the `/Users/gp/www/Bubble` codebase.

---

## 1. Executive Summary
- **Current Status**: The core gameplay mechanics, collision math, fruit spawning, score incrementing, stage transitions, and local storage persistence are already implemented inline inside `src/main.js` and supporting modules like `Bubble.js`, `Collectible.js`, `Enemy.js`, `Player.js`, `Physics.js`, and `StageManager.js`.
- **Gaps Identified**:
  1. **Missing File Modules**: `src/ui/UIController.js` and `src/ui/Storage.js` specified in the code layout of `PROJECT.md` do not exist. Their logic is currently inline in `src/main.js`.
  2. **Missing Particle & Pop Effects**: No particle systems, pop bursts, sparkling stars, or fragments are implemented, violating the visual styling and model constraints outlined in `PROJECT.md`.
- **Strategy**: 
  - Extract the UI navigation/HUD logic from `src/main.js` into `src/ui/UIController.js`.
  - Extract high-score persistence logic from `src/main.js` into `src/ui/Storage.js`.
  - Implement a basic Three.js particle system (using `THREE.Points` or sprite mesh animations) to trigger when a bubble pops (inside `popBubble`) or when enemies are defeated.

---

## 2. Component Code Locations & Implementations

### A. Bubble Collisions & Pops
- **Trapping Enemies**: 
  - Located in the main game loop inside `src/main.js` (lines 1082–1095).
  - Traps active enemies when a non-trapped bubble is close (x-distance < 0.8, y-distance < 0.8).
  - Marks `b.isTrapped = true`, `enemy.isTrapped = true`, and links them via `enemy.trappedByBubble = b`.
- **Popping Bubbles**:
  - Check is performed in `src/main.js` loop (lines 1098–1110) where it checks if the player (or player 2) overlaps with a trapped bubble (`Math.abs(p.x - b.x) < 0.8 && b.y >= p.y && b.y <= p.y + p.height`).
  - Calls `window.__GAME__.popBubble(b)` (lines 667–713).
  - Uses a BFS queue to find overlapping bubbles (distance < 1.5) to trigger a chain reaction.
  - Multiplies score increments and changes fruit value on multi-pops.
  - Sets trapped enemy's `isDead = true`, `isTrapped = false`.

### B. Collectibles (Fruits) & Score Calculations
- **Collectible Values & Rendering**:
  - Code is in `src/game/Collectible.js`.
  - Values $\ge 800$ spawn a **Melon** (green sphere with dark green stripes).
  - Values between $300$ and $800$ spawn a **Cherry** (orange cherries with green stems).
  - Smaller values spawn an **Apple** (red sphere with brown stem and green leaf).
- **Fruit Fall & Collision**:
  - Fruits fall downwards at a rate of `10 * deltaTime` and check collision with platforms in `src/main.js` (lines 1149–1171).
  - **Platform Fall-Through**: If a platform is marked `isPassThrough`, the fruit ignores it and continues falling down to the bottom (floor at $y = 0.5$) or until it hits a solid platform (lines 1151–1152).
  - **Fruit Collection**: Handled in `checkFruitCollisions()` in `src/main.js` (lines 726–746), which checks if player box overlaps fruit, adds `f.value` to `score`, and removes the fruit mesh.

### C. Stage Transitions
- **Clear Detection**:
  - Handled in `checkStageClear()` in `src/main.js` (lines 510–552).
  - Detects if all enemies are dead. If so, updates state to `'level cleared'`, cleans up active bubbles, and (in multiplayer) pauses waiting for client ready.
  - In single player, schedules a `setTimeout` for 1800ms to increment `currentStage`, load the layout (`stageManager.loadLayout()`), reset player, and spawn new enemies.
- **Game Completed & Game Over**:
  - If `currentStage > 3` after clearing, the `#game-completed-overlay` is shown.
  - If player lives drop to $\le 0$, `updateGameState()` (lines 554–558) displays `#game-over-overlay`.

### D. LocalStorage Usage
- **High Score Persistence**:
  - Implemented in `saveHighScore()` inside `src/main.js` (lines 616–628).
  - Persists high score array as JSON under the localStorage key `'bubble_high_scores'`.
  - Features fallback buffer `highScoresTempMemory` if localStorage is blocked or throws an error.
  - Reads and sorts scores descending in `renderHighScores()` (lines 169–206).

---

## 3. Discrepancies & Recommendations

| Item | Codebase Status | PROJECT.md Constraint | Recommended Fix |
|---|---|---|---|
| **`src/ui/UIController.js`** | Missing (Logic in `src/main.js`) | Specifies file exists and handles DOM overlays | Refactor menu/HUD DOM listeners and overlays logic to `src/ui/UIController.js`. |
| **`src/ui/Storage.js`** | Missing (Logic in `src/main.js`) | Specifies file exists and manages local storage | Refactor `saveHighScore` and `renderHighScores` load logic to `src/ui/Storage.js`. |
| **Particle & Pop Effects** | Missing (No effects implemented) | Requires particle systems (THREE.Points/sprites) for pops/defeats | Implement a simple particle burst effect utilizing `THREE.Points` inside `popBubble`. |

---

## 4. Proposed Refactoring Changes

Below are the suggested structures for the missing files if implementation commences:

### Proposed `src/ui/Storage.js`
```javascript
export class Storage {
    static getHighScores(tempMemory = []) {
        let scores = [];
        try {
            scores = JSON.parse(localStorage.getItem('bubble_high_scores') || '[]');
        } catch (e) {}
        return scores.concat(tempMemory);
    }

    static saveHighScore(name, score, tempMemory = []) {
        const sanitized = (name || 'AAA')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .substring(0, 3)
            .toUpperCase();
        
        const newRecord = { name: sanitized, score: score };
        try {
            const list = JSON.parse(localStorage.getItem('bubble_high_scores') || '[]');
            list.push(newRecord);
            localStorage.setItem('bubble_high_scores', JSON.stringify(list));
        } catch (e) {
            tempMemory.push(newRecord);
        }
    }
}
export default Storage;
```

### Proposed `src/ui/UIController.js`
```javascript
import { Storage } from './Storage.js';

export class UIController {
    constructor(gameAPI) {
        this.game = gameAPI;
    }

    setupUINav() {
        // Expose UI hookups and overlay handlers
        // (Move all buttons listeners, host-connect/victory overlays from src/main.js)
    }

    updateHUD() {
        // HUD updates logic
    }
    
    renderHighScores() {
        // High scores list render logic using Storage.getHighScores
    }
}
export default UIController;
```
