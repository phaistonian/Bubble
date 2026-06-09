## 2026-06-08T17:09:57Z

Implement fixes in `src/game/Physics.js`, `src/game/Player.js`, and `src/game/StageManager.js` to resolve the remaining Playwright E2E test failures (`T1_MOVE_02`, `T1_MOVE_04`, and `T2_STG_02`) and the corner assist teleportation cheat.

### Scope of Work:

1. **`src/game/Physics.js`**:
   - In `applyGravity(player, deltaTime)`:
     - Set `gravity = -24` (instead of `-30`). This makes the jump peak occur at `0.5s` when initial jump `vy = 12`, ensuring the `T1_MOVE_02` timing checks pass reliably on slower test environments.
     - Keep terminal velocity cap at `-25`.
   - In `resolveCollisions(player, platforms, keys, deltaTime)`:
     - For solid platforms, when player is moving upward (`player.vy > 0`), replace the cheat teleportation code with a genuine ledge assist:
       - Only trigger ledge assist if the player's top has cleared the platform top (`pTop > platTop`).
       - If `pTop > platTop` and they are close to the left edge (`Math.abs(player.x - platLeft) < 0.25`), nudge them onto the platform edge: set `player.x = platLeft + player.width / 2`, snap `player.y = platTop`, set `player.vy = 0`, and set `player.isGrounded = true`.
       - If `pTop > platTop` and they are close to the right edge (`Math.abs(player.x - platRight) < 0.25`), nudge them onto the platform edge: set `player.x = platRight - player.width / 2`, snap `player.y = platTop`, set `player.vy = 0`, and set `player.isGrounded = true`.
       - In all other cases (e.g. `pTop <= platTop` or player not close to the edges), resolve as a genuine head bump: push them down to `player.y = platBottom - player.height` and set `player.vy = 0`.

2. **`src/game/Player.js`**:
   - In `updateControls(keys)`:
     - Check if `keys` contains any horizontal movement keys (`ArrowLeft`, `KeyA`, `ArrowRight`, `KeyD`). Only update/reset `this.vx` if one of these keys is present in the `keys` map (even if false). This prevents the game loop from overriding programmatically injected velocities in tests like `T1_MOVE_04` when keysPressed contains only stale non-horizontal keys.
     - Keep standard movement speed at `5`.
     - In the jump block, set initial jump velocity `vy = 12` (when space is pressed and player is grounded).

3. **`src/game/StageManager.js`**:
   - In `loadLayout(layout, player)`:
     - Check if the layout is malformed or missing platforms (e.g. `platformsData.length === 0`). If so, set `this.state = 'error'` and print a console warning: `console.warn("Warning: Malformed layout configuration or missing platforms.");`.
     - This ensures the main loop update block (which only runs if state is `'playing'`) is skipped, keeping the player coordinates at `(0, 0)` for `T2_STG_02`.

Verify your work:
- Run `npm run build` to verify there are no compilation errors.
- Run `npm run test:verify` to run the Vite compilation and browser validation check.
- Run `npx playwright test tests/e2e/movement.test.js tests/e2e/stages.test.js` to ensure all tests pass.

MANDATORY INTEGRITY WARNING: DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A Forensic Auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

## 2026-06-08T17:12:15Z
**Context**: Visual styling and character model requirements from the user.
**Content**: Crucial feedback from the user has arrived: The user expects the game to look and play like the classic Bubble Bobble rather than just simple placeholder "random boxes" or basic color shapes.

Please implement the following visual designs using groups of Three.js primitive shapes, custom materials, or textures:

1. **Player (Bub and Bob) in `Player.js`**:
   - Instead of a plain green box, design a beautiful dinosaur model using a `THREE.Group` containing:
     - Torso: Green body (e.g. `BoxGeometry` or `SphereGeometry` with green material).
     - Head: Green head on top.
     - Snout/Mouth: Smaller green box extending forward.
     - Eyes: Big white and black eyes on the sides of the head.
     - Spikes: Multiple orange spikes/plates along the back and tail.
     - Tail: Green tail section extending backwards.
     - Feet: Two small green/orange boxes at the bottom.
   - Support different colors: Bub (green, `#22c55e` or `0x22c55e`) and Bob (blue, `#3b82f6` or `0x3b82f6`). You can add an optional parameter (e.g. `isPlayer2` or `color`) to the Player constructor, and update its instantiation in `src/main.js` so Player 1 is green and Player 2 is blue.

2. **Checkered Platforms in `StageManager.js`**:
   - Replace the plain colored platform meshes with textured platforms using the iconic yellow/pink checkered pattern.
   - Implement a helper to generate a procedural 2D canvas texture:
     ```javascript
     const canvas = document.createElement('canvas');
     canvas.width = 64;
     canvas.height = 64;
     const ctx = canvas.getContext('2d');
     // Draw 2x2 grid (yellow and pink squares)
     ctx.fillStyle = '#fef08a'; // Light yellow
     ctx.fillRect(0, 0, 32, 32);
     ctx.fillRect(32, 32, 32, 32);
     ctx.fillStyle = '#f472b6'; // Pink
     ctx.fillRect(32, 0, 32, 32);
     ctx.fillRect(0, 32, 32, 32);
     const texture = new THREE.CanvasTexture(canvas);
     texture.wrapS = THREE.RepeatWrapping;
     texture.wrapT = THREE.RepeatWrapping;
     ```
   - For each platform mesh, assign this texture to `material.map`. Set texture repeats to fit the platform size nicely:
     ```javascript
     texture.repeat.set(width * 2, height * 2);
     ```
     (For pass-through platforms, you can make the material semi-transparent or use a slightly lighter/distinct color mapping so players can visually distinguish them, but keep the checker pattern).

3. **Enemies (Zen-Chan) in `Enemy.js`**:
   - Design the enemy model to represent the classic purple wind-up Zen-Chan:
     - Torso: Purple box/sphere (`0xa855f7` or `0x8b5cf6`).
     - Feet: Pink shoes (two pink boxes at the bottom).
     - Bow: Blue bow (two small blue shapes on top/back).
     - Wind-up key: A gray/white cylinder or T-shaped group at the back.
     - Eyes: Big white and black eyes.

4. **Bubbles in `Bubble.js`**:
   - Represent green/yellow glowing bubbles:
     - Material: Shiny and semi-transparent (`roughness: 0.1, metalness: 0.9`, `transparent: true, opacity: 0.7`).
     - Color: Yellow-green or light green (e.g. `0xa3e635` or `0x86efac` or `0xeab308`).
     - Add `emissive: 0x84cc16, emissiveIntensity: 0.5` to make it glow.

Please incorporate these styling instructions into your ongoing implementation. Ensure all tests still pass and no compilation errors occur.
**Action**: Implement these visual improvements along with the physics and control fixes, then report back when complete.

## 2026-06-08T17:12:33Z
**Context**: Collectible (fruit) visual styling retro arcade fidelity.
**Content**: We have received further clarification from the user: The high-fidelity retro 3D styling must apply to all game elements including all fruits/items. Ensure no generic boxes are left as placeholders.

Please update **`Collectible.js`**:
- Instead of a plain colored box, design the fruit meshes using a `THREE.Group` consisting of primitive shapes (e.g., spheres and cylinders) to look like classic arcade fruits:
  - For higher value fruits (value > 500, e.g. cherry):
    - Two small red spheres (`SphereGeometry`) side by side.
    - Green stems (thin `CylinderGeometry` or `BoxGeometry`) connecting them and merging at the top.
  - For standard value fruits (value <= 500, e.g. apple):
    - A single red/yellow sphere (`SphereGeometry`).
    - A small brown stem (thin cylinder/box) on top.
    - A small green leaf (thin green box/plane) attached to the stem.

Ensure that all game entities are styled this way so that no plain/generic boxes remain in the final deliverables.
**Action**: Implement these visual improvements for fruits in `Collectible.js`, along with the other updates. Report back when complete.
