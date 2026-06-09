# Project: Bubble Bobble 3D

## Architecture
Bubble Bobble 3D is built as a single-page HTML5 application powered by Three.js for 3D rendering and WebRTC for peer-to-peer multiplayer. The architecture follows a clean division between core game systems, representation/rendering systems, and network systems.

### Visual Styling & Model Constraints
To capture the authentic look of the classic arcade platformer, all 3D models and materials in Three.js must be crafted beautifully and avoid generic placeholders:
- **Dinosaur Characters (Bub and Bob)**: Modeled using composite groups of primitive shapes (spheres, cylinders, capsules, boxes) to represent the green dinosaur Bub and blue dinosaur Bob, including scales, eyes, and tail spikes.
- **Enemies (Zen-Chan)**: Purple wind-up enemies modeled with pink shoes, winding keys on their backs, and blue bows.
- **Bubbles**: Glowing green/yellow spherical materials with custom opacity, reflectivity, and subtle animations.
- **Platforms**: Rendered using the classic yellow/pink checkered pattern, implemented via procedurally generated canvas textures mapped to the platform meshes.
- **Fruits**: Collectibles must be visually identifiable (red apples, green/striped melons, orange cherries) using composite primitives.
- **Particle & Pop Effects**: Implement dynamic particle systems (using THREE.Points or sprite meshes) that trigger satisfying popping bursts, sparkling stars, or fragments when bubbles pop or enemies are defeated.
- **Lighting & Shadows**: Configure shadows for all actors, utilizing ambient, directional, and point lights to add 3D depth to the stages.
- **UI & Menus Polish**: Start screens, WebRTC join screens, HUD overlays, and Game Over screens must be fully styled, cohesive, and use clean, themed borders and typography (no unstyled HTML placeholders).

### Arcade Fidelity & Physics Specifications
To ensure the gameplay replicates the feel of the original arcade cabinet:
- **Movement Physics**: Adjust gravity, jump velocity, and horizontal acceleration so the player's arc, vertical descent, and ground-stopping feel responsive and match the original game speed.
- **Bubble Parameters**: Bubbles must shoot forward horizontally with a specific range before decaying into their vertical rising phase.
- **Enemy AI**: Zen-Chan patrol speeds, edge-turns, and falling-off-platforms timing must match the progressive difficulty of the classic layouts.
- **Screen wrap-around**: Smooth transitioning across borders is a core mechanic. Standard AABB coordinates must instantly wrap player/enemy/bubble positions when crossing viewport limits.

### Component Design
1. **Engine / Game Loop**: Manages the main requestAnimationFrame loop, updating the game state (entities, physics, collisions) at a fixed tick rate (or delta-based) and calling the Renderer.
2. **Entity Component System (ECS-like)**:
   - `Dinosaur (Player)`: Controllable character. Handles keyboard input, movement (left/right, jump, fall/drop), and shooting bubbles.
   - `Enemy`: AI character. Patrols platforms, bounces off walls, and hurts player on collision.
   - `Bubble`: Fired by player. Moves forward, captures enemies on contact, and floats upward.
   - `Fruit (Collectible)`: Spawned when a trapped enemy is popped. Increases score when collected.
3. **Physics / Collision Engine**: Custom axis-aligned bounding box (AABB) 3D collision system to handle platform landing, wall collision, and wrap-around screen boundaries.
4. **Renderer**: Manages Three.js WebGLRenderer, Scene, PerspectiveCamera, and dynamic light sources.
5. **Network System**: WebRTC-based Peer-to-Peer controller. Syncs game state. Host acts as primary authority for enemy positions and global state; Client syncs inputs and position.
6. **UI & State Manager**: Handles the Intro Screen, HUD (lives, score, multiplayer code), High Score screen (persisted via `localStorage`), and Audio controls.

---

## Code Layout
```
/Users/gp/www/Bubble/
├── public/                  # Static assets (sounds, textures)
├── src/
│   ├── main.js              # Application entry point (initializes Vite app / UI)
│   ├── game/
│   │   ├── Engine.js        # Main game engine loop and system orchestrator
│   │   ├── Renderer.js      # Three.js scene setup and rendering
│   │   ├── StageManager.js  # Level geometry, layouts, and progression
│   │   ├── Physics.js       # AABB collision and screen wrap-around
│   │   ├── Player.js        # Dino character (Bub/Bob) physics and actions
│   │   ├── Bubble.js        # Bubble shooting, floating, and trapping
│   │   ├── Enemy.js         # Patrol AI, collision, and state
│   │   ├── Collectible.js   # Score items (fruits) spawned from popped enemies
│   │   └── AudioManager.js  # Sound effects and music controller
│   ├── network/
│   │   ├── PeerConnection.js# WebRTC connection setup, signaling, and data channel
│   │   └── SyncManager.js   # State serialization and deserialization
│   └── ui/
│       ├── UIController.js  # Manages DOM overlays (Menus, HUD, High Scores)
│       └── Storage.js       # LocalStorage wrapper for high-score ladder
├── tests/
│   ├── e2e/                 # Playwright or Node-based E2E test files
│   └── run-tests.js         # Headless browser test runner / orchestrator
├── vite.config.js           # Vite bundler configuration
├── package.json             # NPM dependencies and script commands
└── index.html               # Main HTML container
```

---

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| 1 | M1: Project Setup & Env | Set up Vite, Three.js, package.json, and basic rendering canvas | None | DONE |
| 2 | M2: Player & Platforms | 3D player movement, platforms, gravity, wrap-around, and screen edges | M1 | DONE |
| 3 | M3: Bubbles & Enemies | Bubble shooting, float physics, enemy AI patrolling, and collisions | M2 | DONE |
| 4 | M4: Trapping & Scoring | Enemy capture, pop logic, fruit spawning, stage progression, high-scores | M3 | DONE |
| 5 | M5: WebRTC Multiplayer | P2P synchronization of players, bubbles, enemies, and scores | M4 | DONE |
| 6 | M6: UI & Audio Polish | Intro screen, background music, mute, game-over, and full sound FX | M5 | DONE |
| 7 | M7: Final E2E Pass | 100% E2E test pass, white-box Challenger hardening, and performance | M6, E2E | IN_PROGRESS |

---

## Interface Contracts

### 1. Multiplayer Synchronization Protocol
All WebRTC data channel payloads must follow a structured JSON format:
- **Type**: `state_update` | `spawn_bubble` | `enemy_popped` | `collect_fruit` | `stage_transition`
- **Player State**: `{ id, x, y, z, vx, vy, vz, animationState, score, lives }`
- **Bubble State**: `{ id, x, y, z, state }` (states: `floating`, `trapped`, `popping`)
- **Enemy State**: `{ id, x, y, z, state }` (states: `patrolling`, `trapped`, `dead`)

### 2. Audio Manager Interface
- `playMusic(trackName)`: Starts loop background music.
- `stopMusic()`: Stops playing music.
- `playSound(effectName)`: Plays a single sound effect (e.g. shoot, pop, jump).
- `toggleMute()`: Mutes/unmutes all sounds.

### 3. Physics / Collision Interfaces
- `checkCollision(boxA, boxB)`: Returns boolean for intersection.
- `resolvePlatformCollision(player, platforms)`: Calculates floor collision and updates player position/velocity.
- `wrapBoundaries(position)`: Wraps coordinates when moving off screen edges (classic screen wrap-around).
