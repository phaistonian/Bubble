# Milestone 1 Setup Analysis & Recommendations

## Executive Summary
This analysis details the environment and configuration required for **Milestone 1 (Project Setup & Env)** of Bubble Bobble 3D. Since the game relies on **Three.js** for 3D graphics, a **Vite** bundler is recommended for local development and optimized production builds. Additionally, the multiplayer feature requires configurations that expose the development server to the local network to enable WebRTC connection testing across multiple devices.

---

## 1. Project Configuration Analysis

### 1.1 `package.json`
The project uses ES modules (`"type": "module"`) to leverage modern browser JavaScript capabilities and align with Vite's standards.

*   **Scripts**:
    *   `dev`: Launches the Vite development server.
    *   `build`: Packages application assets for distribution (minified, optimized).
    *   `preview`: Serves the production build locally for QA.
*   **Dependencies**:
    *   `three`: Installed as a regular dependency since it will be bundled into the production codebase.
*   **devDependencies**:
    *   `vite`: Installed as a development dependency.

### 1.2 `vite.config.js`
The Vite configuration requires specific properties:
*   `server.port`: Configured to port `3000` (standard for web games).
*   `server.host`: Set to `true` (binds to `0.0.0.0`), allowing other devices on the same local network to access the game page. This is critical for manual WebRTC peer-to-peer connection testing (e.g., between a desktop and a smartphone, or another laptop).
*   `server.open`: Set to `false` in the proposed configuration to prevent unsolicited browser tabs from opening during automated test execution.
*   `build.sourcemap`: Set to `true` to ensure bugs in production bundles can be easily traced during testing.

### 1.3 `index.html`
The main document acts as the mount target for the Three.js rendering canvas and UI overlays.
*   **Canvas Element**: An HTML5 `<canvas id="game-canvas">` is designated as the viewport for the Three.js WebGLRenderer.
*   **UI Overlay Container**: An overlay container (`<div id="ui-container">`) is added. To allow user clicks on the 3D scene (e.g., selecting items, shooting, dragging) while showing HUD overlays (score, lives), the container is styled with `pointer-events: none`, with interactive menus and buttons re-enabling inputs via `pointer-events: auto`.
*   **Viewport Styling**: Margins and padding are reset to `0`, and `overflow: hidden` is applied to avoid browser scrollbars during full-screen rendering.

---

## 2. Proposed Configuration Files

### 2.1 Proposed `package.json`
```json
{
  "name": "bubble-bobble-3d",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "three": "^0.160.0"
  },
  "devDependencies": {
    "vite": "^5.0.0"
  }
}
```

### 2.2 Proposed `vite.config.js`
```javascript
import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 3000,
    open: false,
    host: true
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: true
  }
});
```

### 2.3 Proposed `index.html`
```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Bubble Bobble 3D</title>
  <style>
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background-color: #000000;
      font-family: sans-serif;
      user-select: none;
    }
    
    #game-canvas {
      display: block;
      width: 100vw;
      height: 100vh;
    }

    #ui-container {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }

    .ui-interactive {
      pointer-events: auto;
    }
  </style>
</head>
<body>
  <canvas id="game-canvas"></canvas>
  <div id="ui-container"></div>
  <script type="module" src="/src/main.js"></script>
</body>
</html>
```

---

## 3. Rationale and Benefits
1.  **Zero-configuration Asset Handling**: Vite handles import paths like `/src/main.js` natively, and resolves assets from `/public` out-of-the-box (necessary for sound and textures stored in `public/`).
2.  **Multi-Device Friendly WebRTC**: Binding to `0.0.0.0` allows external devices on the local network to join signaling/WebRTC tests, bypassing localhost-only limitations.
3.  **UI Layout Isolation**: The separation of `game-canvas` and absolute-positioned `ui-container` with custom `pointer-events` behavior avoids input interference, ensuring UI components (e.g. Host/Join input fields) work properly without capturing game canvas mouse movement events.
