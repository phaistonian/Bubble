# Handoff Report - Milestone 2 Exploration & Design

## 1. Observation
- **Three.js Configuration**: In `src/main.js` (lines 81-82), the camera is initialized as a PerspectiveCamera:
  ```javascript
  appState.camera = new THREE.PerspectiveCamera(fov, aspect, near, far);
  appState.camera.position.set(0, 0, 10);
  ```
- **World Coordinate Constraints**:
  - `tests/e2e/scenarios.test.js` (line 161) teleports the player's X coordinate to `30`:
    ```javascript
    window.__GAME__.player.x = 30;
    ```
  - `tests/e2e/movement.test.js` (line 78) wraps the player near the right edge:
    ```javascript
    window.__GAME__.player.x = window.__GAME__.world.width - 1;
    ```
  - `tests/e2e/movement.test.js` (lines 91-92 and 98) falls/wraps player from bottom to top:
    ```javascript
    window.__GAME__.player.y = 0.5;
    window.__GAME__.player.vy = -5;
    ...
    expect(wrappedY).toBeGreaterThan(window.__GAME__.world.height - 5);
    ```
- **Platform Attributes and Types**:
  - `tests/e2e/movement.test.js` (line 104) reads platforms:
    ```javascript
    const plat = window.__GAME__.world.platforms[0];
    ```
  - `tests/e2e/scoring.test.js` (lines 159-165) sets and spawns fruits on solid and pass-through platforms:
    ```javascript
    const platSolid = window.__GAME__.world.platforms[0];
    platSolid.isPassThrough = false;
    ...
    const platPass = window.__GAME__.world.platforms[1];
    platPass.isPassThrough = true;
    ```
- **Keys Simulated**:
  - `tests/e2e/movement.test.js` uses `'ArrowRight'` (line 28), `'ArrowLeft'` (line 36), `'Space'` (line 48), and `'ArrowDown'` (line 66).
  - `tests/e2e/bubbles.test.js` uses `'KeyX'` (line 28) for shooting.

---

## 2. Logic Chain
1. Since the test in `scenarios.test.js:161` sets player `x = 30` without wrapping, the horizontal boundary `world.width` must be greater than `30`.
2. Since `movement.test.js:98` expects wrapped Y to be `> world.height - 5`, the vertical boundary `world.height` must be greater than `5` (ideally $\ge 15$).
3. To maintain a standard $16:9$ viewport scaling while accommodating a width of $>30$, a resolution of `width = 32` and `height = 18` is selected.
4. Because the player Y position wraps at `y < 0` to `y + world.height` (implied by gravity pulling $-Y$), the bottom of the screen corresponds to $Y = 0$, and the top corresponds to $Y = \text{world.height}$.
5. Therefore, the coordinate system maps the bottom-left corner of the playable stage to $(0,0,0)$ and top-right to $(\text{width}, \text{height}, 0)$.
6. Instantiating the camera at $(\text{width}/2, \text{height}/2, Z)$ looking at $(\text{width}/2, \text{height}/2, 0)$ properly centers the rendering screen inside the window viewport.

---

## 3. Caveats
- **Z-Axis Depth**: The depth ($Z$-axis) coordinate system is not explicitly checked or boundary-asserted by E2E tests, which only evaluate $X$ and $Y$ parameters. However, all platform and player objects should default to a depth of $1.0$ or $2.0$ with $Z = 0$ for proper 3D volume rendering and AABB collision resolution.
- **Aspect Ratio Adaptability**: Although $16:9$ fits the coordinates perfectly, if the browser window aspect ratio is tall (e.g. mobile portrait), some horizontal boundaries might clip unless camera distance $Z$ or FOV is dynamically scaled.

---

## 4. Conclusion
- A coordinate system where `world.width = 32` and `world.height = 18` is recommended.
- The player bounding box must have a width of `1.0` and height of `1.6`.
- `window.__GAME__` must be fully populated with properties and methods matching the extracted list.
- An implementation plan has been written to `/Users/gp/www/Bubble/.agents/sub_orch_m2/explorer_analysis.md`.

---

## 5. Verification Method
- **Analysis File Inspection**: Verify `/Users/gp/www/Bubble/.agents/sub_orch_m2/explorer_analysis.md` exists and contains the design specifications and coordinate mapping tables.
- **Unit/Test Command**: Execute the E2E verification setup command to ensure tests compile:
  ```bash
  npm run test:verify -- --dev
  ```
  *(Note: This is expected to skip feature tests since `window.__GAME__` is not yet populated in the source code, but the canvas loading check should pass with exit code 0).*
