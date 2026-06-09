import playwright from 'playwright';
import { createServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

async function debug() {
    console.log("Starting server...");
    const server = await createServer({
        configFile: path.resolve(rootDir, 'vite.config.js'),
        root: rootDir,
        server: {
            port: 5174,
            strictPort: true,
        },
    });
    await server.listen();
    const serverUrl = `http://localhost:5174`;
    console.log(`Server listening on ${serverUrl}`);

    console.log("Launching browser...");
    const browser = await playwright.chromium.launch({
        headless: true,
        args: [
            '--use-fake-device-for-media-stream',
            '--use-fake-ui-for-media-stream',
            '--mute-audio',
        ]
    });
    const context = await browser.newContext();

    const hostPage = await context.newPage();
    const clientPage = await context.newPage();

    const printLogs = (name, msg) => {
        console.log(`[${name} ${msg.type()}] ${msg.text()}`);
    };
    hostPage.on('console', msg => printLogs('HOST', msg));
    clientPage.on('console', msg => printLogs('CLIENT', msg));
    hostPage.on('pageerror', err => console.error('HOST PAGEERROR:', err));
    clientPage.on('pageerror', err => console.error('CLIENT PAGEERROR:', err));

    try {
        console.log("Loading host page...");
        await hostPage.goto(serverUrl);
        await hostPage.waitForFunction(() => window.__THREE_APP__?.initialized === true, { timeout: 5000 });

        console.log("Loading client page...");
        await clientPage.goto(serverUrl);
        await clientPage.waitForFunction(() => window.__THREE_APP__?.initialized === true, { timeout: 5000 });

        console.log("Host clicking Host Game...");
        await hostPage.click('#btn-host-game');
        const joinCode = await hostPage.textContent('#join-code-display');
        console.log(`Join Code: ${joinCode}`);

        console.log("Client joining game...");
        await clientPage.click('#btn-join-game');
        await clientPage.fill('#join-code-input', joinCode);
        await clientPage.click('#btn-connect');

        console.log("Waiting for client local offer...");
        await clientPage.waitForFunction(() => window.__GAME__.multiplayer.localOffer !== '', { timeout: 10000 });
        const clientOffer = await clientPage.evaluate(() => window.__GAME__.multiplayer.localOffer);
        console.log("Got client local offer.");

        console.log("Host filling signaling input and accepting client...");
        await hostPage.fill('#signaling-input', clientOffer);
        await hostPage.click('#btn-accept-client');

        console.log("Waiting for host local answer...");
        await hostPage.waitForFunction(() => window.__GAME__.multiplayer.localAnswer !== '', { timeout: 10000 });
        const hostAnswer = await hostPage.evaluate(() => window.__GAME__.multiplayer.localAnswer);
        console.log("Got host local answer.");

        console.log("Client filling signaling input and completing connection...");
        await clientPage.fill('#signaling-input', hostAnswer);
        await clientPage.click('#btn-complete-connect');

        console.log("Waiting for connection status to be connected...");
        await Promise.all([
            hostPage.waitForFunction(() => window.__GAME__.multiplayer.connectionState === 'connected', { timeout: 10000 }),
            clientPage.waitForFunction(() => window.__GAME__.multiplayer.connectionState === 'connected', { timeout: 10000 })
        ]);
        console.log("Success! Both pages are connected.");

    } catch (e) {
        console.error("Test failed during WebRTC signaling:", e);
    } finally {
        await browser.close();
        await server.close();
    }
}

debug();
