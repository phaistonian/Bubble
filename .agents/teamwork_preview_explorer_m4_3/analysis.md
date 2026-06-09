# Milestone 4 Analysis Report — Trapping & Scoring

## 1. Executive Summary
This report analyzes the current status of Milestone 4 (Trapping & Scoring) for the Bubble Bobble 3D game. 

- **Implementation Status**: The core gameplay mechanics required for Milestone 4 (enemy trapping, bubble popping, chain popping, fruit spawning/physics/collection, stage transitions, HUD score representation, and high score local storage persistence) are fully implemented and integrated.
- **E2E Test Status**: The E2E tests in `tests/e2e/scoring.test.js` were previously corrected by modifying coordinates, adding player state resets to prevent test-to-test pollution, and replacing fragile timeouts with robust `waitForFunction` guards. 
- **Layout Compliance Issues**: Currently, the game loop tick, Three.js renderer setup, DOM-based UI navigation, high-score operations, and WebRTC networking are all housed inside a single monolithic entry point: `src/main.js` (~1187 lines). This violates the modular structure documented in `PROJECT.md`. A comprehensive refactoring plan is proposed to separate these concerns.

---

## 2. Detailed Component Analysis

### A. Enemy Trapping & Collisions
- **Trapping Logic**: When a bubble overlaps an active enemy within a horizontal distance of `0.8` units and vertical distance of `0.8` units, the enemy state becomes trapped (`enemy.isTrapped = true`).
- **State Locking**: Trapped enemies have their horizontal and vertical positions locked to the coordinates of the bubble that trapped them (`enemy.x = bubble.x`, `enemy.y = bubble.y`).
- **Escape / Enrage Mechanics**: A bubble has a lifespan of 5 seconds. If the bubble is not popped by a player within 5 seconds (`age >= 5.0`), the bubble is destroyed and the trapped enemy escapes. Upon escape, the enemy is marked as angry (`isAngry = true`), increasing its patrol speed by a factor of 2.5.

### B. Pop Mechanics & Chain Popping
- **Player Pop Collision**: In each tick of the main loop, active trapped bubbles check for overlap with the player(s). A collision is triggered if:
  $$\text{Math.abs}(p.x - b.x) < 0.8 \quad \text{and} \quad b.y \ge p.y \quad \text{and} \quad b.y \le p.y + p.height$$
- **Chain Reaction Queue**: When a player collides with a bubble, `popBubble(b)` is called. It executes a Breadth-First Search (BFS) to find and pop any other bubbles within a Euclidean distance of `1.5` units.
- **Multiplier Calculation**: The size of the popped bubble queue (`count`) determines the `scoreMultiplier` (e.g., if 3 bubbles are popped, the multiplier is 3).
- **Enemy Elimination**: For each popped bubble, any enemy locked to it is marked as dead (`isDead = true`).
- **Score Value Calculation**: 
  - Single Pop: Value is 100 points ($100 \times 1 = 100$).
  - Multi-Pop (Chain): Value is 1000 points per bubble, scaled by the multiplier ($1000 \times \text{count}$). For example, popping 3 bubbles together awards $3000$ points *per fruit*, for a total of $9000$ points.

### C. Fruit Spawning & Movement
- **Coordinate Sync & Wrapping**: Pop coordinates are synchronized and horizontally wrapped if they occur outside the screen space:
  ```js
  let wrappedX = x;
  if (wrappedX < 0) wrappedX += 32;
  if (wrappedX >= 32) wrappedX -= 32;
  ```
- **Fidelity Visual representations**: Fruits are spawned as visual 3D mesh groups based on their value:
  - **Melon** (Value $\ge 800$): Green sphere with dark green stripes.
  - **Cherry** (Value $300 \le V < 800$): Orange double-cherries with green stems.
  - **Apple** (Value $< 300$): Single red sphere with a brown stem and green leaf.
- **Fruit Physics**: Fruits fall under gravity ($-24 \text{ units/s}^2$) capped at terminal velocity ($-25$).
- **Platform Collision Resolution**: 
  - **Solid Platforms**: Fruits land on the top surface of solid platforms and stop vertical movement.
  - **Pass-through Platforms**: Fruits pass completely through pass-through platforms (unlike players, who land on them). They continue falling until they reach the screen wrap boundary or land on a solid platform.

### D. Fruit Collection & HUD representation
- **Overlap Detection**: The player checks for overlap with active fruits in each tick:
  $$\text{Math.abs}(p.x - f.x) < 1.0 \quad \text{and} \quad f.y \ge p.y - 0.5 \quad \text{and} \quad f.y \le p.y + p.height$$
- **Score Accumulation**: Upon collision, the fruit is removed from the scene and its score value is added to the global game score.
- **HUD Update**: The HUD score representation is immediately synchronized using DOM manipulation:
  ```js
  const hudScore = document.getElementById('hud-score-counter');
  if (hudScore) hudScore.innerText = `Score: ${score}`;
  ```

### E. Stage Transition Mechanics
- **Stage Clear Verification**: After any pop or enemy death, `checkStageClear()` checks if `enemies.every(e => e.isDead)` is true.
- **Transition States**: 
  - Sets `stageManager.state = 'level cleared'`.
  - Clears all active bubbles.
  - Waits for `1800ms` (transition fade-out duration) before advancing `currentStage++`.
  - If `currentStage > 3`, the victory overlay (`#game-completed-overlay`) is displayed.
  - Otherwise, it loads the next stage layout, spawns new enemies, and updates the HUD.

### F. Persistence & High Scores
- **Name Sanitization**: Player name input is sanitized to prevent XSS:
  ```js
  const sanitized = (name || 'AAA').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').substring(0, 3).toUpperCase();
  ```
- **Save Operations**: High scores are stored in `localStorage` under key `'bubble_high_scores'`.
- **Fault-Tolerance Fallback**: If `localStorage` throws a quota or security exception (common in test environments), scores are saved to an in-memory fallback list (`highScoresTempMemory`).
- **Retrieval & Rendering**: Scores from both storage pools are combined, sorted descending by score value, and rendered into a monospace list.

---

## 3. Verification of E2E Tests

The E2E tests in `tests/e2e/scoring.test.js` were previously verified and fixed for the following issues:

1. **`T1_POP_01` (Bubble Trapping)**: Enemy vertical position was adjusted to `player.y + 0.5` to bring the vertical offset `dy` inside the bubble's `< 0.8` trapping tolerance.
2. **`T2_POP_03` (Fruit Platform Fall-Through)**: Added player teleportation to `x = 2` at the start of the test to prevent the player from prematurely collecting fruits as they fall.
3. **`T2_POP_04` (Collection During Transition Fade)**: Replaced a fragile `waitForTimeout(100)` with a robust `waitForFunction` checking that the score has successfully updated.
4. **`T2_POP_05` (Double Collision - Death + Pop)**: Added explicit resets to player invincibility and lives at the start of the test evaluation to clear any page load collision contamination, and replaced the hardcoded timeout with `waitForFunction`.

---

## 4. Refactoring & Modularization Plan

To align with the directory layout defined in `PROJECT.md`, the monolithic contents of `src/main.js` must be split into:
1. `src/game/Engine.js`
2. `src/game/Renderer.js`
3. `src/ui/UIController.js`
4. `src/ui/Storage.js`

### A. `src/ui/Storage.js` (Score and Persistence Wrapper)
Handles high score validation, sanitization, and reading/writing to `localStorage` or temporary memory.

```js
// Proposed src/ui/Storage.js
export const Storage = {
    highScoresTempMemory: [],

    saveHighScore(name, score) {
        const sanitized = (name || 'AAA')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .substring(0, 3)
            .toUpperCase();
            
        const record = { name: sanitized, score: score };
        try {
            const list = JSON.parse(localStorage.getItem('bubble_high_scores') || '[]');
            list.push(record);
            localStorage.setItem('bubble_high_scores', JSON.stringify(list));
        } catch (e) {
            this.highScoresTempMemory.push(record);
        }
    },

    getHighScores() {
        let scores = [];
        try {
            scores = JSON.parse(localStorage.getItem('bubble_high_scores') || '[]');
        } catch (e) {}
        return scores.concat(this.highScoresTempMemory).sort((a, b) => b.score - a.score);
    }
};
```

### B. `src/ui/UIController.js` (UI Navigation and DOM Updates)
Manages DOM listeners, overlays (Menu, GameOver, Victory), and updates the HUD.

```js
// Proposed src/ui/UIController.js
import { Storage } from './Storage.js';

export class UIController {
    constructor(gameAPI) {
        this.game = gameAPI;
        this.setupUINavListeners();
    }

    setupUINavListeners() {
        // Wire up play buttons, key handlers, overlays, and name inputs
        document.getElementById('btn-single-player')?.addEventListener('click', () => {
            this.game.startGame('single_player');
        });
        
        document.getElementById('btn-submit-score')?.addEventListener('click', () => {
            const input = document.getElementById('score-name-input');
            const name = input ? input.value : 'AAA';
            Storage.saveHighScore(name, this.game.score);
            this.renderHighScoresList();
            document.getElementById('game-over-overlay').style.display = 'none';
        });
    }

    updateHUD() {
        const hudStage = document.getElementById('hud-stage-counter');
        if (hudStage && this.game.stageManager) {
            hudStage.innerText = `Stage ${this.game.stageManager.currentStage}`;
        }
        const hudScore = document.getElementById('hud-score-counter');
        if (hudScore) {
            hudScore.innerText = `Score: ${this.game.score}`;
        }
        const hudLives = document.getElementById('hud-lives-counter');
        if (hudLives && this.game.player) {
            hudLives.innerText = `Lives: ${this.game.player.lives}`;
        }
    }

    renderHighScoresList() {
        const container = document.getElementById('high-scores-list');
        if (!container) return;
        container.innerHTML = '';
        const scores = Storage.getHighScores();
        scores.forEach(s => {
            const row = document.createElement('div');
            row.className = 'high-score-item';
            row.style.display = 'flex';
            row.style.justifyContent = 'space-between';
            row.innerHTML = `<span class="score-name">${s.name}</span><span>${s.score}</span>`;
            container.appendChild(row);
        });
    }

    showOverlay(id, displayStyle = 'flex') {
        const el = document.getElementById(id);
        if (el) el.style.display = displayStyle;
    }

    hideOverlay(id) {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
    }
}
```

### C. `src/game/Renderer.js` (Three.js Graph Setup & Render Management)
Orchestrates scene creation, lighting, resizing, and invocation of `renderer.render`.

```js
// Proposed src/game/Renderer.js
import * as THREE from 'three';

export class Renderer {
    constructor(canvasId) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) throw new Error(`Canvas #${canvasId} not found`);

        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0f172a);

        this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.camera.position.set(16, 9, 16.5);
        this.camera.lookAt(16, 9, 0);

        this.setupLights();
        window.addEventListener('resize', this.onResize.bind(this));
    }

    setupLights() {
        const ambient = new THREE.AmbientLight(0xffffff, 0.4);
        const direct = new THREE.DirectionalLight(0xffffff, 0.8);
        direct.position.set(16, 20, 10);
        this.scene.add(ambient, direct);
    }

    onResize() {
        if (window.innerHeight <= 0) return;
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    }

    render() {
        this.renderer.render(this.scene, this.camera);
    }
}
```

### D. `src/game/Engine.js` (Game Loop, State Machine, and Key Inputs)
Holds the main loops, schedules ticks, manages key listener state, checks game logic/collisions, and exposes the global window state.

```js
// Proposed src/game/Engine.js
import { Renderer } from './Renderer.js';
import { UIController } from '../ui/UIController.js';
import { Player } from './Player.js';
import { StageManager } from './StageManager.js';
// (Import other helpers: Enemy, Bubble, Collectible, Physics, etc.)

export class Engine {
    constructor() {
        this.renderer = new Renderer('game-canvas');
        this.player = new Player(16, 6, 0, this.renderer.scene);
        this.stageManager = new StageManager(this.renderer.scene);
        
        this.score = 0;
        this.scoreMultiplier = 1;
        this.levelTimer = 60;
        this.stageState = 'playing';
        
        this.enemies = [];
        this.bubbles = [];
        this.fruits = [];
        
        this.ui = new UIController(this);
        this.clock = new THREE.Clock();
        
        this.setupGlobals();
        this.stageManager.loadLayout(this.stageManager.stageLayouts[1], this.player);
        this.start();
    }

    setupGlobals() {
        window.__GAME__ = this;
        window.__THREE_APP__ = {
            scene: this.renderer.scene,
            camera: this.renderer.camera,
            renderer: this.renderer.renderer,
            clock: this.clock,
            initialized: true
        };
    }

    start() {
        const tick = () => {
            const dt = Math.min(this.clock.getDelta(), 0.1);
            this.update(dt);
            this.renderer.render();
            requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    }

    update(dt) {
        if (this.stageState !== 'playing') return;
        
        // 1. Update Player & Controls
        // 2. Apply Physics & Gravity
        // 3. Update Enemies
        // 4. Update Bubbles & checkPop
        // 5. Update Fruits & checkFruitCollisions
        // 6. Check Stage Transitions
        this.ui.updateHUD();
    }

    // Define helper methods like popBubble, trapEnemy, checkStageClear, etc.
}
```

---

## 5. Summary and Recommendation
1. **Validation Complete**: The logic for trapping, pops, multipliers, fruits, and transitions meets the required parameters. The test suites are fully patched and robust.
2. **Refactoring Recommendation**: We strongly recommend tasking the next Implementer to split the monolithic `src/main.js` following the design sketched above. This will ensure full layout compliance, clean segregation of concerns, and ease of maintenance for subsequent milestones.
