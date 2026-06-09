## 2026-06-08T16:27:00Z
Implement the 3D player movement, platforms loading, AABB physics, and boundary wrap-around for Milestone 2.

### Scope of Work:
1. Create `src/game/StageManager.js`:
   - Represent level layouts (Stage 1, 2, 3) containing platforms.
   - Stage 1 layout must include:
     - At least one solid platform as `platforms[0]`, e.g., `{ x: 16, y: 5, width: 8, height: 0.5, isPassThrough: false }` to support corner snagging tests.
     - The lowest platform must have `isPassThrough: true` (e.g., at `y = 1`) to support vertical drop-down wrap-around tests.
   - Implement `loadLayout(layout)`: clears previous platforms, sets `state = 'playing'`, validates layout and spawn coordinates (prints console warning if missing, defaulting to `0, 0, 0`), creates Three.js meshes, and returns the player spawn coords. Also updates player position to spawn coords directly if the player is initialized.
   - Implement `clearStage()` to remove platform meshes from Three.js scene.
2. Create `src/game/Player.js`:
   - Attributes: `x, y, z, vx, vy, vz, width = 1.0, height = 1.6, depth = 1.0, facing = 'right', isGrounded = false, lives = 3, mesh`.
   - Visual representation: Assemble a distinct Three.js Group/mesh representing a character placeholder.
   - Keyboard controls handling: `updateControls(keys)` mapping Arrow keys / WASD to `vx` (e.g. speed = 6) and jump to `vy` (e.g. initial vy = 12 if isGrounded). Jump spam prevention (only jump when isGrounded). ArrowDown/KeyS + Space sets a flag/triggers drop down.
3. Create `src/game/Physics.js`:
   - `applyGravity(player, deltaTime)`: gravity = -30, cap terminal velocity (e.g. at -25).
   - `resolveCollisions(player, platforms, keys)`: standard AABB check and push-out for solid platforms; pass-through landing if falling down, player bottom >= platform top - 0.25, and NOT dropping down.
   - Corner Snagging Assist: if player jumps upward (`vy > 0`) and overlaps a solid platform corner, nudge player horizontally to the platform center (e.g. `player.x = plat.x`) and land/ground them on the platform immediately so they land successfully.
   - `wrapBoundaries(player, worldWidth, worldHeight)`: wrap x in `[0, worldWidth]` and y in `[0, worldHeight]`.
4. Integrate into `src/main.js`:
   - Create instances of Player, StageManager inside `init()`.
   - Setup global listeners for `keydown` and `keyup` on window to track active keys in a state map.
   - Hook up update logic in `animate()` with Three.js `Clock.getDelta()` to tick gravity, velocities, collisions, boundary wraps, and mesh updates.
   - Expose the global state via `window.__GAME__` object:
     - `player` and `player1` (references to player)
     - `world` `{ width: 32, height: 18, platforms: stageManager.platforms }`
     - `stageManager`
     - Stubbed arrays/objects for other milestones to prevent Playwright tests from crashing on undefined properties:
       - `enemies` (e.g. empty or with 1 dummy enemy object containing `x, y, vx, vy, isDead, isAngry, isTrapped, trappedBy, jitterCount`), `bubbles` (empty array), `fruits` (empty array), `maxBubbles` (10)
       - `checkStageClear()`: stubbed logic (sets `stageManager.state = 'level cleared'`, wait for transition of 1800ms, then advances `currentStage`, loads layout, resets player, clears bubbles, updates `#hud-stage-counter` innerText. If currentStage > 3, displays `#game-completed-overlay` flex)
       - `updateGameState()`: stubbed check (if player lives <= 0, displays `#game-over-overlay` flex)
       - `startGame()`, `exitToMainMenu()`, `triggerGameOver()`, `saveHighScore()`, `highScoresTempMemory` (empty array)
       - `trapEnemy()`, `spawnBubble()`, `spawnBubbleAt()`, `popBubble()`, `spawnFruitAt()`, `checkFruitCollisions()`, `enableMultiplayer()`
       - `multiplayer`: `{ connectionState: 'disconnected', localOffer: '', localAnswer: '', waitingForClientReady: false, setNetworkCondition: () => {}, sendStateUpdate: () => {}, receivedUpdatesCount: 0, simulateTimeout: () => {} }`
        - `audioManager`: `{ isMuted: false, context: { state: 'suspended' }, bgMusic: { playing: () => false }, fanfare: { playing: () => false }, getVolume: () => 1.0, onPlaySound: () => {} }`
5. UI overlays setup:
   - Create and append UI overlays to `#ui-container` during initialization in `main.js`:
     - `#hud-stage-counter` (starting at "Stage 1")
     - `#game-completed-overlay` (display: none)
     - `#game-over-overlay` (display: none)
     - Mock overlays for other tests if needed: `#connection-lost-overlay`, `#peer-disconnected-overlay`, `#high-scores-overlay`, `#host-game-overlay` (all display: none)

### Verification:
Verify your work:
- Run `npm run build` to verify there are no compilation errors.
- Run `npm run test:verify` to run the Vite compilation and browser validation check.
- Run `npx playwright test tests/e2e/movement.test.js tests/e2e/stages.test.js` to ensure player movement, platform collision, gravity, wrap-around, and stage transitions all pass successfully.

## 2026-06-08T16:42:15Z
Implement code refactoring and fixes in response to the Reviewer and Challenger feedback.

### Scope of Work:
1. **Create Modular Files** in `src/game/`:
   - `src/game/Bubble.js`: Define a class `Bubble` that encapsulates a bubble entity, its properties (x, y, vx, vy, facing, isTrapped, age, horizontalTime), and creates its THREE.Mesh sphere representation.
   - `src/game/Enemy.js`: Define a class `Enemy` that encapsulates an enemy entity and its properties (x, y, vx, vy, isDead, isAngry, isTrapped, trappedBy, jitterCount, trappedByBubble).
   - `src/game/Collectible.js`: Define a class `Collectible` (fruit) that encapsulates a fruit entity and its Three.js Box representation.
   - `src/game/AudioManager.js`: Define a class `AudioManager` that handles the mute/unmute state (persisted via localStorage under key 'audio_muted'), provides stubs for playing music/sounds, volume levels, and autoplay block mocking.

2. **Clean up and Refactor `src/main.js`**:
   - Import `Bubble`, `Enemy`, `Collectible`, and `AudioManager` from their respective files.
   - Update code in `src/main.js` to instantiate and use these classes instead of inline mock objects.
   - Call `checkStageClear()` at the end of the `popBubble` function to ensure level transitions can progress naturally.
   - Add a guard check to `onWindowResize()` to return early if `window.innerHeight <= 0` to prevent division-by-zero crashes.
   - In `exitToMainMenu()`, automatically save the current player score to high scores list using `saveHighScore` if the score is greater than zero.

3. **Expose Missing Global APIs & Pre-populate State**:
   - Expose `hostShootBubble(x)` and `clientShootBubble(x)` on the global `window.__GAME__` object. These should spawn a bubble at the specified `x` coordinate at the player's Y height (facing right for host, facing left for client).
   - On page initialization (inside `init()`), load the Stage 1 layout immediately using `stageManager.loadLayout(stageManager.stageLayouts[1], player)` so that the `platforms` array and player position are pre-populated before the single-player button is clicked.
   - Initialize the `enemies` array with 3 default enemy objects so that E2E tests checking index 1 or 2 do not crash with TypeError.

4. **Fix Physics Engine Edge Cases (`src/game/Physics.js`)**:
   - **Ledge / Corner Snagging Assist**: Replace the upward collision bypass teleportation with a proper check. If the player jumps upward (`vy > 0`) and collides with a solid platform, they should only snag and land on it if their center is extremely close to the edges of the platform or the platform's center (e.g. horizontal offset from edges < 0.5 units or from platform center < 0.25 units to pass test T2_MOVE_01). Otherwise, they must hit their head (treated as a head bump: set `player.y = platBottom - player.height` and `player.vy = 0`).
   - **Boundary Wrapping**: Rewrite `wrapBoundaries()` to use modulo arithmetic or single conditional checks. If coordinates are `NaN` or non-finite, reset them to the center of the world and set velocities to 0 to prevent infinite loop hangs.
   - **Pass-Through Tunneling**: In `resolveCollisions()` for pass-through platforms, check if the player's bottom was above the platform top in the previous frame (using `player.y - player.vy * deltaTime`) to prevent them from passing through platforms at high falling speeds or low frame rates.

### Verification:
- Run `npm run build` and `npm run test:verify` to make sure Vite compiles clean and basic canvas loading is preserved.
- Run `npx playwright test tests/e2e/movement.test.js tests/e2e/stages.test.js` to ensure the movement and stage test suites pass successfully.

MANDATORY INTEGRITY WARNING: DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A Forensic Auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.
