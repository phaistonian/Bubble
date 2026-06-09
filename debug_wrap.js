import { chromium } from '@playwright/test';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto('http://localhost:5175');
  await page.waitForFunction(() => window.__THREE_APP__?.initialized === true, { timeout: 10000 });

  console.log('Initial state:');
  const initialY = await page.evaluate(() => {
    return {
      y: window.__GAME__.player.y,
      vy: window.__GAME__.player.vy,
      isGrounded: window.__GAME__.player.isGrounded,
      state: window.__GAME__.stageManager.state
    };
  });
  console.log(initialY);

  await page.evaluate(() => {
    window.__GAME__.player.y = 0.5;
    window.__GAME__.player.vy = -10;
  });

  console.log('Running 30 frames:');
  for (let i = 0; i < 30; i++) {
    const coords = await page.evaluate(() => {
      // Simulate one frame manually or let it run
      return {
        y: window.__GAME__.player.y,
        vy: window.__GAME__.player.vy,
        isGrounded: window.__GAME__.player.isGrounded
      };
    });
    console.log(`Frame ${i}: y = ${coords.y.toFixed(4)}, vy = ${coords.vy.toFixed(4)}, isGrounded = ${coords.isGrounded}`);
    await new Promise(resolve => setTimeout(resolve, 16));
  }

  await browser.close();
}

main().catch(console.error);
