// Drives the share sheet with Playwright and saves every export into
// .local/exports (git-ignored), plus screenshots of the open sheet at every
// viewport.
// Usage: start `npm run dev`, then `npm run exports -- [--local] [--names shown] [--out name]`.
// Against the CLI's own server: WRAPPED_URL=http://127.0.0.1:<port>/ npm run exports -- --data api
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const local = args.includes('--local');
const dataParam = opt('--data') ? `data=${opt('--data')}` : local ? 'data=local' : null;
const names = opt('--names');
const base = process.env.WRAPPED_URL || 'http://127.0.0.1:5173/';
const outDir = path.resolve('.local/exports', opt('--out') || [opt('--data') || (local ? 'local' : 'demo'), names === 'shown' && 'names'].filter(Boolean).join('-'));
fs.mkdirSync(outDir, { recursive: true });
const q = (extra) => `${base}?${[extra, dataParam, names && `names=${names}`].filter(Boolean).join('&')}`;

const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, acceptDownloads: true });
await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
const page = await context.newPage();
// Anything the page's Content-Security-Policy blocks shows up as a console error.
const cspErrors = [];
context.on('console', (m) => /Content Security Policy/i.test(m.text()) && cspErrors.push(m.text()));

await page.goto(q(''), { waitUntil: 'networkidle' });
const count = await page.locator('.progress span').count();
const openSheet = async (p) => {
  await p.goto(q(`slide=${count}`), { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  await p.getByRole('button', { name: 'Share', exact: true }).click();
  await p.waitForTimeout(800);
};
await openSheet(page);

// The story's arrow keys must not navigate away from an open sheet.
await page.keyboard.press('ArrowRight');
await page.keyboard.press('ArrowLeft');
if (!(await page.getByRole('dialog').isVisible())) throw new Error('Arrow keys closed the share sheet');
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
if (await page.getByRole('dialog').isVisible()) throw new Error('Escape did not close the share sheet');
await page.getByRole('button', { name: 'Share', exact: true }).click();
await page.waitForTimeout(800);
console.log('keys: arrows ignored while the sheet is open, Escape closes it');

const sheet = page.getByRole('dialog');
for (const label of ['LinkedIn carousel', 'Instagram story', 'Instagram feed', 'Save the square card', 'Save the story card']) {
  const started = Date.now();
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 240000 }), sheet.getByRole('button', { name: new RegExp(`^${label}`) }).click()]);
  const file = path.join(outDir, dl.suggestedFilename());
  await dl.saveAs(file);
  const kb = Math.round(fs.statSync(file).size / 1024);
  console.log(`${path.basename(file)}  ${kb} kB  ${((Date.now() - started) / 1000).toFixed(1)} s`);
  if (label === 'LinkedIn carousel') await page.screenshot({ path: path.join(outDir, 'sheet-saved-390x844.png') });
}

await sheet.getByRole('button', { name: /^Copy the 4:5 card/ }).click();
await page.waitForFunction(() => /Copied|Failed/.test(document.querySelector('[role=dialog]')?.textContent || ''), null, { timeout: 60000 });
const copied = await page.evaluate(async () => {
  const items = await navigator.clipboard.read();
  return (await items[0].getType('image/png')).size;
});
console.log(`clipboard: image/png, ${Math.round(copied / 1024)} kB`);
const xLink = sheet.getByRole('link', { name: /Post on X/ });
console.log(`X intent: ${await xLink.getAttribute('href')}`);
// Tap X without leaving the page, to show its hint.
await page.evaluate(() => document.querySelector('[role=dialog] a')?.addEventListener('click', (e) => e.preventDefault()));
await xLink.click();
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(outDir, 'sheet-after-x-390x844.png') });

// The open sheet at every viewport.
const shotDir = opt('--shots') ? path.resolve(opt('--shots')) : outDir;
fs.mkdirSync(shotDir, { recursive: true });
for (const [w, h, dpr] of [[360, 640, 2], [390, 844, 2], [1366, 768, 1], [1920, 880, 1]]) {
  const p = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  await openSheet(p);
  const box = await p.locator('.frame').boundingBox();
  const scrolls = await p.evaluate(() => {
    const s = document.querySelector('.sheet');
    return s.scrollHeight > s.clientHeight + 1 || s.getBoundingClientRect().top < document.querySelector('.frame').getBoundingClientRect().top;
  });
  const small = await p.evaluate(() => [...document.querySelectorAll('.share-target, .sheet-close')].filter((e) => e.getBoundingClientRect().width < 44 || e.getBoundingClientRect().height < 44).length);
  await p.screenshot({ path: path.join(shotDir, `sheet-${w}x${h}${names === 'shown' ? '-names' : ''}.png`), clip: box });
  console.log(`sheet ${w}x${h}: ${scrolls ? 'DOES NOT FIT' : 'fits'}, ${small} target(s) under 44 px`);
  await p.close();
}

await browser.close();
if (cspErrors.length) {
  console.log(['CSP blocked something:', ...new Set(cspErrors)].join('\n  '));
  process.exitCode = 1;
} else console.log('No CSP violations.');
