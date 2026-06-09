import { chromium } from '@playwright/test';

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();
  
  page.on('console', msg => console.log('BROWSER LOG:', msg.text()));
  page.on('pageerror', err => console.log('BROWSER ERROR:', err.message));

  await page.goto('http://localhost:5199/');
  await page.waitForFunction(() => window.__THREE_APP__?.initialized === true, { timeout: 10000 });

  await page.evaluate(() => {
    window.__GAME__.score = 1000;
    window.__GAME__.stageManager.nextStage(); // Stage 2
    window.__GAME__.score += 2000;
    window.__GAME__.stageManager.nextStage(); // Stage 3
    window.__GAME__.player.lives = 0;
    window.__GAME__.updateGameState(); // Game over trigger
  });

  const debugInfo = await page.evaluate(() => {
    const inputs = document.querySelectorAll('#score-name-input');
    const inputsArray = Array.from(inputs).map(el => ({
      tagName: el.tagName,
      id: el.id,
      className: el.className,
      value: el.value,
      placeholder: el.placeholder,
      parentElement: el.parentElement ? el.parentElement.id : 'null',
      visible: el.offsetWidth > 0 && el.offsetHeight > 0
    }));
    return {
      count: inputs.length,
      inputs: inputsArray,
      overlays: Array.from(document.querySelectorAll('.overlay')).map(el => ({
        id: el.id,
        display: el.style.display,
        visible: el.offsetWidth > 0 && el.offsetHeight > 0
      }))
    };
  });
  console.log('DEBUG INFO:', JSON.stringify(debugInfo, null, 2));

  await browser.close();
})();
