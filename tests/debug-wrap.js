import playwright from 'playwright';
import { createServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

async function run() {
  const server = await createServer({
    configFile: path.join(rootDir, 'vite.config.js'),
    root: rootDir,
    server: {
      port: 5173,
      strictPort: true,
    },
  });
  await server.listen();

  const browser = await playwright.chromium.launch({
    headless: true,
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--ignore-gpu-blocklist',
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      '--mute-audio'
    ]
  });

  const context = await browser.newContext();
  const hostPage = await context.newPage();
  const clientPage = await context.newPage();

  try {
    await hostPage.goto('http://localhost:5173/');
    await clientPage.goto('http://localhost:5173/');

    await hostPage.waitForFunction(() => typeof window.__GAME__ !== 'undefined');
    await clientPage.waitForFunction(() => typeof window.__GAME__ !== 'undefined');

    await hostPage.click('#btn-host-game');
    const joinCode = await hostPage.textContent('#join-code-display');

    await clientPage.click('#btn-join-game');
    await clientPage.fill('#join-code-input', joinCode);
    await clientPage.click('#btn-connect');

    await clientPage.waitForFunction(() => window.__GAME__.multiplayer.localOffer !== '');
    const clientOffer = await clientPage.evaluate(() => window.__GAME__.multiplayer.localOffer);

    console.log('--- CLIENT OFFER ---');
    console.log(JSON.stringify(clientOffer));
    console.log('--- END CLIENT OFFER ---');

  } catch (err) {
    console.error(err);
  } finally {
    await browser.close();
    await server.close();
  }
}

run();
