# Bubble Bobble 3D - Milestone 2 Codebase Analysis & Design Report

## Executive Summary
This report presents an in-depth analysis of the Bubble Bobble 3D codebase and E2E test suite (`tests/e2e/*.test.js`) to support **Milestone 2 (Player & Platforms)** implementation. It defines the world coordinates, outlines key input capture mechanisms, catalogues all methods and properties expected on `window.__GAME__` across all E2E test suites, and proposes solid design specifications for `Player.js`, `Physics.js`, and `StageManager.js`.

---

## 1. World Dimensions and Constraints
E2E tests verify the boundary conditions and wrap-around physics by inspecting `window.__GAME__.world.width` and `window.__GAME__.world.height`.
- **Width (`world.width`)**: 
  - Must be greater than `30`. In `tests/e2e/multiplayer.test.js` and `tests/e2e/scenarios.test.js`, the tests evaluate and teleport the player's X-position directly to `25` and `30` without wrapping.
  - **Proposed Value**: `32`. This provides a stable horizontal space compatible with all test positions.
- **Height (`world.height`)**: 
  - Must be greater than `15` to support vertical falling wraps. In `tests/e2e/combinations.test.js`, tests verify that falling from bottom wraps the player to `y > world.height - 3`.
  - **Proposed Value**: `18`. This aligns with a standard $16:9$ aspect ratio when mapped to a width of `32`.
- **Wrapping Physics Rules**:
  - **Horizontal**: If $x < 0 \implies x += \text{width}$; if $x \ge \text{width} \implies x -= \text{width}$.
  - **Vertical**: If $y < 0 \implies y += \text{height}$; if $y \ge \text{height} \implies y -= \text{height}$.

---

## 2. Coordinate System, Platforms, and Bounding Boxes

### 2.1 Proposed Coordinate Mapping
We map the gameplay space directly to the Three.js 3D space:
- **X-Axis (Horizontal)**: Range `[0, world.width]` (moving right is positive X, moving left is negative X).
- **Y-Axis (Vertical)**: Range `[0, world.height]` (upwards is positive Y, downwards is negative Y). Gravity operates in the $-Y$ direction.
- **Z-Axis (Depth)**: Centered around $Z = 0$ (for the 3D depth of characters/platforms).
- **Camera Configuration**:
  - The camera in `src/main.js` is set as `PerspectiveCamera(60, aspect, 0.1, 1000)`.
  - To view the entire screen space, the camera will be positioned at:
    $$\mathbf{P}_{\text{cam}} = \left( \frac{\text{width}}{2},\, \frac{\text{height}}{2},\, Z_{\text{distance}} \right)$$
    looking directly at the target:
    $$\mathbf{T}_{\text{cam}} = \left( \frac{\text{width}}{2},\, \frac{\text{height}}{2},\, 0 \right)$$
    where $Z_{\text{distance}} \approx 16$ to fit the coordinate bounds nicely.

### 2.2 Platform Layouts
Platforms are defined as 3D boxes with center coordinates $(x, y, z)$ and dimensions $(\text{width}, \text{height}, \text{depth})$.
There are two platform categories:
1. **Solid Platforms (`isPassThrough = false`)**: Act as completely rigid objects. Collisions are resolved from all sides (top, bottom, left, right).
2. **Pass-Through Platforms (`isPassThrough = true`)**: Thin platforms.
   - Ignore collision when the player is moving upward ($v_y > 0$).
   - Ignore collision when the player triggers a drop-down (`ArrowDown` + `Space` keys).
   - Resolve collision (land player) only when the player is falling ($v_y \le 0$) and the bottom of their bounding box is at or slightly above the platform top surface.
   - **Fruit Interaction**: Collectible fruits fall *through* pass-through platforms but land on solid platforms.

### 2.3 Player Bounding Box
- **Dimensions**: $\text{width} = 1.0$, $\text{height} = 1.6$, $\text{depth} = 1.0$.
- **Pivot Point**: Located at the center-bottom of the player bounding box (making landing coordinate resolution simpler: player $y$ matches platform top surface $y + \text{half-height}$).

### 2.4 Visual Representations
- **Player**: A distinct 3D Group consisting of colored boxes/cylinders representing the dinosaur (e.g. green body, orange spine, white eyes).
- **Solid Platforms**: Dark slate gray (`0x334155`) blocks.
- **Pass-Through Platforms**: Translucent cyan or light blue thin plates.

---

## 3. Keyboard Input Capture and Handling
E2E tests generate standard DOM keyboard events on the `window` object. Controls must capture:
- **Left**: `ArrowLeft` or `KeyA`.
- **Right**: `ArrowRight` or `KeyD`.
- **Down**: `ArrowDown` or `KeyS`.
- **Jump**: `Space`.
- **Shoot**: `KeyX`.

### 3.1 Input Logic Constraints
- **Opposing Inputs**: If both left and right keys are active, the horizontal velocity should resolve to `0` or the most recently pressed direction (to prevent jitter or double-acceleration).
- **Jump Spam Prevention**: Only register jump if `isGrounded === true`. Ignore subsequent jump inputs until the player has landed.
- **Drop Down Platform Trigger**: Register when `ArrowDown`/`KeyS` is down and `Space` is pressed. This sets a temporary ignore flag for the current platform collider.

---

## 4. `window.__GAME__` API Contracts (All E2E Test Files)

To satisfy all 87 E2E tests, the global `window.__GAME__` object must expose the following attributes and methods:

| Component | Property / Method | Type | Description |
| :--- | :--- | :--- | :--- |
| **Global** | `mode` | `string` | `'single_player'` or `'multiplayer_host'` / `'multiplayer_client'` |
| | `fps` | `number` | Frame rate counter (must remain $>45$ under stress) |
| | `score` | `number` | Player's current score |
| | `scoreMultiplier` | `number` | Active bubble chain pop multiplier |
| | `levelTimer` | `number` | Remaining level time (triggers enraged state when $\le 0$) |
| | `stageState` | `string` | `'playing'` or `'cleared'` |
| | `checkStageClear()` | `function` | Assesses if all level enemies are defeated |
| | `updateGameState()` | `function` | Ticks game-over check and other transitions |
| | `startGame()` | `function` | Starts the gameplay loops |
| | `exitToMainMenu()` | `function` | Cleans up and returns to title menu |
| | `triggerGameOver()` | `function` | Forces the Game Over screen overlay |
| | `saveHighScore(name, score)`| `function` | Writes high scores to `localStorage` (handles quota errors) |
| | `highScoresTempMemory` | `array` | Temporary memory array for high-scores if storage quota is full |
| **Player** | `player` | `object` | Player 1 state (`x`, `y`, `vx`, `vy`, `facing`, `isGrounded`, `lives`, `isInvincible`, `width`, `height`) |
| | `player1` | `object` | Co-op Local Player 1 |
| | `player2` | `object` | Co-op Local Player 2 |
| | `remotePlayer` | `object` | Client peer player state for WebRTC sync |
| **World** | `world` | `object` | Contains world configuration |
| | `world.width` | `number` | Width boundary (`32`) |
| | `world.height` | `number` | Height boundary (`18`) |
| | `world.platforms` | `array` | Array of platform objects (`x`, `y`, `width`, `height`, `isPassThrough`, `mesh`) |
| **Enemies**| `enemies` | `array` | Active level enemies. Each enemy has: `x`, `y`, `vx`, `vy`, `isDead`, `isAngry`, `isTrapped`, `trappedBy`, `jitterCount` |
| | `trapEnemy(enemy)` | `function` | Traps the specified enemy in a bubble |
| **Bubbles**| `bubbles` | `array` | Active bubbles list. Bubble has: `x`, `y`, `isTrapped`, `age` |
| | `maxBubbles` | `number` | Maximum allowed active bubbles (e.g. `10`) |
| | `spawnBubble()` | `function` | Fires a bubble in the player's facing direction |
| | `spawnBubbleAt(x, y)` | `function` | Spawns a bubble at direct coordinates |
| | `popBubble(bubble)` | `function` | Pops a trapped bubble, triggers fruit spawning |
| **Fruits** | `fruits` | `array` | Spawned fruit collectibles (`x`, `y`, `value`, `mesh`) |
| | `spawnFruitAt(x, y)` | `function` | Spawns a fruit at the coordinates |
| | `checkFruitCollisions()` | `function` | Checks fruit overlapping with player for score collection |
| **Multiplayer**| `multiplayer` | `object` | WebRTC helper controller |
| | `multiplayer.connectionState`| `string` | `'disconnected'`, `'connecting'`, or `'connected'` |
| | `multiplayer.localOffer` | `string` | Outgoing SDP connection code |
| | `multiplayer.localAnswer` | `string` | Incoming SDP connection code |
| | `multiplayer.waitingForClientReady`| `boolean`| True if host is waiting for client load confirmation |
| | `multiplayer.setNetworkCondition(cond)`| `function` | Simulates latency (ms) and packet loss (%) |
| | `multiplayer.sendStateUpdate(data)`| `function` | Serializes and throttles peer state packets |
| | `multiplayer.receivedUpdatesCount`| `number` | Number of state updates parsed |
| | `multiplayer.simulateTimeout()`| `function` | Simulates WebRTC handshake timing out |
| | `hostShootBubble(x)` | `function` | Host-side remote bubble shoot arbiter |
| | `clientShootBubble(x)` | `function` | Client-side remote bubble shoot arbiter |
| **Audio** | `audioManager` | `object` | AudioManager module instance |
| | `audioManager.isMuted` | `boolean` | Loop mute state indicator |
| | `audioManager.context` | `object` | `AudioContext` wrapper containing `.state` |
| | `audioManager.bgMusic` | `object` | Loop audio wrapper exposing `.playing()` |
| | `audioManager.fanfare` | `object` | Fanfare audio wrapper exposing `.playing()` |
| | `audioManager.getVolume()` | `function` | Returns active gain volume |
| | `audioManager.onPlaySound` | `function` | Debug hook callback for intercepting SFX triggers |

---

## 5. Proposed Design for Modules

### 5.1 Player Module (`src/game/Player.js`)
Manages player parameters, movement controls, invincibility status, and 3D graphics mesh assembly.

```javascript
import * as THREE from 'three';

export class Player {
    constructor(x, y, z, scene) {
        this.x = x;
        this.y = y;
        this.z = z;
        this.vx = 0;
        this.vy = 0;
        this.vz = 0;
        
        this.width = 1.0;
        this.height = 1.6;
        this.depth = 1.0;
        
        this.facing = 'right';
        this.isGrounded = false;
        this.isInvincible = false;
        this.invincibilityTimer = 0;
        this.lives = 3;
        
        this.isCollidingWithRemote = false;

        this.mesh = this.createVisualMesh();
        this.mesh.position.set(this.x, this.y, this.z);
        scene.add(this.mesh);
    }

    createVisualMesh() {
        // Assembles dinosaur character using basic shapes
        const group = new THREE.Group();
        
        // Body (Green box)
        const bodyGeo = new THREE.BoxGeometry(this.width, this.height, this.depth);
        const bodyMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.4 });
        const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
        bodyMesh.position.y = this.height / 2; // Center-bottom pivot
        group.add(bodyMesh);
        
        // Eyes (White box)
        const eyeGeo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
        const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
        const eyeMesh = new THREE.Mesh(eyeGeo, eyeMat);
        eyeMesh.position.set(0.3, this.height - 0.3, 0.4);
        group.add(eyeMesh);
        
        return group;
    }

    updateControls(keys) {
        const speed = 6;
        
        // Horizontal Movement
        const left = keys['ArrowLeft'] || keys['KeyA'];
        const right = keys['ArrowRight'] || keys['KeyD'];
        
        if (left && !right) {
            this.vx = -speed;
            this.facing = 'left';
        } else if (right && !left) {
            this.vx = speed;
            this.facing = 'right';
        } else {
            this.vx = 0;
        }

        // Jump Movement
        const jump = keys['Space'];
        if (jump && this.isGrounded) {
            this.vy = 12; // Initial jump velocity
            this.isGrounded = false;
        }
    }

    update(deltaTime) {
        if (this.isInvincible) {
            this.invincibilityTimer -= deltaTime;
            if (this.invincibilityTimer <= 0) {
                this.isInvincible = false;
                this.mesh.visible = true;
            } else {
                // Blinking effect
                this.mesh.visible = Math.floor(this.invincibilityTimer * 10) % 2 === 0;
            }
        }
    }

    takeDamage() {
        if (this.isInvincible) return;
        this.lives--;
        this.isInvincible = true;
        this.invincibilityTimer = 2.0; // 2 seconds of invincibility
    }

    destroy(scene) {
        scene.remove(this.mesh);
    }
}
```

### 5.2 StageManager Module (`src/game/StageManager.js`)
Extracts stage layout configurations and coordinates level building/clearing within the Three.js scene.

```javascript
import * as THREE from 'three';

export class StageManager {
    constructor(scene) {
        this.scene = scene;
        this.currentStage = 1;
        this.state = 'playing';
        this.platforms = [];
    }

    loadLayout(layout) {
        this.clearStage();
        this.state = 'playing';

        // Graceful error fallbacks for malformed layouts
        if (!layout || !layout.playerSpawn) {
            console.warn('Warning: Missing player spawn coordinates in layout configuration. Defaulting to (0, 0, 0).');
            // Notify game engine to default player positions
            layout = layout || {};
            layout.playerSpawn = { x: 0, y: 0, z: 0 };
        }

        // Load Platforms
        if (layout.platforms) {
            layout.platforms.forEach(platData => {
                const isPassThrough = !!platData.isPassThrough;
                const width = platData.width || 4;
                const height = platData.height || 0.5;
                const depth = platData.depth || 2;
                
                // Geometry & Material
                const geo = new THREE.BoxGeometry(width, height, depth);
                const mat = new THREE.MeshStandardMaterial({
                    color: isPassThrough ? 0x0ea5e9 : 0x475569, // Cyan thin vs Slate dark
                    transparent: isPassThrough,
                    opacity: isPassThrough ? 0.7 : 1.0,
                    roughness: 0.6
                });
                
                const mesh = new THREE.Mesh(geo, mat);
                mesh.position.set(platData.x, platData.y, platData.z || 0);
                this.scene.add(mesh);
                
                this.platforms.push({
                    x: platData.x,
                    y: platData.y,
                    z: platData.z || 0,
                    width: width,
                    height: height,
                    depth: depth,
                    isPassThrough: isPassThrough,
                    mesh: mesh
                });
            });
        }
        
        return layout.playerSpawn;
    }

    clearStage() {
        this.platforms.forEach(plat => {
            this.scene.remove(plat.mesh);
        });
        this.platforms = [];
    }

    nextStage() {
        this.currentStage++;
        // Fetch and return the corresponding layout for currentStage (1, 2, or 3)
    }
}
```

### 5.3 Physics Module (`src/game/Physics.js`)
Implements gravity, AABB collision resolution (handling corners and pass-through states), and screen wrap-around.

```javascript
export class Physics {
    static applyGravity(player, deltaTime) {
        const gravity = -30; // Negative Y acceleration
        player.vy += gravity * deltaTime;
        
        // Terminal velocity cap
        if (player.vy < -25) {
            player.vy = -25;
        }
    }

    static resolveCollisions(player, platforms, keys) {
        // Perform standard vertical and horizontal checks
        const pLeft = player.x - player.width / 2;
        const pRight = player.x + player.width / 2;
        const pBottom = player.y; // bottom aligned pivot
        const pTop = player.y + player.height;

        player.isGrounded = false;
        
        // Check for pass-through platform drop down input trigger
        const isDroppingDown = (keys['ArrowDown'] || keys['KeyS']) && keys['Space'];

        for (const plat of platforms) {
            const platLeft = plat.x - plat.width / 2;
            const platRight = plat.x + plat.width / 2;
            const platBottom = plat.y - plat.height / 2;
            const platTop = plat.y + plat.height / 2;

            // X-Axis overlap
            const overlapX = pRight > platLeft && pLeft < platRight;
            // Y-Axis overlap
            const overlapY = pTop > platBottom && pBottom < platTop;

            if (overlapX && overlapY) {
                if (plat.isPassThrough) {
                    // Pass-Through mechanics:
                    // Only collide if falling downwards, player bottom is above platform top, and not dropping down
                    if (player.vy <= 0 && pBottom >= platTop - 0.25 && !isDroppingDown) {
                        player.y = platTop;
                        player.vy = 0;
                        player.isGrounded = true;
                    }
                } else {
                    // Solid Platform mechanics:
                    // Determine overlap depth on both axes to find shortest resolution vector
                    const overlapWidth = Math.min(pRight - platLeft, platRight - pLeft);
                    const overlapHeight = Math.min(pTop - platBottom, platTop - pBottom);

                    if (overlapWidth < overlapHeight) {
                        // Resolve horizontally: push player away
                        if (player.x < plat.x) {
                            player.x -= overlapWidth;
                        } else {
                            player.x += overlapWidth;
                        }
                        player.vx = 0;
                    } else {
                        // Resolve vertically
                        if (player.vy <= 0) {
                            // Landed on top
                            player.y = platTop;
                            player.vy = 0;
                            player.isGrounded = true;
                        } else {
                            // Hit ceiling
                            player.y = platBottom - player.height;
                            player.vy = 0;
                        }
                    }
                }
            }
            
            // Corner snagging resolution logic (T2_MOVE_01)
            // If the player jumps upward and catches a corner within a threshold,
            // slip them smoothly onto the top of the platform.
            if (!plat.isPassThrough && player.vy > 0) {
                const snagThreshold = 0.25;
                if (Math.abs(pRight - platLeft) < snagThreshold && pTop > platBottom && pBottom < platTop) {
                    player.x = platLeft - player.width / 2 - 0.05; // slip to the left edge
                } else if (Math.abs(pLeft - platRight) < snagThreshold && pTop > platBottom && pBottom < platTop) {
                    player.x = platRight + player.width / 2 + 0.05; // slip to the right edge
                }
            }
        }
    }

    static wrapBoundaries(player, worldWidth, worldHeight) {
        // Horizontal Wrap-Around
        if (player.x < 0) {
            player.x += worldWidth;
        } else if (player.x >= worldWidth) {
            player.x -= worldWidth;
        }

        // Vertical Wrap-Around
        if (player.y < 0) {
            player.y += worldHeight;
        } else if (player.y >= worldHeight) {
            player.y -= worldHeight;
        }
    }
}
```

---

## 6. Implementation & Integration Plan in `src/main.js`

To successfully tie the modules together:
1. **Instantiation**:
   - Create instances of `Player` and `StageManager` inside the `init()` function of `src/main.js`.
   - Setup a key listener that updates a global `keysPressed = {}` state map on window `keydown` and `keyup` events.
2. **Game Loop Integration**:
   - In `animate()`, extract the delta time since the last frame using Three.js `Clock.getDelta()`.
   - Update player controls: `player.updateControls(keysPressed)`.
   - Apply gravity: `Physics.applyGravity(player, deltaTime)`.
   - Update velocities: `player.x += player.vx * deltaTime; player.y += player.vy * deltaTime;`.
   - Check and resolve collisions: `Physics.resolveCollisions(player, stageManager.platforms, keysPressed)`.
   - Apply wrapping: `Physics.wrapBoundaries(player, worldWidth, worldHeight)`.
   - Update Three.js visual mesh position: `player.mesh.position.set(player.x, player.y, player.z)`.
3. **Automated Test Hooking**:
   - Expose the instantiated state to the global hook:
     ```javascript
     window.__GAME__ = {
         player: player,
         world: {
             width: 32,
             height: 18,
             platforms: stageManager.platforms
         },
         stageManager: stageManager,
         enemies: [], // to be populated in M3
         bubbles: [], // to be populated in M3
         fruits: []   // to be populated in M4
     };
     ```
