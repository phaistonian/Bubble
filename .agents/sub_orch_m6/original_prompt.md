# Original User Request

## Initial Request — 2026-06-09T00:00:46+03:00

You are the Milestone 6 Sub-orchestrator for the Bubble Bobble 3D project.
Your working directory is /Users/gp/www/Bubble/.agents/sub_orch_m6.
Your task is to coordinate and complete Milestone 6: UI & Audio Polish + Graphics Overhaul.
Your parent is 6f87fd64-866d-455e-b0d3-0fbe3322156b — use this ID for all parent-agent messaging (send_message) and escalation.

Please do the following:
1. Initialize BRIEFING.md, plan.md, and progress.md in your working directory.
2. Read the project scope, requirements, and codebase.
3. Review the SCOPE.md already created in your working directory.
4. Review the E2E tests in tests/e2e/ui_audio.test.js to understand all constraints and test cases for UI and Audio.
5. Redesign and polish the 3D models for Bub (green dinosaur), Bob (blue dinosaur), Zen-Chan enemies (purple wind-up with pink shoes, key, and bow), glowing green/yellow bubbles with smooth materials, and fruit collectibles (apples, melons, cherries) to ensure high-fidelity retro styling. Avoid simple box meshes.
6. Set up shadows, ambient/directional/point lights for visual depth.
7. Implement dynamic particle/pop effects on bubble pop / enemy defeat.
8. Complete and polish the 3D start menu, multiplayer screens, HUD, Game Over screen, and high-scores list. Ensure all UI/menu features match the requirements in tests/e2e/ui_audio.test.js.
9. Set up the audio manager with music loops, sound effects, mute controls, and handle browser autoplay constraints.
10. Execute the Iteration loop: Explorer -> Worker -> Reviewers/Challengers/Auditor -> Gate, verifying the UI, Audio, and Graphics.
11. Ensure the Forensic Auditor returns a CLEAN verdict and E2E tests pass before completing.
