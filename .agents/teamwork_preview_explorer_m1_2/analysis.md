# Analysis and Recommendation Report — `src/main.js` Design & Implementation Plan

This report details the architectural design and code implementation plan for `src/main.js` as part of **Milestone 1: Project Setup & Env**.

---

## 1. Context and Problem Boundary
The goal of Milestone 1 is to set up a clean, running project skeleton for "Bubble Bobble 3D". The project is built as a single-page HTML5 application using Vite and Three.js.
As the codebase entry point, `src/main.js` must initialize the Three.js rendering context, establish the basic 3D scene geometry and lighting, and provide proof-of-concept visual rendering (a rotating green cube representing the player dinosaur) with robust resizing and error-handling.

---

## 2. Design Considerations

### 2.1 DOM & Canvas Binding
- **Target Element**: The canvas is queried via `document.getElementById('game-canvas')`.
- **Fallback / Error Handling**: If the canvas element is missing, a clear runtime error is thrown, and a user-friendly modal/overlay is appended to the DOM.

### 2.2 WebGL Capabilities & Renderer Initialization
- **Antialiasing**: Enabled (`antialias: true`) for smoother rendering of geometries on modern high-DPI displays.
- **Pixel Ratio**: Capped at `Math.min(window.devicePixelRatio, 2)` to avoid performance degradation on high-density displays (e.g., Retina screens).
- **Graceful WebGL Failures**: If WebGL is disabled or unsupported in the environment, the `THREE.WebGLRenderer` constructor will throw. We catch this error to present a fallback message to the user rather than leaving a blank screen.

### 2.3 Camera and Lighting
- **Camera**: A `THREE.PerspectiveCamera` with a standard $60^\circ$ Field of View (FOV) positioned at $Z = 10$ to frame the scene nicely.
- **Lighting**: 
  - `AmbientLight` (intensity: 0.4) to prevent pitch-black shadows and ensure overall visibility.
  - `DirectionalLight` (intensity: 0.8) positioned at $(5, 5, 5)$ to define depth, highlights, and shadow gradients across the mesh surfaces.

### 2.4 Test Mesh (Dino Placeholder)
- A simple green box representing the classic dinosaur character (`color: 0x22c55e`).
- Material: `THREE.MeshStandardMaterial` to demonstrate interaction with scene light sources (unlike `MeshBasicMaterial`, which ignores lights).

### 2.5 Responsiveness & Resizing
- Listens to the window `resize` event.
- Updates camera aspect ratio (`camera.aspect`), updates projection matrix (`camera.updateProjectionMatrix()`), and updates renderer size (`renderer.setSize()`).

### 2.6 Hooks for E2E Test Automation
- To facilitate E2E tests and health-checks (designed by Explorer 3 and Test Infra 1), the application will expose its state globally via `window.__THREE_APP__` in development environments. This allows test scripts to programmatically inspect if the scene, camera, and renderer were initialized successfully.

---

## 3. Proposed Code Implementation for `src/main.js`

Here is the recommended complete, self-contained implementation code for `src/main.js`. It contains zero external dependencies other than `three` itself.

```javascript
import * as THREE from 'three';

// Global reference for application lifecycle
let appState = {
    scene: null,
    camera: null,
    renderer: null,
    testMesh: null,
    clock: null,
    animationFrameId: null,
    initialized: false
};

/**
 * Handle initialization failures and display user-facing feedback.
 */
function handleInitError(error) {
    console.error("Game Initialization Failed:", error);
    
    // Display error overlay on screen
    const errorOverlay = document.createElement('div');
    errorOverlay.id = 'init-error-overlay';
    errorOverlay.style.position = 'fixed';
    errorOverlay.style.top = '0';
    errorOverlay.style.left = '0';
    errorOverlay.style.width = '100vw';
    errorOverlay.style.height = '100vh';
    errorOverlay.style.backgroundColor = 'rgba(15, 23, 42, 0.9)'; // Dark slate-900 background
    errorOverlay.style.color = '#ef4444'; // Red-500 text
    errorOverlay.style.fontFamily = 'monospace';
    errorOverlay.style.display = 'flex';
    errorOverlay.style.flexDirection = 'column';
    errorOverlay.style.justifyContent = 'center';
    errorOverlay.style.alignItems = 'center';
    errorOverlay.style.textAlign = 'center';
    errorOverlay.style.padding = '20px';
    errorOverlay.style.zIndex = '9999';

    errorOverlay.innerHTML = `
        <h1 style="margin-bottom: 15px; font-size: 24px;">Initialization Error</h1>
        <p style="margin-bottom: 20px; font-size: 16px; color: #cbd5e1;">
            Failed to set up 3D graphics rendering context.
        </p>
        <pre style="background: #1e293b; padding: 15px; border-radius: 5px; color: #f87171; overflow-x: auto; max-width: 80%;">
${error.message || error}
        </pre>
    `;
    
    document.body.appendChild(errorOverlay);
}

/**
 * Main application initialization
 */
function init() {
    try {
        // 1. Select the canvas element
        const canvas = document.getElementById('game-canvas');
        if (!canvas) {
            throw new Error("Target canvas element with ID 'game-canvas' was not found in the DOM.");
        }

        // 2. Set up WebGL Renderer
        appState.renderer = new THREE.WebGLRenderer({
            canvas: canvas,
            antialias: true,
            alpha: false
        });
        appState.renderer.setSize(window.innerWidth, window.innerHeight);
        appState.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

        // 3. Create Scene
        appState.scene = new THREE.Scene();
        appState.scene.background = new THREE.Color(0x0f172a); // Slate-900 theme

        // 4. Create Camera
        const fov = 60;
        const aspect = window.innerWidth / window.innerHeight;
        const near = 0.1;
        const far = 1000;
        appState.camera = new THREE.PerspectiveCamera(fov, aspect, near, far);
        appState.camera.position.set(0, 0, 10);

        // 5. Add Lights
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
        appState.scene.add(ambientLight);

        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
        directionalLight.position.set(5, 5, 5);
        appState.scene.add(directionalLight);

        // 6. Create Test Mesh (placeholder dinosaur - rotating green box)
        const geometry = new THREE.BoxGeometry(2, 2, 2);
        const material = new THREE.MeshStandardMaterial({
            color: 0x22c55e, // Dino green
            roughness: 0.4,
            metalness: 0.1
        });
        appState.testMesh = new THREE.Mesh(geometry, material);
        appState.scene.add(appState.testMesh);

        // 7. Setup animation helpers
        appState.clock = new THREE.Clock();
        appState.initialized = true;

        // 8. Set up resize handler
        window.addEventListener('resize', onWindowResize);

        // 9. Start rendering loop
        animate();

        // 10. Expose state to window for E2E automated test scripts
        if (typeof window !== 'undefined') {
            window.__THREE_APP__ = appState;
        }

        console.log("Three.js Engine successfully initialized.");

    } catch (error) {
        handleInitError(error);
    }
}

/**
 * Window resize callback
 */
function onWindowResize() {
    if (!appState.initialized) return;

    // Update Camera aspect ratio
    appState.camera.aspect = window.innerWidth / window.innerHeight;
    appState.camera.updateProjectionMatrix();

    // Update Renderer size and pixel ratio limits
    appState.renderer.setSize(window.innerWidth, window.innerHeight);
    appState.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
}

/**
 * Animation / Render Loop
 */
function animate() {
    appState.animationFrameId = requestAnimationFrame(animate);

    if (appState.initialized && appState.testMesh) {
        const elapsedTime = appState.clock.getElapsedTime();

        // Apply smooth continuous rotation to the test mesh
        appState.testMesh.rotation.x = elapsedTime * 0.5;
        appState.testMesh.rotation.y = elapsedTime * 0.8;

        // Render scene
        appState.renderer.render(appState.scene, appState.camera);
    }
}

// Kick off initialization once DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
```

---

## 4. Verification and Testing Method

To verify that the implementation is functioning correctly, follow these verification checks:

1. **Console Check**: Inspect browser developer console. Verify it contains the message:
   `Three.js Engine successfully initialized.`
   Ensure there are no uncaught javascript errors or warnings.
2. **Visual Check**: A dark slate-colored screen should display containing a rotating 3D green cube. The cube's surface should show light/shading variations indicating correct directional and ambient light configuration.
3. **Resize Check**: Resize the browser window. The canvas must stretch to fill the viewport seamlessly, without stretching or distorting the aspect ratio of the green cube.
4. **E2E Automation Hook Check**: Open console and execute `window.__THREE_APP__`. Confirm that it returns an object containing:
   - `initialized: true`
   - Valid instances of `THREE.Scene`, `THREE.PerspectiveCamera`, `THREE.WebGLRenderer`, and `THREE.Mesh` (testMesh).
5. **Robustness Check**: Temporarily remove the canvas element with ID `game-canvas` from `index.html` and refresh the page. Verify that:
   - The fallback overlay `init-error-overlay` is displayed with error details.
   - The application does not crash silently.
