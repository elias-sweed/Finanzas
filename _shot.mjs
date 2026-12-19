import { chromium } from '@playwright/test';
const browser = await chromium.launch({ headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await page.goto('http://127.0.0.1:4173', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(5500);
await page.screenshot({ path: 'C:/Users/Master Games/AppData/Local/Temp/opencode/lockscreen.png' });
await browser.close();
console.log('shot ok');
