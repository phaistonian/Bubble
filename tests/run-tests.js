import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { build, preview, createServer } from 'vite';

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

// Dynamically import playwright if available
let playwrightAvailable = true;
let playwright = null;
try {
  playwright = await import('playwright');
} catch (e) {
  playwrightAvailable = false;
}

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
  if (!playwrightAvailable || !playwright) {
    log.warn('Playwright is not installed. Skipping browser-based runtime tests.');
    log.warn('Only file existence and build command will be verified.');
    return;
  }

  log.info(`Step 4: Launching headless browser to check ${url}...`);
  const browser = await playwright.chromium.launch({ headless: true });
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
      
      // If Three.js already initialized, retrieve its context directly
      if (window.__THREE_APP__ && window.__THREE_APP__.renderer) {
        const gl = window.__THREE_APP__.renderer.getContext();
        if (gl) {
          if (gl.isContextLost && gl.isContextLost()) return 'CONTEXT_LOST';
          return 'OK';
        }
      }

      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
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
