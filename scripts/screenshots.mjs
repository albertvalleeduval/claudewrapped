// Captures every story screen with Playwright into .local/screenshots (git-ignored).
// Usage: start `npm run dev`, then `npm run screenshots [-- --local]`.
// --local captures your own data (?data=local) into .local/screenshots/local.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const local = process.argv.includes('--local');
const base = process.env.WRAPPED_URL || 'http://127.0.0.1:5173/';
const outDir = path.resolve('.local/screenshots', local ? 'local' : 'demo');
fs.mkdirSync(outDir, { recursive: true });

const slides = ['intro', 'hours', 'projects', 'clock', 'summary'];
// Falls back to an installed Chrome when Playwright's own browser is missing.
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
const shots = [
  { name: 'mobile', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 },
  { name: 'desktop', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
];
for (const s of shots) {
  const page = await browser.newPage({ viewport: s.viewport, deviceScaleFactor: s.deviceScaleFactor });
  for (let i = 0; i < slides.length; i++) {
    const url = `${base}?slide=${i + 1}${local ? '&data=local' : ''}`;
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3800);
    const file = path.join(outDir, `${s.name}-${i + 1}-${slides[i]}.png`);
    await page.screenshot({ path: file });
    console.log(file);
  }
  await page.close();
}
await browser.close();
