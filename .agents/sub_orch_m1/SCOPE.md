# Scope: Milestone 1 - Project Setup & Env

## Architecture
- **Vite Bundler**: Acts as the local development server and builds the static distribution assets.
- **Three.js Canvas**: Entry point in `src/main.js` finds a `<canvas>` element (or appends one) and mounts the WebGLRenderer.
- **Directories**:
  - `src/` for game source code (e.g. `main.js`).
  - Project root for configuration and HTML (`index.html`, `vite.config.js`, `package.json`).

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| 1 | package.json & Vite config | Create `package.json` and `vite.config.js` | None | DONE (Conv: 7bb5a45b-aac0-42d8-9a76-9c62f19c1da2) |
| 2 | index.html & src/main.js | Create `index.html` and simple Three.js scene in `src/main.js` | M1.1 | DONE (Conv: 7bb5a45b-aac0-42d8-9a76-9c62f19c1da2) |
| 3 | Automated Build/Serve Verification | Create a Node script to verify project build and serve loop | M1.2 | DONE (Conv: 7bb5a45b-aac0-42d8-9a76-9c62f19c1da2) |

## Interface Contracts
### HTML/JS Canvas Connection
- `index.html` must contain a `<canvas id="game-canvas">` or similar element.
- `src/main.js` must select this canvas, initialize the `THREE.WebGLRenderer` with it, and render a basic 3D scene (rotating cube/placeholder dino).
