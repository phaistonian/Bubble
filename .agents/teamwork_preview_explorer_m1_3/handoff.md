# Handoff Report — Codebase Explorer 3

## 1. Observation
* The workspace `/Users/gp/www/Bubble` currently contains only two top-level markdown files (`ORIGINAL_REQUEST.md` and `PROJECT.md`) and the `.agents/` folder. This was confirmed by running the command `find_by_name` on the workspace directory:
  ```json
  Found 2 results
  ORIGINAL_REQUEST.md
  PROJECT.md
  ```
* The file structure described in `PROJECT.md` at line 20 indicates the planned locations for configuration files, source files, and test files:
  ```
  22: /Users/gp/www/Bubble/
  ...
  42: ├── tests/
  43: │   ├── e2e/                 # Playwright or Node-based E2E test files
  44: │   └── run-tests.js         # Headless browser test runner / orchestrator
  45: ├── vite.config.js           # Vite bundler configuration
  46: ├── package.json             # NPM dependencies and script commands
  47: └── index.html               # Main HTML container
  ```
* The Node and npm environment details returned from running `node -v && npm -v` are:
  - Node: `v26.1.0`
  - npm: `11.13.0`
* Explorer 1 is designing `package.json`, `vite.config.js`, and `index.html`. Explorer 2 is designing `src/main.js` (Three.js canvas rendering).

## 2. Logic Chain
1. Since the project files do not exist yet (as shown in **Observation 1**), the proposed verification check script (`tests/run-tests.js`) must be designed to be integrated alongside the files being planned by Explorer 1 and Explorer 2.
2. To satisfy the prompt requirement of "checking that the build completes successfully" and "spin up the Vite dev/preview server and verify that the HTML loads, the bundle loads, and no errors occur," the test runner needs to control Vite's build lifecycle and run a client-side JavaScript environment.
3. Spawning shell commands programmatically in Node (e.g. via `execSync`) is prone to process leaking and port conflict issues. Therefore, using Vite's programmatic Node APIs (`build`, `preview`, `createServer`) is selected for robust server start and stop logic.
4. Because the target codebase runs a Three.js canvas in the browser, a static HTTP request (e.g., using `fetch`) is insufficient to confirm that bundles run successfully without runtime exceptions. A browser engine like Playwright Chromium is necessary to load the page, capture `pageerror` and `console.error` events, and inspect the DOM for a `<canvas>` element.
5. In environments without Playwright binaries installed, a dynamic import fallback check (as detailed in `analysis.md`) will prevent the runner from crashing immediately, allowing static configuration checks to pass.

## 3. Caveats
* **WebGL Headless Execution**: In some headless CI systems (e.g., GitHub Actions without physical GPUs), WebGL context creation can fail unless software rendering (SwiftShader) or a mock WebGL context is enabled. The script is configured to report a warning instead of a hard crash if a canvas exists but WebGL context is unavailable.
* **ESM Requirements**: The script utilizes standard ES Module syntax (`import`). If the final project setup uses CommonJS, the script must be named with a `.mjs` extension or package.json must contain `"type": "module"`. We assume `"type": "module"` will be used as recommended.

## 4. Conclusion
We propose the design and implementation of `tests/run-tests.js` utilizing:
* Vite's Node.js programmatic API (`build`, `preview`, `createServer`) for server control and builds.
* Playwright Chromium for automated, headless browser runtime check (DOM canvas verification, capturing uncaught JS exceptions, and console errors).
* Structured exit codes (0 for success, 1 for failure) suitable for integration into CI/CD pipelines.

The complete proposed code and integration details are stored in `/Users/gp/www/Bubble/.agents/teamwork_preview_explorer_m1_3/analysis.md`.

## 5. Verification Method
To verify the verification script itself once the files are implemented:
1. Run `node tests/run-tests.js` (or `npm run test:verify`). It should exit with code `0` when `src/main.js` initializes Three.js successfully.
2. Force a build failure (e.g., syntax error in `src/main.js`). Run the script. Confirm it logs a build failure and exits with code `1`.
3. Introduce an uncaught exception (`throw new Error('Simulated Fail')`) in `src/main.js`. Run the script. Confirm Playwright catches the error and exits with code `1`.
4. Delete the `<canvas>` element mounting from `src/main.js`. Run the script. Confirm it reports missing canvas and exits with code `1`.
