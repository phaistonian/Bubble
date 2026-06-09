## 2026-06-09T00:17:57Z
You are teamwork_preview_worker for Milestone 6 Fixes.
Your working directory is /Users/gp/www/Bubble/.agents/worker_m6_fixes.
Your task is to fix two memory and resource disposal issues identified in the codebase:

1. Shared Geometry Disposal in ParticleManager.js:
- In src/game/ParticleManager.js, when a bubble pop or enemy defeat triggers, a single SphereGeometry is instantiated and shared across all particle meshes in that burst. When the first particle dies, it calls `p.mesh.geometry.dispose()`, which disposes of the shared geometry, causing subsequent particles in that burst to throw WebGL errors or render incorrectly.
- Fix: Instantiate a unique THREE.SphereGeometry for each individual particle mesh inside the loop (in both `spawnBubblePop` and `spawnEnemyDefeat`). That way, when each particle expires and calls `p.mesh.geometry.dispose()`, it disposes of its own unique geometry without affecting others.

2. BGM Sequence Memory Leak in AudioManager.js:
- In src/game/AudioManager.js, inside the `startBGM()` setInterval loop, new oscillators and gain nodes are pushed into `this.bgmSequence` every 500ms, but they are never cleaned up after they finish playing, leading to infinite memory growth.
- Fix: Filter out old, expired notes from `this.bgmSequence`. For example, keep track of the stopTime for each note, and inside the interval tick, filter the array to keep only items where `item.stopTime > now`.

After applying these fixes:
1. Run `npm run build` to make sure Vite compiles properly.
2. Run `npm run test:verify` and `node tests/unit_challenger_m6.js` to ensure the unit tests continue to pass.
3. Write a handoff report detailing your changes and confirming that everything builds and passes tests.
