# Execution Plan — Milestone 6 (UI & Audio Polish + Graphics Overhaul)

This plan details the steps required to complete Milestone 6.

## Phase 1: Exploration
- **Objective**: Analyze existing codebase for graphics, lighting, particles, UI, and audio. Compare with requirements in `tests/e2e/ui_audio.test.js`.
- **Action**: Dispatch `teamwork_preview_explorer` to perform a codebase analysis and suggest concrete design and implementation plans.

## Phase 2: Implementation (Iterative)
- **Objective**: Apply graphics overhaul, set up lighting/shadows, implement particles, build and polish UI, and integrate audio manager.
- **Action**: Dispatch `teamwork_preview_worker` to:
  1. Refactor 3D models for Bub (green dinosaur), Bob (blue dinosaur), Zen-Chan (purple wind-up enemy with pink shoes, key, bow), bubbles (glowing yellow/green), and fruits (apples, melons, cherries) using nice geometries (spheres, cylinders, extrudes) instead of simple boxes.
  2. Implement shadows (enable cast/receive on meshes, light, and renderer).
  3. Implement dynamic particle/pop effects on bubble pop / enemy defeat.
  4. Implement/fix start menu, host/join overlays, HUD, Game Over screen, high-score screen, and high-scores list. Ensure all ID elements (e.g. `#btn-high-scores`, `#btn-scores-back`, `#high-scores-overlay`, `#btn-host-game`, `#btn-single-player`, `#btn-mute-toggle`, `#score-name-input`, `#btn-score-submit`, `#high-scores-list`, etc.) exist and handle inputs/storage exactly as tested.
  5. Implement `AudioManager` with Howler or standard AudioContext, handling mute, volume, autoplay.
  6. Implement the local storage saving logic (with in-memory fallback on quota exceed, and tie-breaking alphabetical ordering).

## Phase 3: Review and Challenge
- **Objective**: Review the worker's changes for correctness, styling, and conformance.
- **Action**: Dispatch `teamwork_preview_reviewer` to check the code changes and review functionality.
- **Action**: Dispatch `teamwork_preview_challenger` to verify E2E tests and ensure no regressions.

## Phase 4: Forensic Audit & Gate Keeping
- **Objective**: Run Forensic Auditor and verify compliance.
- **Action**: Dispatch `teamwork_preview_auditor` to check code integrity and verify no cheating/hardcoding exists.
- **Gate Criteria**:
  - Web application starts and renders without error.
  - All E2E tests in `tests/e2e/ui_audio.test.js` (and all other suites) pass.
  - Forensic Auditor verdict is CLEAN.
