// Drives the share sheet with Playwright and saves every export into
// .local/exports (git-ignored), plus screenshots of the open sheet.
// Usage: start `npm run dev`, then `npm run exports [-- --local]`.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const local = process.argv.includes('--local');
const base = process.env.WRAPPED_URL || 'http://127.0.0.1:5173/';
const outDir = path.resolve('.local/exports', local ? 'local' : 'demo');
fs.mkdirSync(outDir, { recursive: true });
const q = (extra) => `${base}?${[extra, local && 'data=local'].filter(Boolean).join('&')}`;

const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, acceptDownloads: true });
await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
const page = await context.newPage();

await page.goto(q(''), { waitUntil: 'networkidle' });
const count = await page.locator('.progress span').count();
await page.goto(q(`slide=${count}`), { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
await page.getByRole('button', { name: 'Share', exact: true }).click();
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(outDir, 'sheet-390x844.png') });

const sheet = page.getByRole('dialog');
for (const title of ['Carousel, as a PDF', 'Story images', 'Feed carousel', 'Square card', 'Story card']) {
  const started = Date.now();
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 240000 }), sheet.getByRole('button', { name: new RegExp(`^${title}`) }).click()]);
  const file = path.join(outDir, dl.suggestedFilename());
  await dl.saveAs(file);
  const kb = Math.round(fs.statSync(file).size / 1024);
  console.log(`${path.basename(file)}  ${kb} kB  ${((Date.now() - started) / 1000).toFixed(1)} s`);
}

await sheet.getByRole('button', { name: /^Copy image/ }).click();
await page.waitForFunction(() => document.querySelector('[role=dialog]')?.textContent?.includes('Copied') || document.querySelector('[role=dialog]')?.textContent?.includes('went wrong'), null, { timeout: 60000 });
const copied = await page.evaluate(async () => {
  const items = await navigator.clipboard.read();
  const blob = await items[0].getType('image/png');
  return blob.size;
});
console.log(`clipboard: image/png, ${Math.round(copied / 1024)} kB`);
const x = await sheet.getByRole('link', { name: /Post on X/ }).getAttribute('href');
console.log(`X intent: ${x}`);
await page.screenshot({ path: path.join(outDir, 'sheet-390x844-done.png') });

// The sheet on a desktop window.
const desk = await context.newPage();
await desk.setViewportSize({ width: 1920, height: 880 });
await desk.goto(q(`slide=${count}`), { waitUntil: 'networkidle' });
await desk.waitForTimeout(1500);
await desk.getByRole('button', { name: 'Share', exact: true }).click();
await desk.waitForTimeout(800);
await desk.screenshot({ path: path.join(outDir, 'sheet-1920x880.png') });

await browser.close();
