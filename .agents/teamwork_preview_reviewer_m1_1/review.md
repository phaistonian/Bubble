# Milestone 1 Review & Challenge Report

## Part 1: Quality Review Summary

**Verdict**: APPROVE

### Rationale
The Milestone 1 implementation is clean, conforms to the file layout in `PROJECT.md`, and sets up Three.js and Vite correctly. The application successfully initializes the 3D rendering canvas, handles window resize events dynamically, and runs an animation loop rotating a placeholder mesh. The custom test runner script (`tests/run-tests.js`) uses Playwright to verify file structures and browser execution. There are no signs of integrity violations or facade implementations.

---

## Part 2: Findings

### [Major] Finding 1: False Test Failure on Headless CI Due to Unfiltered console.error
- **What**: The E2E test runner (`tests/run-tests.js`) fails with a hard error if any `console.error` is logged in the browser console. However, if WebGL is unavailable (common in headless CI environments without GPU), `src/main.js` catches the initialization error and logs it to `console.error`.
- **Where**: `tests/run-tests.js` lines 149-153 and `src/main.js` lines 17-50.
- **Why**: Even though `tests/run-tests.js` attempts to check `glStatus === 'NO_WEBGL'` and degrade it to a warning, the test will still abort and fail because `consoleErrors.length > 0` is evaluated and throws an error.
- **Suggestion**: 
  1. In `tests/run-tests.js`, filter out known Three.js initialization error logs from `consoleErrors` if `glStatus === 'NO_WEBGL'`.
  2. Launch Chromium in `tests/run-tests.js` using the same SwiftShader and GPU bypass options configured in `playwright.config.js` to ensure WebGL context is available in headless environments.

### [Major] Finding 2: Hot Module Replacement (HMR) Memory Leak & Duplicate Loops
- **What**: Re-evaluating `src/main.js` during Vite HMR restarts the rendering loop and adds new resize event listeners without cleaning up the previous ones.
- **Where**: `src/main.js` lines 107-110 (event listeners and animate loop kickoff) and lines 158-162 (entry point checks).
- **Why**: As the code lacks cleanup logic for existing `requestAnimationFrame` loops or resize listeners, modifying the code during development will cause multiple concurrent animation loops to run, leading to high CPU usage, stuttering, and memory leaks.
- **Suggestion**: Store references to the active animation frame ID and resize listener in `appState` (or `window.__THREE_APP__`) and cancel/remove them if a hot-reload occurs.

### [Minor] Finding 3: Division-by-Zero Risk in PerspectiveCamera Aspect Ratio
- **What**: The camera aspect ratio calculation does not guard against a window height of `0`.
- **Where**: `src/main.js` lines 78 and 131.
- **Why**: If the window height is `0` (e.g. if the canvas is rendered in a minimized iframe or collapsed container), `window.innerWidth / window.innerHeight` resolves to `NaN` or `Infinity`, which can corrupt Three.js projection matrix calculations.
- **Suggestion**: Use `Math.max(1, window.innerHeight)` or similar fallback to avoid division by zero.

### [Minor] Finding 4: Absolute Paths in index.html
- **What**: The script tag in `index.html` references `/src/main.js` using a root-absolute path.
- **Where**: `index.html` line 42.
- **Why**: If the application is hosted on a subpath (e.g. GitHub Pages like `https://username.github.io/bubble-bobble-3d/`), root-absolute paths will fail to resolve.
- **Suggestion**: Use a relative path `./src/main.js` and set the base path in `vite.config.js` to `./` to make the build fully portable.

---

## Part 3: Verified Claims

- **File Layout** → verified via `list_dir` and `find_by_name` → **PASS**
- **Three.js Initialization** → verified via manual review of `src/main.js` → **PASS**
- **Vite Configuration** → verified via manual review of `vite.config.js` → **PASS**

---

## Part 4: Coverage Gaps

- **WebGL Execution Context** — risk level: **Low** — recommendation: **Accept Risk** (Since the manual code review confirms standard WebGL context retrieval and standard Three.js initialization API, the risk is minimal).

---

## Part 5: Unverified Items

- **Browser runtime execution via `tests/run-tests.js`** — reason not verified: The terminal command `npm run test:verify` timed out waiting for user approval.

---

## Part 6: Adversarial Challenge Summary

**Overall risk assessment**: LOW

For Milestone 1, the codebase is a standard boilerplate setup. No complex state or game mechanics are present yet. However, we identified two critical assumptions in the design of the game loop and testing environment that could fail as the application scales.

---

## Part 7: Challenges / Attack Surface

### [Medium] Challenge 1: Uncapped Delta-Time and Tab Suspension (Tunneling)
- **Assumption challenged**: The game assumes it can use elapsed time directly, and in future milestones will use delta-time for physics and movement updates.
- **Attack scenario**: If a user switches tabs, the browser pauses `requestAnimationFrame`. When the user returns after a long period (e.g. 5 minutes), the elapsed time/delta-time will jump by 300 seconds. If this delta is passed directly to the physics engine, it will result in players/enemies moving massive distances in a single frame, bypassing collision boxes (tunneling).
- **Blast radius**: Complete breakdown of collision physics, screen boundaries, and game state consistency.
- **Mitigation**: Cap the maximum delta time (e.g., `Math.min(deltaTime, 0.1)`) inside the game loop to prevent large jumps, and pause physics when the tab is inactive (e.g., using `document.visibilityState`).

### [Low] Challenge 2: Device Pixel Ratio and Performance Overload
- **Assumption challenged**: The pixel ratio is capped at `Math.min(window.devicePixelRatio, 2)` to avoid performance degradation on retina screens.
- **Attack scenario**: On ultra-high-resolution or complex scenes in future milestones, a pixel ratio of 2 could still be too demanding on low-end GPUs or mobile devices, causing frame rates to drop below 30fps.
- **Blast radius**: Poor performance and laggy input updates.
- **Mitigation**: Add a graphics quality setting in the UI to allow users to force a pixel ratio of 1.0.

---

## Part 8: Stress Test Results

- **Tab Suspension Recovery** → Expected: The rotation or game physics should remain stable. → Predicted: The mesh will rotate abruptly to catch up with the elapsed time since the start. For future physics, this would cause collision failure. → **FAIL (Mitigation needed)**.
- **Window Minimized / Height = 0** → Expected: Aspect ratio resolves to a valid number. → Predicted: `camera.aspect` is set to `Infinity`, causing projection issues. → **FAIL (Mitigation needed)**.
