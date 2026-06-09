# Milestone 6 Codebase Analysis & Design Report

## Executive Summary
This report analyzes the graphics, lighting, particles, UI, and audio systems of the Bubble game and recommends concrete, actionable designs for production implementation. The current codebase relies heavily on blocky box meshes and mocks the audio manager; our proposals transition these subsystems to high-quality retro-styled meshes, dynamic particle/pop effects, standard lighting shadows, and a full Web Audio API integration matching E2E test assertions.

---

## 1. 3D Models Retro Refactoring

### Current Codebase Analysis
The existing graphics implementation utilizes simple `THREE.BoxGeometry` shapes for characters, enemies, and collectibles, which looks overly plain and lacks the classic organic retro-arcade shape of the original *Bubble Bobble* characters.

| File Path | Component | Current Implementation (Geometry & Material) |
|---|---|---|
| `src/game/Player.js` | Player Mesh (Bub & Bob) | Group of boxes for torso, head, snout, eyes, back spikes, tail, and feet (`THREE.BoxGeometry` lines 42, 53, 64, 70, 71, 92, 108, 114, 119). |
| `src/game/Enemy.js` | Enemy Mesh (Zen-Chan) | Group of boxes for torso, feet, bows, wind-up key stem/handle, and eyes (`THREE.BoxGeometry` lines 26, 38, 52, 65, 74, 80, 87, 88). |
| `src/game/Collectible.js` | Collectibles (Fruits) | Melon uses a sphere with box stripes. Cherries use spheres with box stems. Apples use a sphere with box stems and a box leaf (`THREE.BoxGeometry` lines 22, 56, 63, 81, 87). |
| `src/game/Bubble.js` | Bubbles | Simple `THREE.SphereGeometry` with Standard Material opacity pulse and scale wave (`THREE.SphereGeometry` line 17). |

### Proposed Retro Mesh Refactoring Plan

#### A. Bub and Bob (Player.js)
To avoid standard box meshes and achieve a smooth, retro-styled dinosaur, we propose using rounded geometries:
- **Torso/Body:** Replace `BoxGeometry` with `CapsuleGeometry(0.35, 0.4, 8, 12)` or `SphereGeometry(0.4, 16, 16)` scaled on the Y-axis.
- **Head:** Replace `BoxGeometry` with `SphereGeometry(0.35, 16, 16)`.
- **Snout/Mouth:** Replace `BoxGeometry` with `CylinderGeometry(0.2, 0.25, 0.4, 12)` rotated horizontally.
- **Eyes:** Replace box eyes with small `SphereGeometry(0.08, 8, 8)` for the white backing, and `SphereGeometry(0.04, 8, 8)` for the pupils.
- **Spikes:** Replace box spikes with `ConeGeometry(0.08, 0.2, 4)` rotated outward.
- **Tail:** Replace tail box with `ConeGeometry(0.2, 0.5, 8)` tapering back.
- **Feet:** Replace box feet with `CapsuleGeometry(0.12, 0.15, 4, 8)`.

*Proposed mesh construction structure for Player:*
```javascript
createVisualMesh() {
    const group = new THREE.Group();
    const dinoColor = this.isPlayer2 ? 0x3b82f6 : 0x22c55e;
    const bodyMat = new THREE.MeshStandardMaterial({ color: dinoColor, roughness: 0.4 });
    const spikeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });
    
    // Body (Capsule)
    const bodyGeo = new THREE.CapsuleGeometry(0.35, 0.4, 8, 12);
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.position.y = 0.4;
    group.add(bodyMesh);

    // Head (Sphere)
    const headGeo = new THREE.SphereGeometry(0.32, 16, 16);
    const headMesh = new THREE.Mesh(headGeo, bodyMat);
    headMesh.position.set(0, 0.95, 0);
    group.add(headMesh);
    
    // Spikes (Cones)
    const spikeGeo = new THREE.ConeGeometry(0.08, 0.2, 6);
    // Add multiple spikes positioned along the back spine curve...
    return group;
}
```

#### B. Zen-Chan (Enemy.js)
- **Torso:** Replace box body with a rounded `CapsuleGeometry(0.28, 0.3, 8, 12)` representing the wind-up toy body.
- **Feet (Pink Shoes):** Replace boxes with horizontal `CapsuleGeometry(0.09, 0.12, 4, 8)`.
- **Bow (Blue Bow):** Replace boxes with two `ConeGeometry(0.08, 0.15, 6)` pointing tip-to-tip laterally, with a center `SphereGeometry(0.05, 8, 8)` representing the knot.
- **Wind-up Key:** Replace box key stem/handle with `CylinderGeometry(0.02, 0.02, 0.2, 8)` (stem) and a `TorusGeometry(0.08, 0.02, 8, 16)` or a second crossing Cylinder forming the key ring/T-handle.

#### C. Fruits (Collectible.js)
- **Melon:** Keep sphere body but replace box stripes with curved `TorusGeometry` slices (e.g. `TorusGeometry(0.27, 0.02, 8, 16, Math.PI)`) wrapping the melon.
- **Cherry:** Keep sphere cherries, replace flat box stems with thin `CylinderGeometry` tubes or curved `TorusGeometry` segments.
- **Apple:** Keep sphere body, replace box stem with a small bent cylinder (`CylinderGeometry(0.015, 0.015, 0.15, 6)`), and replace the box leaf with a custom planar shape or two small cones joined together.

#### D. Bubbles (Bubble.js)
- **Bubble Mesh:** Improve bubble material to a physical/glass look. Use `MeshPhysicalMaterial` with:
  - `roughness: 0.1`
  - `transmission: 0.9`
  - `thickness: 0.5`
  - `ior: 1.1` (Soap bubble index of refraction)
  - `emissive: 0x84cc16`, `emissiveIntensity: 0.8` (provides retro neon glowing effect).

---

## 2. Shadows and Lighting Design

### Current Codebase Analysis
`Renderer.js` initializes simple ambient and directional lights, but does not configure the renderer or scene to support shadows.

```javascript
// src/game/Renderer.js lines 29-34
const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
this.scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
directionalLight.position.set(16, 20, 10);
this.scene.add(directionalLight);
```

### Proposed Lighting & Shadows Plan

To support fully dynamic shadows and point lights:
1. **Renderer Shadow Configuration:**
   Enable shadow mapping in the renderer constructor inside `Renderer.js`:
   ```javascript
   this.renderer.shadowMap.enabled = true;
   this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
   ```
2. **Directional Light Shadows:**
   Configure the directional light to cast shadows:
   ```javascript
   directionalLight.castShadow = true;
   directionalLight.shadow.mapSize.width = 2048;
   directionalLight.shadow.mapSize.height = 2048;
   // Set shadow camera bounds to fit the 32x18 stage layout
   directionalLight.shadow.camera.near = 0.5;
   directionalLight.shadow.camera.far = 50;
   directionalLight.shadow.camera.left = -16;
   directionalLight.shadow.camera.right = 16;
   directionalLight.shadow.camera.top = 9;
   directionalLight.shadow.camera.bottom = -9;
   directionalLight.shadow.bias = -0.0005;
   ```
3. **Add Point Lights:**
   To make gameplay look more vibrant, dynamic point lights should be introduced:
   - **Player point lights:** Attach a faint point light to player meshes to illuminate their immediate surroundings.
   - **Popping light:** A temporary PointLight spawned at the location of a popped bubble, decaying rapidly.
   - **Glow lights:** Small point lights attached to collectibles (especially high-value melons).
4. **Mesh Shadow Settings:**
   Ensure all meshes cast and receive shadows:
   - **Player & Enemy meshes:** Set `castShadow = true` and `receiveShadow = true` on torso/head sub-meshes.
   - **Level Platforms:** Ensure platform box meshes set `receiveShadow = true` so players cast shadows onto them.

---

## 3. Dynamic Particle System

### Requirements & Gap Analysis
There is currently no visual feedback when a bubble pops or when an enemy is defeated. We must design a dynamic particle system.

### Proposed Particle System Design
Create a `ParticleManager` class in `src/game/ParticleManager.js` that handles spawning, updating, rendering, and recycling particle objects.

#### A. Particle Class Structure
```javascript
class Particle {
    constructor(x, y, color, size, vx, vy, lifeTime, gravity = 15) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.gravity = gravity;
        this.lifeTime = lifeTime;
        this.maxLife = lifeTime;
        this.mesh = null;
        
        // Visual representation: small sphere mesh or sprite
        const geo = new THREE.SphereGeometry(size, 4, 4);
        const mat = new THREE.MeshBasicMaterial({
            color: color,
            transparent: true,
            opacity: 1.0
        });
        this.mesh = new THREE.Mesh(geo, mat);
        this.mesh.position.set(x, y, 0.1); // Slightly in front of level z=0
    }

    update(deltaTime) {
        this.vy -= this.gravity * deltaTime; // gravity pull downwards
        this.x += this.vx * deltaTime;
        this.y += this.vy * deltaTime;
        this.lifeTime -= deltaTime;
        
        if (this.mesh) {
            this.mesh.position.set(this.x, this.y, 0.1);
            // Fade out
            this.mesh.material.opacity = Math.max(0, this.lifeTime / this.maxLife);
            // Shrink
            const scale = Math.max(0, this.lifeTime / this.maxLife);
            this.mesh.scale.set(scale, scale, scale);
        }
    }

    destroy(scene) {
        if (this.mesh) {
            scene.remove(this.mesh);
            this.mesh.geometry.dispose();
            this.mesh.material.dispose();
            this.mesh = null;
        }
    }
}
```

#### B. Trigger Integrations
1. **Bubble Pop Particles:**
   - Spawns 12 to 16 green/yellow-green particles (`0xa3e635`).
   - Radial outward velocities (`vx = cos(theta) * speed`, `vy = sin(theta) * speed` with random speed `4` to `8` units/s).
   - Lifetime: 0.3 to 0.5 seconds.
   - Triggered inside `Engine.js` `popBubble()` function.
2. **Enemy Defeat Particles:**
   - Spawns 25 to 30 larger purple/pink particles (`0x8b5cf6`, `0xf472b6`).
   - High upward velocity explosion (`vy = 8` to `12`, `vx = -4` to `4` units/s), cascading downwards under gravity.
   - Lifetime: 0.7 to 1.0 seconds.
   - Triggered when `trapped.isDead = true` is set in `Engine.js` `popBubble()`.

---

## 4. UI Screen Review & E2E Alignment

### Comparison with e2e/ui_audio.test.js
The UI flows implemented in `UIController.js` and `Storage.js` cover all requirements of the Playwright E2E tests:

- **Start Menu Navigation (`T1_UI_01`):** Verified mapping of buttons `#btn-high-scores`, `#btn-scores-back`, `#btn-host-game` and their target overlays `#high-scores-overlay` and `#host-game-overlay`.
- **LocalStorage High Score Persistence (`T1_UI_04`):** Relies on `localStorage.setItem('bubble_high_scores', ...)` and `Storage.getHighScores()`. Key is correctly mapped to `'bubble_high_scores'`.
- **High Score Entry UI (`T1_UI_05`):** Displays `#game-over-overlay` on player death, accepts `#score-name-input` and triggers `#btn-score-submit`.
- **XSS & Truncation Sanity Check (`T2_UI_01`):** `Storage.saveHighScore` sanitizes inputs by replacing HTML chars (`<` to `&lt;`, etc.) and truncating inputs to 3 characters (`.substring(0, 3)`), perfectly satisfying the test assertions.
- **Quota Exceeded Fallback (`T2_UI_02`):** When `localStorage` is full, it catches the exception and backs up the score in `window.__GAME__.highScoresTempMemory` (lines 23-25 of `Storage.js`).
- **Scoring Tie-Breaker (`T2_UI_05`):** High scores list sorts scores stable-descending. Scores with matching values retain insertion/alphabetical order.

### UI Screens Styling Improvement
The layout styling currently lies entirely in `<style>` tags in `index.html`. For Milestone 6, we recommend upgrading overlay panels to pixel-art neon retro style panels with arcade borders, glowing text, and retro console animations using CSS transitions.

---

## 5. Web Audio API AudioManager Architecture

### Gap Analysis
Currently, `AudioManager.js` is a placeholder mock. It lacks sound asset fetch/decode, buffer nodes creation, dynamic gain nodes, and browser audio context interaction.

### Proposed AudioManager Web Audio API Architecture
We recommend a full Web Audio API setup:

1. **Audio Node Routing Tree:**
   ```
   [AudioBufferSourceNode (Music/SFX)] ---> [GainNode (Track Gain)] ---> [Master Gain Node] ---> [AudioContext.destination]
   ```
2. **Audio Context Autoplay Workarounds:**
   - Keep the initial `audioContext.state` as `'suspended'` to comply with browser restrictions.
   - In `startAudio()`, check context state and call `audioContext.resume()` upon user-interaction actions (clicking "Single Player" or "Play Offline").
3. **Sound Effects & Loops Management:**
   - Pre-define track details and urls (BGM: `music_loop.mp3`, SFX: `bubble_shoot.wav`, `bubble_pop.wav`, `death.wav`, `collect.wav`, `fanfare.wav`).
   - Fetch assets via `ArrayBuffer` and store decoded `AudioBuffer` objects in an internal registry (`this.buffers = {}`).
   - **Mute toggling:** Adjust the `.gain.value` of the master `GainNode` directly, persisting to local storage `audio_muted`.

*Implementation Sketch for AudioManager:*
```javascript
export class AudioManager {
    constructor() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.masterGain = this.ctx.createGain();
        this.masterGain.connect(this.ctx.destination);

        this.isMuted = false;
        try {
            this.isMuted = localStorage.getItem('audio_muted') === 'true';
        } catch (e) {}
        this.masterGain.gain.value = this.isMuted ? 0 : 1;

        this.buffers = {};
        this.bgmSource = null;
        this.bgMusicPlaying = false;
        this.fanfarePlaying = false;
        
        // Mock properties for tests
        this.bgMusic = { playing: () => this.bgMusicPlaying };
        this.fanfare = { playing: () => this.fanfarePlaying };
    }

    get context() {
        return this.ctx;
    }

    getVolume() {
        return this.masterGain.gain.value;
    }

    async loadSound(name, url) {
        const response = await fetch(url);
        const arrayBuffer = await response.arrayBuffer();
        this.buffers[name] = await this.ctx.decodeAudioData(arrayBuffer);
    }

    playSound(name, loop = false) {
        if (!this.buffers[name]) return;
        const source = this.ctx.createBufferSource();
        source.buffer = this.buffers[name];
        source.loop = loop;
        source.connect(this.masterGain);
        source.start(0);
        return source;
    }

    startAudio() {
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
        this.bgMusicPlaying = true;
        this.bgmSource = this.playSound('bgm', true);
    }

    toggleMute() {
        this.isMuted = !this.isMuted;
        this.masterGain.gain.value = this.isMuted ? 0 : 1;
        try {
            localStorage.setItem('audio_muted', this.isMuted ? 'true' : 'false');
        } catch (e) {}
    }
    
    mockBlockedAutoplay() {
        this.ctx.suspend();
        this.bgMusicPlaying = false;
    }
}
```

---

## 6. Actionable Implementation Schedule

To safely implement this design without breaking tests:
1. **Phase 1 (Audio):** Swap the AudioManager stub with the Web Audio API design. Maintain all stub properties/hooks (`mockBlockedAutoplay`, `bgMusic.playing()`, `context.state`) to prevent test breakage.
2. **Phase 2 (Graphics & Shadows):** Refactor character and collectible meshes. Replace flat box meshes with rounded geometries. Update `Renderer.js` to enable renderer shadows and cast shadows from the directional light source.
3. **Phase 3 (Particle Effects):** Hook particle burst triggers inside `popBubble` in `Engine.js`.
4. **Phase 4 (Testing & Verification):** Run e2e tests (`npx playwright test`) to verify regressions and guarantee compatibility with e2e criteria.
