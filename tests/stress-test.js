import path from 'path';
import { fileURLToPath } from 'url';
import { preview } from 'vite';
import playwright from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

async function runStressTests() {
  console.log('Starting stress tests...');

  // Start preview server
  const serverInstance = await preview({
    configFile: path.join(rootDir, 'vite.config.js'),
    root: rootDir,
    preview: {
      port: 4174,
      strictPort: true,
    },
  });

  const url = 'http://localhost:4174';
  console.log(`Vite preview server listening on ${url}`);

  const browser = await playwright.chromium.launch({ headless: true });
  const context = await browser.newContext();
  
  try {
    // -------------------------------------------------------------
    // Test Case 1: Normal initialization and window.__THREE_APP__
    // -------------------------------------------------------------
    console.log('\n--- Test Case 1: Normal initialization & window.__THREE_APP__ ---');
    const page = await context.newPage();
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForTimeout(1000);

    const appState = await page.evaluate(() => {
      const app = window.__THREE_APP__;
      if (!app) return null;
      return {
        initialized: app.initialized,
        hasScene: !!app.scene,
        hasCamera: !!app.camera,
        hasRenderer: !!app.renderer,
        hasTestMesh: !!app.testMesh,
      };
    });

    console.log('App state on window.__THREE_APP__:', appState);
    if (!appState || !appState.initialized) {
      throw new Error('window.__THREE_APP__ is not initialized correctly.');
    }
    console.log('✅ Test Case 1 Passed');

    // -------------------------------------------------------------
    // Test Case 2: Resize behavior (standard, extreme sizes)
    // -------------------------------------------------------------
    console.log('\n--- Test Case 2: Resize behavior ---');
    
    const viewports = [
      { width: 1024, height: 768 },
      { width: 1920, height: 1080 },
      { width: 320, height: 480 },   // Mobile portrait
      { width: 5000, height: 5000 }, // Extremely large
      { width: 50, height: 50 }      // Extremely small
    ];

    for (const vp of viewports) {
      console.log(`Resizing to ${vp.width}x${vp.height}...`);
      await page.setViewportSize(vp);
      // Wait for resize event to propagate and render loop to cycle
      await page.waitForTimeout(200);

      const dims = await page.evaluate(() => {
        const app = window.__THREE_APP__;
        const target = {
          width: 0,
          height: 0,
          set(w, h) {
            this.width = w;
            this.height = h;
            return this;
          }
        };
        app.renderer.getSize(target);
        return {
          rendererWidth: target.width,
          rendererHeight: target.height,
          cameraAspect: app.camera.aspect,
          innerWidth: window.innerWidth,
          innerHeight: window.innerHeight
        };
      });

      console.log(`DOM inner: ${dims.innerWidth}x${dims.innerHeight}, Renderer size: ${dims.rendererWidth}x${dims.rendererHeight}, Camera aspect: ${dims.cameraAspect}`);
      
      // Allow minor differences due to scrollbars or device pixel ratios if any, but since overflow is hidden, they should match innerWidth/innerHeight
      if (dims.rendererWidth !== dims.innerWidth || dims.rendererHeight !== dims.innerHeight) {
        throw new Error(`Renderer size (${dims.rendererWidth}x${dims.rendererHeight}) does not match window inner size (${dims.innerWidth}x${dims.innerHeight})`);
      }
      
      const expectedAspect = dims.innerWidth / dims.innerHeight;
      if (Math.abs(dims.cameraAspect - expectedAspect) > 0.01) {
        throw new Error(`Camera aspect (${dims.cameraAspect}) does not match expected aspect (${expectedAspect})`);
      }
    }
    console.log('✅ Test Case 2 Passed');

    await page.close();

    // -------------------------------------------------------------
    // Test Case 3: Missing elements (canvas missing)
    // -------------------------------------------------------------
    console.log('\n--- Test Case 3: Missing Canvas Element ---');
    const pageMissingCanvas = await context.newPage();
    
    // Inject script to override document.getElementById before loading
    await pageMissingCanvas.addInitScript(() => {
      const originalGetElementById = document.getElementById;
      document.getElementById = function(id) {
        if (id === 'game-canvas') {
          console.log('[Mock] intercepting document.getElementById for game-canvas and returning null');
          return null;
        }
        return originalGetElementById.apply(this, arguments);
      };
    });

    await pageMissingCanvas.goto(url, { waitUntil: 'load' });
    await pageMissingCanvas.waitForTimeout(1000);

    const overlayExists = await pageMissingCanvas.evaluate(() => {
      const overlay = document.getElementById('init-error-overlay');
      if (!overlay) return false;
      return {
        id: overlay.id,
        visible: window.getComputedStyle(overlay).display !== 'none',
        text: overlay.innerText
      };
    });

    console.log('Missing canvas overlay check:', overlayExists);
    if (!overlayExists || !overlayExists.visible) {
      throw new Error('Error overlay is not present or visible when canvas is missing.');
    }
    if (!overlayExists.text.includes("Target canvas element with ID 'game-canvas' was not found")) {
      throw new Error(`Error message does not match expected text. Found: "${overlayExists.text}"`);
    }
    console.log('✅ Test Case 3 Passed');
    
    await pageMissingCanvas.close();

    // -------------------------------------------------------------
    // Test Case 4: WebGL context unsupported
    // -------------------------------------------------------------
    console.log('\n--- Test Case 4: WebGL Context Unsupported ---');
    const pageNoWebGL = await context.newPage();
    
    // Inject script to override getContext to return null for WebGL contexts
    await pageNoWebGL.addInitScript(() => {
      const originalGetContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, attributes) {
        if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') {
          console.log(`[Mock] intercepting canvas.getContext('${type}') and returning null`);
          return null;
        }
        return originalGetContext.apply(this, arguments);
      };
    });

    await pageNoWebGL.goto(url, { waitUntil: 'load' });
    await pageNoWebGL.waitForTimeout(1000);

    const webglOverlayExists = await pageNoWebGL.evaluate(() => {
      const overlay = document.getElementById('init-error-overlay');
      if (!overlay) return false;
      return {
        id: overlay.id,
        visible: window.getComputedStyle(overlay).display !== 'none',
        text: overlay.innerText
      };
    });

    console.log('WebGL unsupported overlay check:', webglOverlayExists);
    if (!webglOverlayExists || !webglOverlayExists.visible) {
      throw new Error('Error overlay is not present or visible when WebGL is unsupported.');
    }
    if (!webglOverlayExists.text.includes("Error") && !webglOverlayExists.text.includes("WebGL")) {
      throw new Error(`Error message does not match expected text. Found: "${webglOverlayExists.text}"`);
    }
    console.log('✅ Test Case 4 Passed');

    await pageNoWebGL.close();
  } finally {
    await browser.close();
    serverInstance.httpServer.close();
  }

  console.log('\n🎉 ALL STRESS TESTS PASSED SUCCESSFULLY!');
}

runStressTests().catch(err => {
  console.error('❌ STRESS TEST FAILED:', err);
  process.exit(1);
});
