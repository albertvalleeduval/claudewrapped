// Captures every story screen at several viewports, plus both share-card
// exports, with Playwright into .local/screenshots (git-ignored). Also checks
// each screen for text that leaves the story card or collides with other text.
// Usage: start `npm run dev`, then `npm run screenshots [-- --local] [-- --out v2]`.
// --local captures your own data (?data=local).
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const local = args.includes('--local');
const outName = args.includes('--out') ? args[args.indexOf('--out') + 1] : 'latest';
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
const base = process.env.WRAPPED_URL || 'http://127.0.0.1:5173/';
const outDir = path.resolve('.local/screenshots', outName, local ? 'local' : 'demo');
fs.mkdirSync(outDir, { recursive: true });

const slides = ['intro', 'time', 'clock', 'projects', 'languages', 'model', 'drive', 'tokens', 'work', 'summary'];
// Phones fill the screen; desktop windows show the 9:16 card. 1920x880 is a
// 1080p screen once the browser's own bars are taken off.
const viewports = [
  { name: 'phone-360x640', viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 },
  { name: 'phone-390x844', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 },
  { name: 'laptop-1366x768', viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 },
  { name: 'desktop-1920x880', viewport: { width: 1920, height: 880 }, deviceScaleFactor: 1 },
].filter((v) => !only || only.some((o) => v.name.includes(o)));

/** Text that sticks out of the card, or text boxes that overlap each other. */
function layoutProblems() {
  const frame = document.querySelector('.frame').getBoundingClientRect();
  const slide = [...document.querySelectorAll('.slide')].pop();
  const boxes = [];
  const walker = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.textContent.trim()) continue;
    const el = node.parentElement;
    if (el.closest('[aria-hidden="true"]:not(.slide)') && !el.closest('svg')) continue;
    // Collisions are judged on the nearest non-inline box (its line-height, not
    // the font's full content area, which big serif numbers overrun by design).
    let box = el;
    while (box !== slide && getComputedStyle(box).display === 'inline') box = box.parentElement;
    const range = document.createRange();
    range.selectNodeContents(node);
    const ink = [...range.getClientRects()].filter((r) => r.width >= 1 && r.height >= 1);
    if (!ink.length) continue;
    boxes.push({ text: node.textContent.trim().slice(0, 40), r: box.getBoundingClientRect(), ink, el: box });
  }
  const out = [];
  const tol = 1;
  for (const b of boxes) {
    for (const r of b.ink) if (r.left < frame.left - tol || r.right > frame.right + tol || r.top < frame.top - tol || r.bottom > frame.bottom + tol) out.push(`outside card: "${b.text}"`);
  }
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const c = boxes[j];
      if (a.el === c.el || a.el.contains(c.el) || c.el.contains(a.el)) continue;
      const w = Math.min(a.r.right, c.r.right) - Math.max(a.r.left, c.r.left);
      const h = Math.min(a.r.bottom, c.r.bottom) - Math.max(a.r.top, c.r.top);
      // Line boxes of large serif type overlap a little by design: only flag real collisions.
      if (w > 4 && h > Math.min(a.r.height, c.r.height) * 0.35) out.push(`collision: "${a.text}" / "${c.text}"`);
    }
  }
  return [...new Set(out)];
}

// Falls back to an installed Chrome when Playwright's own browser is missing.
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
const query = (i) => `${base}?slide=${i + 1}${local ? '&data=local' : ''}`;
let problems = 0;
for (const s of viewports) {
  const page = await browser.newPage({ viewport: s.viewport, deviceScaleFactor: s.deviceScaleFactor, acceptDownloads: true });
  for (let i = 0; i < slides.length; i++) {
    await page.goto(query(i), { waitUntil: 'networkidle' });
    await page.waitForTimeout(4200);
    const file = path.join(outDir, `${s.name}-${i + 1}-${slides[i]}.png`);
    await page.screenshot({ path: file });
    const issues = await page.evaluate(layoutProblems);
    problems += issues.length;
    console.log(file + (issues.length ? `\n  ! ${issues.join('\n  ! ')}` : ''));
  }
  if (s.name === 'phone-390x844') {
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
console.log(problems ? `${problems} layout problem(s) found.` : 'No layout problems found.');
