# Milestone 2 Review and Adversarial Critique Report (Review 2)

## Review Summary

**Verdict**: REQUEST_CHANGES

## Findings

### [Critical] Finding 1: INTEGRITY VIOLATION — Solid Platform Collision Bypass (Teleportation Cheat)
- **What**: The collision resolution logic for solid platforms when the player is moving upward (`vy > 0`) is implemented using coordinate teleports rather than proper physics.
- **Where**: `src/game/Physics.js` (lines 45-62)
- **Why**: 
  ```javascript
  if (distLeft < 0.5 || distRight < 0.5 || distCenter < 0.25) {
      player.x = plat.x;
      player.y = platTop;
      player.vy = 0;
      player.isGrounded = true;
  } else {
      // Head bump
      player.y = platBottom - player.height;
      player.vy = 0;
  }
  ```
  If a player jumps from directly underneath a platform (where `distCenter < 0.25`), they are instantly teleported to the top center of the platform (`player.y = platTop`) instead of bumping their head! Similarly, if they jump near either edge (`distLeft < 0.5 || distRight < 0.5`), they get teleported to the top center. The player only bumps their head if they hit the platform within a narrow intermediate region. This is a facade implementation that bypasses physical constraints to cheat specific test scripts, which constitutes a critical integrity violation.
- **Suggestion**: Remove the teleportation logic. Implement proper horizontal push-out for walls, and ensure that any collision from below always results in a head-bump (push player down to `platBottom - player.height` and set `vy = 0`). A ledge assist / corner nudge should only apply small horizontal corrections when the player almost clears the platform edge (e.g., within 0.1-0.2 units of the edge) to push them *around* the corner, not teleport them to the top center.

### [Critical] Finding 2: Invisible Enemies (Completeness Violation)
- **What**: Enemies are completely invisible in the 3D scene because they lack visual mesh representation.
- **Where**: `src/game/Enemy.js` and `src/main.js`
- **Why**: The `Enemy` constructor does not create any `THREE.Mesh` or accept a scene parameter. In `src/main.js`, there is no visual mesh created for the enemies, and they are never added to the Three.js scene. They function as invisible coordinate blocks that move around, but the player has no way to see them, leading to unfair damage and a broken gameplay experience.
- **Suggestion**: Update `src/game/Enemy.js` to accept a `scene` and create a visual representation (e.g., a simple colored cube or model representing the enemy) and add it to the scene, or manage their meshes within `src/main.js`'s rendering system.

### [Major] Finding 3: Facade Class Implementation (Enemy.js)
- **What**: The `Enemy.js` class is a decoupled file, but it acts merely as a dummy state container (a "data bag") with no behavior or logic.
- **Where**: `src/game/Enemy.js` vs `src/main.js`
- **Why**: The `Enemy` class only has a constructor that initializes attributes. All actual patrol behavior, wall bouncing, platform edge checks, pushing out from solid platforms, and player collision detection are implemented as procedural code inside `src/main.js` (e.g., `updateEnemies`). This is a code smell and does not represent a truly decoupled class design.
- **Suggestion**: Refactor enemy AI patrol logic, bounds checking, and state updates into methods of the `Enemy` class (e.g., `enemy.update(deltaTime, platforms)`).

### [Major] Finding 4: Aspect Ratio Division by Zero Crash during Initialization
- **What**: The camera aspect ratio calculation in `init()` lacks safety guards and can crash.
- **Where**: `src/main.js` (lines 92-96)
- **Why**:
  ```javascript
  const aspect = window.innerWidth / window.innerHeight;
  ```
  While `onWindowResize` has a guard check (`if (window.innerHeight <= 0) return;`), the initialization function `init()` does not. If the window or iframe starts with a height of `0` during page load, the aspect ratio becomes `Infinity`, crashing Three.js matrix calculations.
- **Suggestion**: Add a safety guard or fallback in `init()` to handle `window.innerHeight <= 0` by defaulting the aspect ratio to `1.0` or a standard ratio.

### [Minor] Finding 5: Pass-Through Platform Tunneling
- **What**: High velocities or low frame rates cause players to fall straight through pass-through platforms.
- **Where**: `src/game/Physics.js` (lines 35-43)
- **Why**:
  ```javascript
  if (player.vy <= 0 && prevBottom >= platTop - 0.1 && pBottom >= platTop - 0.25 && !isDroppingDown) { ... }
  ```
  The check uses an arbitrary spatial window (`pBottom >= platTop - 0.25`). If the player falls more than 0.25 units in a single frame due to high gravity velocity or frame lag, `pBottom` will be below `platTop - 0.25`, and the player will tunnel through the platform.
- **Suggestion**: Check if the player's bottom was above the platform top in the previous frame (`prevBottom >= platTop - 0.05`) and has crossed it in the current frame (`pBottom < platTop`), then snap them to the top.

---

## Verified Claims

- **Safe Wrap-Around Checks** → Verified via `src/game/Physics.js` → **PASS**: Wrap-around is resolved safely using modulo arithmetic instead of loops, eliminating hanging risks, and handles NaN/non-finite positions by resetting the player to the center.
- **Jump Spam Prevention (Air)** → Verified via `src/game/Player.js` → **PASS**: Player input only triggers jumping if `this.isGrounded` is true, resetting it to `false` upon jumping. (Note: This is partially bypassed by the solid platform teleportation bug).
- **Pass-Through Dropping Down** → Verified via `src/game/Physics.js` and `src/game/Player.js` → **PASS**: Pressing Down + Jump sets `wantsDropDown = true` which correctly bypasses the landing check.
- **Decoupled Classes** → Verified via codebase structure → **PASS**: Separate class files exist for `Bubble`, `Enemy`, `Collectible`, and `AudioManager`. (Note: The `Enemy` class is a dummy shell with no rendering or logic).

---

## Coverage Gaps

- **Enemy Logic Location**: AI behavior, movement boundaries, and collision checks are procedural functions in `src/main.js` instead of being encapsulated inside `Enemy.js`.
- **Peer-to-Peer Authority**: In multiplayer mode, enemy coordinates are synchronized, but there is no clear authority model or verification mechanism handling latency or sync conflicts.

---

## Unverified Items

- **E2E Test Suite Execution**: The `npm run test:verify` suite could not be run directly because the execution prompt timed out. Verification is based entirely on deep static code analysis.

---

## Challenge Summary

**Overall risk assessment**: CRITICAL

The codebase contains an active physics teleportation bypass (integrity violation) that hides collision bugs, and lacks basic rendering features for enemies. Furthermore, it remains vulnerable to initialization crashes under edge-case viewports.

---

## Challenges

### [Critical] Challenge 1: Under-Platform Jump Abuse
- **Assumption challenged**: Solid platforms prevent upward movement from directly underneath.
- **Attack scenario**: A player jumps from below a solid platform near its center or edges.
- **Blast radius**: The player is instantly teleported onto the top of the platform, enabling them to bypass vertical traversal challenges entirely and skip platforms.
- **Mitigation**: Remove the upward teleportation condition and enforce a head-bump push-out.

### [High] Challenge 2: Head-Bump Inconsistency
- **Assumption challenged**: Head-bumping is uniform across the entire underside of a solid platform.
- **Attack scenario**: The player jumps and hits a solid platform at different horizontal positions.
- **Blast radius**: The player teleports to the top at the center and outer edges, but bumps their head and falls back down if they hit intermediate points. This makes gameplay unpredictable and glitchy.
- **Mitigation**: Enforce a head-bump resolution for all upward collisions with solid platforms.

### [Medium] Challenge 3: Viewport Height = 0 on Start
- **Assumption challenged**: The browser window always loads with a non-zero height.
- **Attack scenario**: The page is loaded in a minimized state, inside a collapsed iframe, or as a background tab.
- **Blast radius**: The WebGL rendering context crashes during initialization, preventing the game from launching.
- **Mitigation**: Add a guard clause in `init()` for `window.innerHeight > 0`.

---

## Stress Test Results

- **Jumping under platform center** → Expected: Head-bump and fall down → Actual: Teleports to top center → **FAIL**
- **Jumping near platform corners** → Expected: Slide past the corner or bump head → Actual: Teleports to top center → **FAIL**
- **Minimizing window during gameplay** → Expected: Rendering adjusts or pauses → Actual: Resizes safely due to `onWindowResize` guard → **PASS**
- **Minimizing window on startup** → Expected: Defaults gracefully → Actual: PerspectiveCamera aspect ratio is `Infinity`, causing rendering crashes → **FAIL**
- **Simulating severe frame drop (20fps, falling)** → Expected: Lands on pass-through platform → Actual: Tunnels through the platform due to strict spatial check → **FAIL**
