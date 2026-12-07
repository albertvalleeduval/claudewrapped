import { buildSlides } from '../slides/registry';
import type { CardFormat } from '../slides/Summary';
import type { Stats } from '../types';
import type { Capture } from './offscreen';
import { CardPage, ExportSlide } from './pages';

// Sizes: LinkedIn document posts and Instagram feed posts are 4:5 portrait
// (1080x1350); Instagram stories are 9:16 (1080x1920). LinkedIn takes PDFs up
// to 100 MB and 300 pages; Instagram carousels up to 20 images.
export const FEED = { w: 1080, h: 1350 };
export const STORY = { w: 1080, h: 1920 };
const CARD_SIZE: Record<CardFormat, { w: number; h: number }> = { story: STORY, portrait: FEED, square: { w: 1080, h: 1080 } };

export interface ExportJob {
  stats: Stats;
  /** The share card's "hide names" choice applies to every export. */
  hideNames: boolean;
  capture: Capture;
  onProgress?: (done: number, total: number) => void;
}

export const yearTag = (stats: Stats) => (stats.year === 'all' ? 'all-time' : String(stats.year));

/** The story screens for an export, without the interactive summary screen. */
function screens(stats: Stats, hideNames: boolean, introCta: string) {
  return buildSlides(stats, { hideProjectNames: hideNames, onToggleProjectNames: () => {}, introCta });
}

async function captureAll(job: ExportJob, pages: PageDef[]) {
  const out: { id: string; canvas: HTMLCanvasElement }[] = [];
  for (const [i, p] of pages.entries()) {
    job.onProgress?.(i, pages.length);
    out.push({ id: p.id, canvas: await job.capture(p.node, p.w, p.h) });
  }
  job.onProgress?.(pages.length, pages.length);
  return out;
}

/** 'feed' and 'stories' are the multi-page exports; a card format is that card alone. */
export type PageKind = 'feed' | 'stories' | CardFormat;
export interface PageDef {
  id: string;
  node: React.ReactNode;
  w: number;
  h: number;
}

/**
 * The pages of each export, before drawing. feed: 4:5 pages (the intro as a
 * cover, every screen, then the share card); stories: 9:16 images (every screen,
 * then the share card); a card format: that card alone.
 */
export function pageList(stats: Stats, hideNames: boolean, kind: PageKind): PageDef[] {
  if (kind === 'feed' || kind === 'stories') {
    const { w, h } = kind === 'feed' ? FEED : STORY;
    return [
      ...screens(stats, hideNames, kind === 'feed' ? 'swipe →' : 'tap for more →').map((s) => ({ id: s.id, node: <ExportSlide slide={s} w={w} h={h} />, w, h })),
      { id: 'card', node: <CardPage stats={stats} hideNames={hideNames} format={kind === 'feed' ? 'portrait' : 'story'} />, w, h },
    ];
  }
  const { w, h } = CARD_SIZE[kind];
  return [{ id: kind, node: <CardPage stats={stats} hideNames={hideNames} format={kind} />, w, h }];
}

export const feedPages = (job: ExportJob) => captureAll(job, pageList(job.stats, job.hideNames, 'feed'));
export const storyPages = (job: ExportJob) => captureAll(job, pageList(job.stats, job.hideNames, 'stories'));

export async function cardImage(job: ExportJob, format: CardFormat) {
  const [page] = await captureAll(job, pageList(job.stats, job.hideNames, format));
  return pngBlob(page.canvas);
}

export const pngBlob = (c: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode the image'))), 'image/png'));

/**
 * LinkedIn document carousel: one 1080x1350 page per screen. Pages are
 * images (JPEG, quality 0.9) with the bundled fonts already drawn in, which is
 * how LinkedIn shows a document anyway, and it keeps the file to a few MB.
 */
export async function linkedinPdf(job: ExportJob) {
  const pages = await feedPages(job);
  const { jsPDF } = await import('jspdf');
  const { w, h } = FEED;
  const pdf = new jsPDF({ unit: 'px', format: [w, h], orientation: 'portrait', hotfixes: ['px_scaling'], compress: true });
  pages.forEach((p, i) => {
    if (i > 0) pdf.addPage([w, h], 'portrait');
    pdf.addImage(p.canvas.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, w, h, undefined, 'FAST');
  });
  pdf.setProperties({ title: `Claude Wrapped ${yearTag(job.stats)}`, creator: 'claude-yearbook (unofficial)' });
  return pdf.output('blob');
}

/** PNGs in a zip, stored as they are (PNG is already compressed). */
async function zipOf(pages: { id: string; canvas: HTMLCanvasElement }[], prefix: string) {
  const { zipSync } = await import('fflate');
  const files: Record<string, Uint8Array> = {};
  for (const [i, p] of pages.entries()) {
    files[`${prefix}-${String(i + 1).padStart(2, '0')}-${p.id}.png`] = new Uint8Array(await (await pngBlob(p.canvas)).arrayBuffer());
  }
  const zipped = zipSync(files, { level: 0 });
  return new Blob([zipped.slice().buffer], { type: 'application/zip' });
}

export async function instagramStories(job: ExportJob) {
  return zipOf(await storyPages(job), `claude-wrapped-${yearTag(job.stats)}-story`);
}

export async function instagramFeed(job: ExportJob) {
  return zipOf(await feedPages(job), `claude-wrapped-${yearTag(job.stats)}-feed`);
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Text for the X compose window. Only numbers the card already shows, never project names. */
export function postText(stats: Stats) {
  const year = stats.year === 'all' ? 'My time' : `My ${stats.year}`;
  const parts = [`${Math.round(stats.totals.hours)} hours`, `a ${stats.totals.longestStreak.days}-day streak`];
  if (stats.favourite.model) parts.push(`mostly ${stats.favourite.model.label}`);
  return `${year} with Claude: ${parts.join(', ')}. Apparently I'm ${stats.archetype.name}. #ClaudeWrapped`;
}

export const xIntentUrl = (stats: Stats) => `https://x.com/intent/post?text=${encodeURIComponent(postText(stats))}`;
