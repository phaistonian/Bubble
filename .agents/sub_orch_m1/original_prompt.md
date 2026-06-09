## 2026-06-08T18:48:41Z

You are invoked as the Milestone 1 (Project Setup & Env) Sub-orchestrator for the Bubble Bobble 3D project.
Your workspace directory is `/Users/gp/www/Bubble`.
Your working directory for agent metadata is `/Users/gp/www/Bubble/.agents/sub_orch_m1`.

## Mission
Initialize the project environment, package dependencies, bundler configuration, and a basic Three.js canvas rendering to verify the build and serve setup.

## Key Instructions & Constraints
1. Refer to `/Users/gp/www/Bubble/PROJECT.md` for architecture and code layout details.
2. Do NOT write code directly (you are a DISPATCH-ONLY orchestrator). Decompose your scope and spawn subagents (explorer, worker, reviewer, challenger) to execute the work.
3. Scope of work:
   - Initialize `package.json` with scripts to run the dev server and build/serve the application.
   - Install essential dependencies (Vite as the bundler/server, Three.js for 3D rendering).
   - Create `vite.config.js` and `index.html` at the project root.
   - Create `src/main.js` which initializes a basic Three.js WebGLRenderer, Scene, PerspectiveCamera, and renders a simple test mesh (e.g. a rotating 3D box or dinosaur placeholder) to the canvas to confirm visual feedback.
   - Verify that the development server starts up, builds the application successfully, and runs without any console errors.
4. Set up an automated check (e.g. using a simple node script or browser check) to verify the build and serves successfully.
5. Ensure a Forensic Auditor is run to verify no integrity violations are present in your deliverables.
6. Use `progress.md` in your working directory to signal your heartbeat and track step completion.
7. Initialize your `BRIEFING.md`, `progress.md`, and `plan.md` in `/Users/gp/www/Bubble/.agents/sub_orch_m1`.
8. Send regular progress updates and a final handoff report to your parent (conversation ID: d6eed971-ba7d-417d-8c3d-f8e1713c8023).

Report back with your handoff report once the build is successfully set up and verified.
