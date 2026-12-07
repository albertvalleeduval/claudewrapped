// Captures every story screen and both share-card exports with Playwright
// into .local/screenshots (git-ignored).
// Usage: start `npm run dev`, then `npm run screenshots [-- --local] [-- --out v1]`.
// --local captures your own data (?data=local).
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const local = args.includes('--local');
const outName = args.includes('--out') ? args[args.indexOf('--out') + 1] : 'latest';
const base = process.env.WRAPPED_URL || 'http://127.0.0.1:5173/';
const outDir = path.resolve('.local/screenshots', outName, local ? 'local' : 'demo');
fs.mkdirSync(outDir, { recursive: true });

const slides = ['intro', 'time', 'clock', 'projects', 'model', 'tokens', 'work', 'summary'];
// Falls back to an installed Chrome when Playwright's own browser is missing.
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
const shots = [
  { name: 'mobile', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 },
  { name: 'desktop', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
];
const query = (i) => `${base}?slide=${i + 1}${local ? '&data=local' : ''}`;
for (const s of shots) {
  const page = await browser.newPage({ viewport: s.viewport, deviceScaleFactor: s.deviceScaleFactor, acceptDownloads: true });
  for (let i = 0; i < slides.length; i++) {
    await page.goto(query(i), { waitUntil: 'networkidle' });
    await page.waitForTimeout(4200);
    const file = path.join(outDir, `${s.name}-${i + 1}-${slides[i]}.png`);
    await page.screenshot({ path: file });
    console.log(file);
  }
  if (s.name === 'mobile') {
    for (const [label, fmt] of [['Save story', '9x16'], ['Save square', '1x1']]) {
      const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.getByRole('button', { name: label }).click()]);
      const file = path.join(outDir, `card-${fmt}.png`);
      await dl.saveAs(file);
      console.log(file);
    }
  }
  await page.close();
}
await browser.close();
