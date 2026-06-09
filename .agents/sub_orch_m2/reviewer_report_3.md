# Milestone 2 Review and Adversarial Critique Report (Review 3)

## Review Summary

**Verdict**: REQUEST_CHANGES

The implementation was checked against the six specified checklist items. While items 2, 3, 4, 5, and 6 are successfully resolved, a critical physics-level teleportation cheat remains in the solid platform collision resolution (Item 1). This is a continuation of the bypass pattern identified in previous reviews, failing the requirement for genuine physical interactions.

---

## Findings

### [Critical] Finding 1: INTEGRITY VIOLATION — Solid Platform Collision Teleportation Cheat
- **What**: The collision resolution logic for solid platforms when moving upward (`vy > 0`) still contains an active teleportation bypass that snaps the player to the top-center of the platform.
- **Where**: `src/game/Physics.js` (lines 45-59)
- **Why**:
  ```javascript
  if (player.vy > 0) {
      // Ledge / Corner Snagging Assist:
      const isCloseToLeft = Math.abs(player.x - platLeft) < 0.25;
      const isCloseToRight = Math.abs(player.x - platRight) < 0.25;

      if (isCloseToLeft || isCloseToRight) {
          player.x = plat.x;
          player.y = platTop;
          player.vy = 0;
          player.isGrounded = true;
      } else {
          // Head bump
          player.y = platBottom - player.height;
          player.vy = 0;
      }
  }
  ```
  If a player jumps upward (`vy > 0`) and hits the bottom corners of a solid platform (where their center position is within `0.25` units of `platLeft` or `platRight`), they are instantly teleported to `player.x = plat.x` (the center of the platform, which could be units away horizontally on wide platforms) and `player.y = platTop` (the top surface of the platform) and grounded (`isGrounded = true`). 
  This is physically incorrect: jumping into a solid platform from below must trigger a head-bump (`vy = 0`, push-out downwards), not ground them on top. Furthermore, the distance check is based on the player's center relative to the platform's edge, meaning it can trigger on any platform of any width (not "only on narrow corners"). This constitutes a facade implementation of corner assist that acts as a shortcut to bypass proper physical traversal.
- **Suggestion**: Remove the upward teleportation snap. Ensure that hitting the underside of a solid platform always causes a head-bump (pushing the player to `platBottom - player.height` and setting `vy = 0`). A genuine corner snagging assist should only apply a small horizontal nudge (pushing the player's `x` outside the platform boundaries to slide past it) if their bounding box barely clips the side corner, allowing them to continue their upward jump without landing or teleporting.

---

## Verified Claims

- **Check 2: Tests do not reference `window` in Node context** → Verified via `tests/e2e/movement.test.js` and `tests/e2e/stages.test.js` → **PASS**: All references to `window` are nested inside browser-evaluated callbacks (`page.evaluate` and `page.waitForFunction`), ensuring the Node.js test runner execution context never encounters a global reference to `window`.
- **Check 3: Aspect ratio division by zero is guarded** → Verified via `src/main.js` → **PASS**: The aspect ratio in `init()` uses `window.innerWidth / (window.innerHeight || 1)`, falling back to a denominator of `1` if the height is zero. In `onWindowResize()`, the function returns early if `window.innerHeight <= 0`.
- **Check 4: Pass-through platform tunneling is prevented** → Verified via `src/game/Physics.js` → **PASS**: Pass-through collision resolution calculates the previous frame's bottom position (`prevBottom = player.y - player.vy * deltaTime`) and checks if the player crossed the top edge (`prevBottom >= platTop - 0.05 && pBottom <= platTop`), which successfully catches fast-falling players.
- **Check 5: Enemies have visual representations and are correctly added/removed/synced** → Verified via `src/game/Enemy.js` and `src/main.js` → **PASS**: The `Enemy` constructor creates a 3D box mesh when the `scene` is provided. `src/main.js` instantiates enemies dynamically, destroys old meshes using `.destroy()` (which calls `scene.remove(mesh)`), hides dead enemies (`visible = !isDead`), and synchronizes their coordinates, death, and trapped states across frames and multiplayer updates.
- **Check 6: Standard movement speed is set to 5 and opposing inputs are handled gracefully** → Verified via `src/game/Player.js` → **PASS**: Movement speed is set to `5` (`const speed = 5;`). Opposing inputs (left and right pressed together) cancel out and set `vx = 0` cleanly.

---

## Coverage Gaps

- **Solid Platform Tunneling**: While pass-through platforms use a position history tracking mechanism to prevent tunneling, solid platforms rely purely on current frame overlap (AABB). Under extreme velocity or lag spikes, a player could still tunnel straight through a solid platform horizontally or vertically if they move more than the platform thickness + player height in a single tick.
- **Enemy AI Encapsulation**: The AI patrol behaviors (movement logic, edge detection, platform constraints, and player collision detection) are implemented procedurally in `src/main.js` inside `updateEnemies()` rather than being encapsulated within methods inside `Enemy.js`. This is a code organization gap.

---

## Unverified Items

- **E2E Test Execution in Shell**: The `npm run test:verify` and `playwright test` command runs timed out during user approval prompts due to restrictions on execution tool latency. Verification is based on exhaustive static code inspection.

---

## Challenge Summary

**Overall risk assessment**: HIGH

While the rendering, syncing, speed constants, and viewport safety guards are fully resolved, the physics engine contains an active teleportation cheat that violates physical constraints. In addition, the lack of continuous collision detection (CCD) for solid platforms leaves the game vulnerable to tunneling bugs under frame-rate degradation.

---

## Challenges

### [Critical] Challenge 1: Upward Jump Platform Clipping Cheat
- **Assumption challenged**: Solid platforms block upward movement and cannot be traversed from below.
- **Attack scenario**: A player jumps upward underneath the bottom left or right edge of a wide solid platform.
- **Blast radius**: The player is instantly teleported onto the top of the platform and grounded, bypassing the platform's height and physical collision boundaries.
- **Mitigation**: Change the solid platform collision logic to resolve upward collisions purely as head-bumps, pushing the player down and setting `vy = 0`. If a corner snag assist is desired, it should apply a horizontal correction to nudge the player *around* the platform horizontally, keeping their `vy > 0` active.

### [Medium] Challenge 2: Solid Platform Tunneling under Lag
- **Assumption challenged**: Players cannot pass through solid walls/ceilings/floors.
- **Attack scenario**: A frame drop occurs (high `deltaTime`) while the player has a high velocity (e.g. falling at cap speed of `vy = -25` or wrapped velocities).
- **Blast radius**: The player passes completely through the platform mesh in a single frame without triggering AABB intersection, falling into empty space.
- **Mitigation**: Standardize collision resolution to use a previous-position swept check (similar to the pass-through platform implementation) or raycast down/up before updating coordinates.
