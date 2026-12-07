// Captures every story screen at several viewports with Playwright into
// .local/screenshots (git-ignored), and checks each one for text that leaves
// the card, is clipped by a box it sits in, or collides with other text.
// Usage: start `npm run dev`, then `npm run screenshots -- [options]`.
//   --local              your own data (?data=local)
//   --data api           the data served by the CLI (with WRAPPED_URL set to its address)
//   --out v4             output folder name (default: latest)
//   --only 390,1920      only these viewports
//   --slides summary     only these screens (ids)
//   --names shown        start with project names shown on the share card
//   --projects long      give every project a 40-character name (stress test)
//   --exports            also check every export page (9:16, 4:5, 1:1), names hidden and shown
// The share sheet itself is driven by scripts/exports.mjs.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const local = args.includes('--local');
const dataParam = opt('--data') ? `data=${opt('--data')}` : local ? 'data=local' : null;
const outName = opt('--out') || 'latest';
const only = opt('--only')?.split(',');
const onlySlides = opt('--slides')?.split(',');
const names = opt('--names');
const projects = opt('--projects');
const base = process.env.WRAPPED_URL || 'http://127.0.0.1:5173/';
const set = [opt('--data') || (local ? 'local' : 'demo'), projects === 'long' && 'long-names', names === 'shown' && 'names-shown'].filter(Boolean).join('-');
const outDir = path.resolve('.local/screenshots', outName, set);
fs.mkdirSync(outDir, { recursive: true });

// Phones fill the screen; desktop windows show the 9:16 card. 1920x880 is a
// 1080p screen once the browser's own bars are taken off.
const viewports = [
  { name: 'phone-360x640', viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 },
  { name: 'phone-390x844', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 },
  { name: 'laptop-1366x768', viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 },
  { name: 'desktop-1920x880', viewport: { width: 1920, height: 880 }, deviceScaleFactor: 1 },
].filter((v) => !only || only.some((o) => v.name.includes(o)));

/** Text that sticks out of the card or a clipping box, or text boxes that overlap each other. */
function layoutProblems() {
  const checkRoot = document.querySelector('[data-check-root]');
  const frame = (checkRoot || document.querySelector('.frame')).getBoundingClientRect();
  const scope = checkRoot || [...document.querySelectorAll('.slide')].pop();
  const boxes = [];
  const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.textContent.trim()) continue;
    const el = node.parentElement;
    if (el.closest('[aria-hidden="true"]:not(.slide)') && !el.closest('svg') && !checkRoot) continue;
    if (getComputedStyle(el).visibility === 'hidden' || el.closest('[style*="opacity: 0"]')) continue;
    // Collisions are judged on the nearest non-inline box (its line-height, not
    // the font's full content area, which big serif numbers overrun by design).
    let box = el;
    while (box !== scope && getComputedStyle(box).display === 'inline') box = box.parentElement;
    const range = document.createRange();
    range.selectNodeContents(node);
    let ink = [...range.getClientRects()].filter((r) => r.width >= 1 && r.height >= 1);
    // Text cut short with an ellipsis only shows what fits in its box.
    let cut = null;
    for (let a = el; a && a !== scope; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.textOverflow === 'ellipsis' && cs.overflow !== 'visible') {
        cut = a.getBoundingClientRect();
        break;
      }
    }
    if (cut) ink = ink.map((r) => new DOMRect(Math.max(r.left, cut.left), r.top, Math.max(0, Math.min(r.right, cut.right) - Math.max(r.left, cut.left)), r.height)).filter((r) => r.width >= 1);
    if (!ink.length) continue;
    boxes.push({ text: node.textContent.trim().slice(0, 40), r: box.getBoundingClientRect(), ink, el: box, textEl: el });
  }
  const out = [];
  const tol = 1;
  const outside = (r, c) => r.left < c.left - tol || r.right > c.right + tol || r.top < c.top - tol || r.bottom > c.bottom + tol;
  for (const b of boxes) {
    if (b.ink.some((r) => outside(r, frame))) {
      out.push(`outside card: "${b.text}"`);
      continue;
    }
    // Clipped by a box with hidden overflow (a card, a tile), unless it is an
    // intended ellipsis.
    for (let a = b.textEl.parentElement; a && a !== scope; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.overflow === 'visible' || cs.textOverflow === 'ellipsis') continue;
      const c = a.getBoundingClientRect();
      // A glyph's full height overruns its line box a little: allow a quarter of it.
      const cutOff = (r) => r.left < c.left - tol || r.right > c.right + tol || r.top < c.top - r.height / 4 || r.bottom > c.bottom + r.height / 4;
      if (b.ink.some(cutOff)) {
        out.push(`clipped: "${b.text}"`);
        break;
      }
    }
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
const params = (extra) => [extra, dataParam, names && `names=${names}`, projects && `projects=${projects}`].filter(Boolean).join('&');
let problems = 0;
const report = (file, issues) => {
  problems += issues.length;
  console.log(file + (issues.length ? `\n  ! ${issues.join('\n  ! ')}` : ''));
};

for (const s of viewports) {
  const page = await browser.newPage({ viewport: s.viewport, deviceScaleFactor: s.deviceScaleFactor });
  // Screens without data are skipped by the story, so count them on the page.
  await page.goto(`${base}?${params('')}`, { waitUntil: 'networkidle' });
  const count = await page.locator('.progress span').count();
  for (let i = 0; i < count; i++) {
    await page.goto(`${base}?${params(`slide=${i + 1}`)}`, { waitUntil: 'networkidle' });
    const id = await page.locator('.slide').last().getAttribute('data-slide-id');
    if (onlySlides && !onlySlides.includes(id)) continue;
    await page.waitForTimeout(4200);
    const file = path.join(outDir, `${s.name}-${i + 1}-${id}.png`);
    await page.screenshot({ path: file });
    report(file, await page.evaluate(layoutProblems));
  }
  await page.close();
}

if (args.includes('--exports')) {
  const page = await browser.newPage();
  for (const shown of [false, true]) {
    for (const kind of ['stories', 'feed', 'story', 'square']) {
      const q = (n) => `${base}?${[`preview=${kind}`, `page=${n}`, dataParam, shown && 'names=shown', projects && `projects=${projects}`].filter(Boolean).join('&')}`;
      await page.goto(q(1), { waitUntil: 'networkidle' });
      const count = Number(await page.locator('[data-check-root]').getAttribute('data-pages'));
      for (let n = 1; n <= count; n++) {
        const size = kind === 'stories' || kind === 'story' ? { width: 1080, height: 1920 } : kind === 'feed' ? { width: 1080, height: 1350 } : { width: 1080, height: 1080 };
        await page.setViewportSize(size);
        await page.goto(q(n), { waitUntil: 'networkidle' });
        await page.waitForTimeout(400);
        const file = path.join(outDir, `export-${kind}-${shown ? 'names' : 'hidden'}-${n}.png`);
        await page.screenshot({ path: file });
        report(file, await page.evaluate(layoutProblems));
      }
    }
  }
  await page.close();
}

await browser.close();
console.log(problems ? `${problems} layout problem(s) found.` : 'No layout problems found.');
