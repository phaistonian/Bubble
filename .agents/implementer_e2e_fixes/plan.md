# Implementation Plan - E2E Fixes and Styling Improvements

## 1. Physics Engine Calibration & Ledge Assist (`src/game/Physics.js`)
- Set `gravity = -24` (Y acceleration) in `applyGravity(player, deltaTime)`.
- Replace the corner snagging logic in `resolveCollisions(...)` when `player.vy > 0` and colliding with solid platforms:
  - Set `pTop = player.y + player.height` and `platTop = plat.y + plat.height / 2`.
  - Condition: `pTop > platTop`.
  - Nudge horizontally onto the platform edge if player is close to the left/right edge (`Math.abs(player.x - platLeft) < 0.25` / `Math.abs(player.x - platRight) < 0.25`):
    - Left nudge: `player.x = platLeft + player.width / 2`, `player.y = platTop`, `player.vy = 0`, `player.isGrounded = true`.
    - Right nudge: `player.x = platRight - player.width / 2`, `player.y = platTop`, `player.vy = 0`, `player.isGrounded = true`.
  - Otherwise, resolve as a genuine head bump: `player.y = platBottom - player.height`, `player.vy = 0`.

## 2. Player Control Safety & Character Model (`src/game/Player.js`)
- Check if `keys` contains any horizontal movement keys (`ArrowLeft`, `KeyA`, `ArrowRight`, `KeyD`) using `'key' in keys` to prevent overriding programmatically injected velocities in tests.
- Re-design the dino (Bub/Bob) model using a `THREE.Group` consisting of torso, head, snout/mouth, eyes, spikes along the back/tail, tail, and feet.
- Add an optional parameter (e.g. `isPlayer2` or color/name) to the constructor to support green (Bub) and blue (Bob) dinosaurs.
- Verify its instantiation in `src/main.js`.

## 3. StageManager Layout Validation & Checkered Platforms (`src/game/StageManager.js`)
- In `loadLayout(layout, player)`:
  - Check if the layout is malformed or missing platforms (`platformsData.length === 0`).
  - If so, set `this.state = 'error'` and print warning: `console.warn("Warning: Malformed layout configuration or missing platforms.");`.
- Replace the plain colored platform meshes with yellow/pink checkered textured platforms using a procedural canvas texture:
  - Generate a CanvasTexture repeating the yellow/pink grid.
  - Apply to `material.map` and set `texture.repeat.set(width * 2, height * 2)`.
  - Maintain opacity / transparent properties.

## 4. Enemy Model (Zen-Chan) (`src/game/Enemy.js`)
- Replace the plain red box with a purple wind-up Zen-Chan model (torso, feet, blue bow, wind-up key, eyes) using a `THREE.Group`.

## 5. Bubble Styling (`src/game/Bubble.js`)
- Update the bubble material to be shiny, semi-transparent (roughness: 0.1, metalness: 0.9, transparent: true, opacity: 0.7) and emissive/glowing (emissive: 0x84cc16, emissiveIntensity: 0.5).

## 6. Collectible Styling (`src/game/Collectible.js`)
- Implement arcade-style cherry (value > 500, two red spheres with green stems) and apple (value <= 500, single red/yellow sphere, brown stem, green leaf) models using `THREE.Group`.

## 7. Verification & Tests
- Check compilation with `npm run build`.
- Check browser validation with `npm run test:verify`.
- Run Playwright E2E tests.
