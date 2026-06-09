# Verification Plan - Milestone 6

This plan specifies the steps to verify the UI & Audio implementation of Milestone 6 for Bubble Bobble 3D.

## Step 1: Structural Check & Static Inspection
- Inspect code in `src/ui/UIController.js`, `src/ui/Storage.js`, and `src/game/AudioManager.js`.
- Verify correctness of:
  - UI navigation flows (Show/hide overlays, menu switches, disconnect states).
  - Audio context initialization, mute toggles logic.
  - High score sorting (descending by score, alphabetical by name on tie).
  - High score name sanitization (HTML escaping + 3 characters limit).

## Step 2: Build & Local Execution
- Run `npm run build` to verify the production build is clean.
- Run `npm run test:verify` to run the basic headless browser verification.

## Step 3: Playwright E2E Test Suite Execution
- Run `npm run test:e2e` to execute the full Playwright E2E test suite.
- Specifically observe `ui_audio.test.js` output and verify if any tests fail.

## Step 4: Robustness Stress-Testing
- Verify browser autoplay restrictions handling:
  - Check that starting the audio when the context is suspended doesn't cause uncaught exceptions, and properly attempts to resume.
  - Review `AudioManager.js` for proper handling of asynchronous `.resume()` promises.
- Verify localStorage quota limits handling:
  - Ensure full localStorage write attempts do not crash the game and gracefully fall back to in-memory array (`highScoresTempMemory`).
  - Verify that the combined get/save operations are robust and free of exceptions.
- Verify HTML character sanitization under extreme names:
  - Confirm name sanitization prevents raw tags from showing in the high score list.
