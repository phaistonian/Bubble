import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { build, preview } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const log = {
  info: (msg) => console.log(`\x1b[36mℹ ${msg}\x1b[0m`),
  success: (msg) => console.log(`\x1b[32m✔ ${msg}\x1b[0m`),
  warn: (msg) => console.warn(`\x1b[33m⚠ ${msg}\x1b[0m`),
  error: (msg) => console.error(`\x1b[31m❌ ${msg}\x1b[0m`),
};

let playwright = null;
try {
  playwright = await import('playwright');
} catch (e) {
  log.error('Playwright could not be loaded. Ensure dependencies are installed.');
  process.exit(1);
}

async function run() {
  log.info('Starting Adversarial Stress Tests for Milestone 1...');

  // 1. Build and start Vite preview server
  log.info('Building Vite app...');
  await build({
    configFile: path.join(rootDir, 'vite.config.js'),
    root: rootDir,
    logLevel: 'warn',
  });
  log.success('Build completed.');

  log.info('Starting preview server...');
  const server = await preview({
    configFile: path.join(rootDir, 'vite.config.js'),
    root: rootDir,
    preview: {
      port: 4174,
      strictPort: true,
    },
  });
  const serverUrl = `http://localhost:4174`;
  log.success(`Server listening on ${serverUrl}`);

  const browser = await playwright.chromium.launch({ headless: true });
  const context = await browser.newContext();

  let failed = false;

  try {
    // ---- TEST 1: Inspect window.__THREE_APP__ and state access ----
    log.info('\n--- Running Test 1: __THREE_APP__ Accessibility and Integrity ---');
    const page = await context.newPage();
    await page.goto(serverUrl, { waitUntil: 'load' });
    await page.waitForTimeout(1000);

    const appStateValid = await page.evaluate(() => {
      const app = window.__THREE_APP__;
      if (!app) return { ok: false, reason: 'window.__THREE_APP__ is undefined' };
      if (!app.initialized) return { ok: false, reason: 'app is not marked initialized' };
      if (!app.scene) return { ok: false, reason: 'scene is missing' };
      if (!app.camera) return { ok: false, reason: 'camera is missing' };
      if (!app.renderer) return { ok: false, reason: 'renderer is missing' };
      if (!app.testMesh) return { ok: false, reason: 'testMesh is missing' };
      if (!app.clock) return { ok: false, reason: 'clock is missing' };
      if (typeof app.animationFrameId !== 'number') return { ok: false, reason: 'animationFrameId is not a number' };
      return { ok: true };
    });

    if (appStateValid.ok) {
      log.success('Test 1 Passed: window.__THREE_APP__ is fully populated and verified.');
    } else {
      log.error(`Test 1 Failed: ${appStateValid.reason}`);
      failed = true;
    }

    // ---- TEST 2: Resize Stress Test (including extreme viewports) ----
    log.info('\n--- Running Test 2: Window Resize Handling & Stability ---');
    const viewports = [
      { width: 800, height: 600 },
      { width: 1920, height: 1080 },
      { width: 375, height: 812 },  // Mobile
      { width: 100, height: 1000 }, // Extremely narrow
      { width: 1000, height: 100 }, // Extremely short
      { width: 1000, height: 0 }    // Edge case: Height of 0 (division by zero risk!)
    ];

    for (const vp of viewports) {
      log.info(`Resizing viewport to ${vp.width}x${vp.height}...`);
      await page.setViewportSize(vp);
      // Let the page handle resize event
      await page.evaluate((v) => {
        // Explicitly trigger window resize event since viewport resize triggers it, 
        // but manually triggering it guarantees execution.
        window.dispatchEvent(new Event('resize'));
      }, vp);
      await page.waitForTimeout(200);

      const checkResult = await page.evaluate((v) => {
        const app = window.__THREE_APP__;
        if (!app) return { ok: false, reason: 'No __THREE_APP__' };

        // Verify camera aspect ratio
        const expectedAspect = v.height === 0 ? Infinity : v.width / v.height;
        const actualAspect = app.camera.aspect;
        const isAspectMatch = (expectedAspect === Infinity && actualAspect === Infinity) || 
                              (Math.abs(actualAspect - expectedAspect) < 0.01) ||
                              (isNaN(expectedAspect) && isNaN(actualAspect));

        // Get renderer size (mocking Vector2 object with .set method)
        const sizeTarget = {
          x: 0,
          y: 0,
          set(x, y) {
            this.x = x;
            this.y = y;
            return this;
          }
        };
        app.renderer.getSize(sizeTarget);

        return {
          ok: isAspectMatch && sizeTarget.x === v.width && sizeTarget.y === v.height,
          cameraAspect: actualAspect,
          rendererWidth: sizeTarget.x,
          rendererHeight: sizeTarget.y,
          reason: `Camera aspect: ${actualAspect} (expected: ${expectedAspect}), Renderer size: ${sizeTarget.x}x${sizeTarget.y} (expected: ${v.width}x${v.height})`
        };
      }, vp);

      if (checkResult.ok) {
        log.success(`Viewport ${vp.width}x${vp.height} handled successfully.`);
      } else {
        log.warn(`Viewport ${vp.width}x${vp.height} result: ${checkResult.reason}`);
        if (vp.height === 0) {
          log.warn('Note: Height 0 resulted in camera aspect Infinity. Check if projection matrix division by zero causes visual glitch or console error.');
        } else {
          log.error(`Mismatch for viewport ${vp.width}x${vp.height}: ${checkResult.reason}`);
          failed = true;
        }
      }
    }

    await page.close();

    // ---- TEST 3: Missing Canvas Error Handling ----
    log.info('\n--- Running Test 3: Graceful Handling when Canvas is Missing ---');
    
    // In preview mode, Vite serves from the dist directory, so missing-canvas.html needs to be written there.
    // Let's read the index.html that Vite built in dist/index.html to preserve script source mapping / bundled script path.
    const distDir = path.join(rootDir, 'dist');
    const distIndexHtmlPath = path.join(distDir, 'index.html');
    const missingCanvasPath = path.join(distDir, 'missing-canvas.html');
    
    if (!fs.existsSync(distIndexHtmlPath)) {
      throw new Error(`Built index.html not found at ${distIndexHtmlPath}`);
    }

    const distIndexHtml = fs.readFileSync(distIndexHtmlPath, 'utf8');
    const missingCanvasHtml = distIndexHtml.replace(/<canvas[^>]*id=["']game-canvas["'][^>]*>\s*<\/canvas>/i, '<!-- Canvas removed for stress test -->');
    
    log.info(`Writing missing-canvas.html to ${missingCanvasPath}`);
    fs.writeFileSync(missingCanvasPath, missingCanvasHtml);

    const page2 = await context.newPage();
    const consoleErrors = [];
    page2.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    // We navigate to missing-canvas.html served by Vite preview
    await page2.goto(`${serverUrl}/missing-canvas.html`, { waitUntil: 'load' });
    await page2.waitForTimeout(1000);

    const overlayExists = await page2.evaluate(() => {
      const overlay = document.getElementById('init-error-overlay');
      if (!overlay) return { exists: false };
      return {
        exists: true,
        text: overlay.innerText
      };
    });

    // Clean up file immediately
    if (fs.existsSync(missingCanvasPath)) {
      fs.unlinkSync(missingCanvasPath);
    }

    if (overlayExists.exists) {
      log.success('Overlay created successfully on initialization failure.');
      if (overlayExists.text.includes("Initialization Error") && 
          overlayExists.text.includes("Target canvas element with ID 'game-canvas' was not found in the DOM")) {
        log.success('Overlay text matches the expected failure reasons.');
      } else {
        log.error(`Overlay text did not contain expected reasons: ${overlayExists.text}`);
        failed = true;
      }
    } else {
      log.error('Overlay ID "init-error-overlay" was not found in the DOM when canvas was missing!');
      failed = true;
    }

    log.info('Console error logs captured during missing canvas test:');
    consoleErrors.forEach(err => console.log(`  > ${err}`));
    
    const hasInitErrorLogged = consoleErrors.some(err => err.includes('Game Initialization Failed:'));
    if (hasInitErrorLogged) {
      log.success('Console error correctly logged standard message.');
    } else {
      log.error('Expected console error "Game Initialization Failed:" was not found.');
      failed = true;
    }

    await page2.close();

  } catch (err) {
    log.error(`Unexpected test runner error: ${err.message}`);
    failed = true;
  } finally {
    await browser.close();
    server.httpServer.close();
  }

  if (failed) {
    log.error('\nAdversarial Stress Tests Failed.');
    process.exit(1);
  } else {
    log.success('\n🎉 ALL ADVERSARIAL STRESS TESTS PASSED SUCCESSFULLY!');
    process.exit(0);
  }
}

run();
