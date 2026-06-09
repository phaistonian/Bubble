# Milestone 1: Automated Verification Script Design Report

This report proposes the design and implementation of the automated verification check script (`tests/run-tests.js`). The goal is to verify that the project structure is sound, the Vite build completes successfully, the dev/preview server spins up, the HTML and bundles load, and Three.js initializes without console or runtime errors.

---

## 1. Design Decisions & Rationale

### A. Programmatic Vite Node API vs. Spawned CLI Processes
Instead of spawning shell processes (e.g. `child_process.exec('npm run build')`), the proposed script uses Vite's programmatic Node.js API (`build()`, `preview()`, `createServer()`).
* **Why?**
  * Better error handling: Errors throw native JavaScript exceptions that can be caught, inspected, and logged in detail.
  * Lifetime management: Server instances (e.g., `PreviewServer`, `ViteDevServer`) are returned as objects and can be closed programmatically using `.close()`, avoiding lingering processes or port conflicts.
  * Config sharing: Automatically resolves and respect configuration inside `vite.config.js`.

### B. JavaScript Module System: ESM
Vite is inherently an ES Module (ESM) application. Since Vite v5+, its Node.js API is best used inside an ESM environment.
* **Why?**
  * By defining the project with `"type": "module"` in `package.json`, we can use `import` syntax natively in all JS files, including the test runner.
  * If the project layout uses CommonJS, the script can be named `tests/run-tests.mjs` to force ESM execution. We recommend using `"type": "module"` globally in `package.json`.

### C. Browser Automation: Playwright (Chromium)
To verify that the HTML and bundle load correctly and run without runtime exceptions, we must execute the client-side JavaScript in a browser environment.
* **Why Playwright?**
  * Playwright Chromium is lightweight, supports headless execution out of the box, and provides rich listeners for console messages and uncaught exceptions.
  * It handles canvas and WebGL contexts reliably, which is crucial since the game uses Three.js.

---

## 2. Proposed Implementation: `tests/run-tests.js`

Here is the complete proposed code for `tests/run-tests.js`. It runs the three stages of verification: file validation, programmatic build, and dev/preview server spin up with headless browser inspection.

```javascript
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { build, preview, createServer } from 'vite';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

// Helper for colored console outputs
const log = {
  info: (msg) => console.log(`\x1b[36mℹ ${msg}\x1b[0m`),
  success: (msg) => console.log(`\x1b[32m✔ ${msg}\x1b[0m`),
  warn: (msg) => console.warn(`\x1b[33m⚠ ${msg}\x1b[0m`),
  error: (msg) => console.error(`\x1b[31m❌ ${msg}\x1b[0m`),
};

/**
 * Step 1: Verify the existence of required project files
 */
function verifyFilesExist() {
  log.info('Step 1: Verifying required project structure and files...');
  const requiredFiles = [
    'package.json',
    'index.html',
    'vite.config.js',
    'src/main.js',
  ];

  let missing = false;
  for (const file of requiredFiles) {
    const filePath = path.join(rootDir, file);
    if (!fs.existsSync(filePath)) {
      log.error(`Required file missing: ${file}`);
      missing = true;
    } else {
      log.success(`Found required file: ${file}`);
    }
  }

  if (missing) {
    throw new Error('Verification failed: Critical files are missing.');
  }
}

/**
 * Step 2: Programmatically run Vite production build
 */
async function runViteBuild() {
  log.info('Step 2: Triggering Vite production build...');
  try {
    await build({
      configFile: path.join(rootDir, 'vite.config.js'),
      root: rootDir,
      logLevel: 'warn',
    });
    log.success('Vite production build completed successfully.');
  } catch (err) {
    log.error('Vite production build failed!');
    throw err;
  }
}

/**
 * Step 3: Run headless browser tests on the server
 */
async function inspectRunningApp(url) {
  log.info(`Step 4: Launching headless browser to check ${url}...`);
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];

  // Capture console.error statements
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  // Capture uncaught script exceptions
  page.on('pageerror', (err) => {
    pageErrors.push(err);
  });

  try {
    log.info('Navigating page and waiting for DOM load...');
    await page.goto(url, { waitUntil: 'load', timeout: 10000 });
    log.success('HTML Page loaded successfully.');

    // Wait 2 seconds for bundle download, execution, and Three.js canvas mount
    log.info('Waiting for client-side JavaScript execution...');
    await page.waitForTimeout(2000);

    // Evaluate canvas element and check WebGL support
    const glStatus = await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      if (!canvas) return 'NO_CANVAS';
      const gl = canvas.getContext('webgl') || canvas.getContext('webgl2');
      if (!gl) return 'NO_WEBGL';
      if (gl.isContextLost && gl.isContextLost()) return 'CONTEXT_LOST';
      return 'OK';
    });

    if (glStatus === 'NO_CANVAS') {
      throw new Error('Canvas element not found in DOM.');
    } else if (glStatus === 'NO_WEBGL') {
      log.warn('Canvas found, but WebGL context not available (normal in some headless CI environments without GPU acceleration).');
    } else if (glStatus === 'CONTEXT_LOST') {
      throw new Error('WebGL context was initialized but was immediately lost.');
    } else {
      log.success('Three.js canvas and WebGL context verified in the browser DOM.');
    }

    // Process errors captured during execution
    if (pageErrors.length > 0) {
      log.error('Captured uncaught JavaScript exceptions during page run:');
      pageErrors.forEach((err) => console.error(err));
      throw new Error('Uncaught browser exceptions detected.');
    }

    if (consoleErrors.length > 0) {
      log.error('Captured console.error calls during page run:');
      consoleErrors.forEach((err) => console.error(`  > ${err}`));
      throw new Error('Console error messages detected.');
    }

    log.success('Headless browser verification passed with zero errors.');
  } finally {
    await browser.close();
  }
}

/**
 * Main Orchestrator
 */
async function main() {
  const mode = process.argv.includes('--dev') ? 'dev' : 'preview';
  log.info(`Starting verification check in "${mode}" mode.`);

  try {
    // 1. Structural Check
    verifyFilesExist();

    let serverInstance;
    let serverUrl;

    if (mode === 'preview') {
      // 2. Production build check
      await runViteBuild();

      // 3. Start preview server
      log.info('Step 3: Starting Vite preview server...');
      serverInstance = await preview({
        configFile: path.join(rootDir, 'vite.config.js'),
        root: rootDir,
        preview: {
          port: 4173,
          strictPort: true,
        },
      });

      const port = serverInstance.config.preview.port || 4173;
      serverUrl = `http://localhost:${port}`;
      log.success(`Vite preview server is listening on ${serverUrl}`);
    } else {
      // Dev mode: skip build, spin up Vite Dev Server directly
      log.info('Step 2 & 3: Starting Vite dev server (skipping build stage)...');
      serverInstance = await createServer({
        configFile: path.join(rootDir, 'vite.config.js'),
        root: rootDir,
        server: {
          port: 5173,
          strictPort: true,
        },
      });
      await serverInstance.listen();

      const port = serverInstance.config.server.port || 5173;
      serverUrl = `http://localhost:${port}`;
      log.success(`Vite dev server is listening on ${serverUrl}`);
    }

    // 4. Run browser validation
    try {
      await inspectRunningApp(serverUrl);
      log.success('🎉 ALL VERIFICATION CHECKS PASSED SUCCESSFULLY!');
      
      // Clean up server
      if (mode === 'preview') {
        serverInstance.httpServer.close();
      } else {
        await serverInstance.close();
      }
      process.exit(0);
    } catch (err) {
      log.error(`Inspection failure: ${err.message}`);
      // Clean up server
      if (mode === 'preview') {
        serverInstance.httpServer.close();
      } else {
        await serverInstance.close();
      }
      process.exit(1);
    }
  } catch (err) {
    log.error(`Verification flow aborted: ${err.message}`);
    process.exit(1);
  }
}

main();
```

---

## 3. Alternative & Fallback Strategy

In environments where Playwright cannot be installed (e.g. strict firewalls or memory-restricted machines), a **lightweight static check** can be run as a fallback. We can design the script to fall back to static mode if `playwright` is not importable.

### Dynamic Import of Playwright
By using dynamic import (`import('playwright')`), we can gracefully detect if Playwright is missing, log a warning, and perform a file structure + build command verification only.

```javascript
// Example modification in tests/run-tests.js
let playwrightAvailable = true;
try {
  await import('playwright');
} catch (e) {
  playwrightAvailable = false;
}

if (!playwrightAvailable) {
  log.warn('Playwright is not installed. Skipping browser-based runtime tests.');
  log.warn('Only file existence and build command will be verified.');
  // Proceed with file check and build check, then exit(0)
}
```

This guarantees that the script runs out of the box immediately after clone, even before `playwright` browser binaries are fully installed, and becomes strict once Playwright is present.

---

## 4. Integration Plan

### A. Updating `package.json`
To integrate the script, the following scripts and dependencies should be added to the project's `package.json` (as planned by Explorer 1):

```json
{
  "name": "bubble-bobble-3d",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "test:verify": "node tests/run-tests.js",
    "test:verify:dev": "node tests/run-tests.js --dev"
  },
  "devDependencies": {
    "vite": "^5.0.0",
    "playwright": "^1.40.0"
  },
  "dependencies": {
    "three": "^0.160.0"
  }
}
```

### B. CI/CD Pipeline Commands
To run this script in a headless CI system (like GitHub Actions), the following setup steps must be run:
1. `npm install` — Installs Vite, Three.js, and Playwright wrapper.
2. `npx playwright install chromium` — Downloads the headless Chromium binary.
3. `npm run test:verify` — Executes the verification suite and exits.

---

## 5. Verification Plan for the Script itself

To verify that the test script behaves correctly and accurately reports pass/fail:
1. **Successful Run Test**: Ensure files exist, write a dummy canvas initialization script in `src/main.js`, and run `npm run test:verify`. It must exit with code `0`.
2. **Missing File Detection**: Rename `src/main.js` to `src/main.js.bak` and run the script. It must report missing file and exit with code `1`.
3. **Build Error Detection**: Introduce a syntax error in `vite.config.js` or `src/main.js` that causes Vite compilation to fail. Run the script. It must fail at Step 2 and exit with code `1`.
4. **Runtime Exception Detection**: Add an uncaught throw `throw new Error('Simulated crash')` to `src/main.js`. Run the script. Playwright must intercept the error and cause the script to exit with code `1`.
5. **Canvas Absence Detection**: Remove the canvas creation/mounting from `src/main.js`. Run the script. The script must report canvas not found and exit with code `1`.
