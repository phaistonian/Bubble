# Scope: Milestone 2 (Player & Platforms)

## Architecture
This milestone builds the player character, the static stage layouts (solid and pass-through platforms), and the physics engine that resolves movement, gravity, platform collisions, and edge wrap-around.

```
                  ┌───────────────┐
                  │   main.js     │◄────── Keyboard Inputs
                  │  (Game Loop)  │
                  └───────┬───────┘
                          │
         Updates player velocity & updates physics
                          │
                          ▼
                  ┌───────────────┐
                  │   Physics.js  │◄───── Stage Layouts & Platforms
                  └───────┬───────┘
                          │
          Applies gravity & resolves collision
                          │
                          ▼
     ┌────────────────────┴────────────────────┐
     ▼                                         ▼
┌───────────────┐                       ┌───────────────┐
│   Player.js   │                       │ StageManager.js│
│ (Player State)│                       │ (Level Layout)│
└───────────────┘                       └───────────────┘
```

## Milestones
| # | Name | Scope | Dependencies | Status | Conv ID |
|---|------|-------|-------------|--------|---------|
| 1 | Exploration & Specs | Research canvas size, coordinate mapping, and write integration spec | None | DONE | a835c9c0-3c76-4d56-bfe2-8718bddf592c |
| 2 | Core Implementation | Implement Player.js, StageManager.js, and Physics.js | M1 | DONE | fc4b9c4e-a0f2-4d1c-9415-fc495c0930a7 |
| 3 | Integration & Main Loop | Hook modules into src/main.js, wire keyboard input, setup update loop | M2 | DONE | fc4b9c4e-a0f2-4d1c-9415-fc495c0930a7 |
| 4 | Verification & Audit | Run movement and stage tests, ensure auditor check passes | M3 | DONE | cdc545c5-af3b-447f-b93f-b593df7eb190 |

## Interface Contracts

### Player ↔ Engine / Renderer
- File: `src/game/Player.js`
- Attributes:
  - `x`, `y`, `z` (numbers): Position coordinates.
  - `vx`, `vy`, `vz` (numbers): Velocity components.
  - `facing` (string): `'left'` or `'right'`.
  - `isGrounded` (boolean): True if standing on a platform.
  - `width`, `height`, `depth` (numbers): Bounding box dimensions for collision detection.
  - `lives` (number): Player health/lives counter.
  - `mesh` (THREE.Object3D): The visual mesh/placeholder in the 3D scene.
- Methods:
  - `updateControls(keys)`: Updates velocity components based on keys down (`ArrowLeft`, `ArrowRight`, `Space`, `ArrowDown`, etc.).
  - `destroy()`: Removes the mesh from the scene.

### StageManager ↔ Engine / Renderer
- File: `src/game/StageManager.js`
- Attributes:
  - `currentStage` (number): Current active level index (1, 2, 3).
  - `state` (string): Current level state (`'playing'`, `'level cleared'`).
  - `platforms` (array of platform objects):
    - `x`, `y`, `z` (numbers): Center coordinates of the platform.
    - `width`, `height`, `depth` (numbers): Platform dimensions.
    - `isPassThrough` (boolean): True if it's a pass-through platform.
    - `mesh` (THREE.Object3D): The visual representation of the platform.
- Methods:
  - `loadLayout(layout)`: Loads a stage layout from configuration. Logs a warning if spawn coordinates are missing.
  - `clearStage()`: Removes all platform meshes from the scene.

### Physics ↔ Engine
- File: `src/game/Physics.js`
- Methods:
  - `applyGravity(player, deltaTime)`: Applies gravity acceleration to `vy`.
  - `resolveCollisions(player, platforms, keys)`: Checks AABB collisions between player and platforms, resolves overlaps, manages pass-through landing/drop-down behavior.
  - `wrapBoundaries(player, worldWidth, worldHeight)`: Wraps player position around screen boundaries horizontally and vertically.
