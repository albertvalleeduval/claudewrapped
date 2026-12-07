import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from '../lib/still';
import type { Stats } from '../types';
import { cardImage, download, instagramFeed, instagramStories, linkedinPdf, yearTag, xIntentUrl, type ExportJob } from './exports';
import { useOffscreen } from './offscreen';

type Action = 'pdf' | 'stories' | 'feed' | 'square' | 'story' | 'copy' | 'native';

const size = (b: Blob) => (b.size >= 1e6 ? `${(b.size / 1e6).toFixed(1)} MB` : `${Math.round(b.size / 1e3)} kB`);

function canShareFiles() {
  try {
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File([new Blob()], 'card.png', { type: 'image/png' })] });
  } catch {
    return false;
  }
}

/**
 * The share sheet: every format is drawn here, in the browser, from the
 * same screens. Nothing is uploaded; files are saved, copied or handed to the
 * system share sheet only when you press a button.
 */
export function ShareSheet({ stats, hideNames, onToggleNames, onClose }: { stats: Stats; hideNames: boolean; onToggleNames: () => void; onClose: () => void }) {
  const reduced = useReducedMotion();
  const { capture, done, portal } = useOffscreen();
  const [busy, setBusy] = useState<Action | null>(null);
  const [status, setStatus] = useState<Partial<Record<Action, string>>>({});
  const closeRef = useRef<HTMLButtonElement>(null);
  const native = useMemo(canShareFiles, []);
  const tag = yearTag(stats);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const run = async (action: Action, work: (job: ExportJob) => Promise<string>) => {
    if (busy) return;
    setBusy(action);
    setStatus((s) => ({ ...s, [action]: 'Preparing…' }));
    const job: ExportJob = { stats, hideNames, capture, onProgress: (d, t) => t > 1 && setStatus((s) => ({ ...s, [action]: `Drawing ${Math.min(d + 1, t)} of ${t}…` })) };
    try {
      const msg = await work(job);
      setStatus((s) => ({ ...s, [action]: msg }));
    } catch (e) {
      // A dismissed system share sheet is not an error.
      const aborted = e instanceof DOMException && e.name === 'AbortError';
      setStatus((s) => ({ ...s, [action]: aborted ? '' : 'Something went wrong. Try again.' }));
    } finally {
      done();
      setBusy(null);
    }
  };

  const rows: { section: string; items: { id: Action; title: string; note: string; act: () => void }[] }[] = [
    {
      section: 'LinkedIn',
      items: [
        {
          id: 'pdf',
          title: 'Carousel, as a PDF',
          note: 'Pages of 1080 × 1350 for a document post',
          act: () =>
            run('pdf', async (job) => {
              const b = await linkedinPdf(job);
              download(b, `claude-wrapped-${tag}.pdf`);
              return `Saved · ${size(b)}`;
            }),
        },
      ],
    },
    {
      section: 'Instagram',
      items: [
        {
          id: 'stories',
          title: 'Story images',
          note: 'One 1080 × 1920 image per screen, zipped',
          act: () =>
            run('stories', async (job) => {
              const b = await instagramStories(job);
              download(b, `claude-wrapped-${tag}-instagram-stories.zip`);
              return `Saved · ${size(b)}`;
            }),
        },
        {
          id: 'feed',
          title: 'Feed carousel',
          note: '1080 × 1350 images, zipped, up to 20 per post',
          act: () =>
            run('feed', async (job) => {
              const b = await instagramFeed(job);
              download(b, `claude-wrapped-${tag}-instagram-feed.zip`);
              return `Saved · ${size(b)}`;
            }),
        },
      ],
    },
    {
      section: 'X and everywhere else',
      items: [
        {
          id: 'square',
          title: 'Square card',
          note: 'PNG, 1080 × 1080',
          act: () =>
            run('square', async (job) => {
              const b = await cardImage(job, 'square');
              download(b, `claude-wrapped-${tag}-1x1.png`);
              return `Saved · ${size(b)}`;
            }),
        },
        {
          id: 'story',
          title: 'Story card',
          note: 'PNG, 1080 × 1920',
          act: () =>
            run('story', async (job) => {
              const b = await cardImage(job, 'story');
              download(b, `claude-wrapped-${tag}-9x16.png`);
              return `Saved · ${size(b)}`;
            }),
        },
        {
          id: 'copy',
          title: 'Copy image',
          note: 'The square card, to paste anywhere',
          act: () =>
            run('copy', async (job) => {
              // The clipboard write starts inside the click; the image follows when drawn.
              await navigator.clipboard.write([new ClipboardItem({ 'image/png': cardImage(job, 'square') })]);
              return 'Copied';
            }),
        },
        ...(native
          ? [
              {
                id: 'native' as Action,
                title: 'Share…',
                note: 'Hand the story card to another app',
                act: () =>
                  run('native', async (job) => {
                    const b = await cardImage(job, 'story');
                    await navigator.share({ files: [new File([b], `claude-wrapped-${tag}-9x16.png`, { type: 'image/png' })], title: 'Claude Wrapped' });
                    return 'Shared';
                  }),
              },
            ]
          : []),
      ],
    },
  ];

  return (
    <>
      <motion.div
        className="sheet-backdrop interactive"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
      />
      <motion.div
        className="sheet interactive"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-title"
        initial={reduced ? { opacity: 0 } : { y: '100%' }}
        animate={reduced ? { opacity: 1 } : { y: 0 }}
        transition={reduced ? { duration: 0.2 } : { type: 'spring', stiffness: 260, damping: 30 }}
      >
        <div className="sheet-head">
          <h2 id="share-title">Share your year</h2>
          <button ref={closeRef} type="button" className="sheet-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        {rows.map((r) => (
          <section key={r.section} className="sheet-section">
            <h3>{r.section}</h3>
            {r.items.map((it) => (
              <button key={it.id} type="button" className="sheet-row" onClick={it.act} disabled={!!busy && busy !== it.id} aria-busy={busy === it.id}>
                <span className="sheet-title">{it.title}</span>
                <span className="sheet-note">{it.note}</span>
                <span className="sheet-status" aria-live="polite">
                  {status[it.id]}
                </span>
              </button>
            ))}
            {r.section.startsWith('X') && (
              <>
                <a className="sheet-row" href={xIntentUrl(stats)} target="_blank" rel="noopener noreferrer">
                  <span className="sheet-title">Post on X</span>
                  <span className="sheet-note">Opens X with a short text, nothing else</span>
                  <span className="sheet-status">↗</span>
                </a>
                <p className="sheet-hint">X only receives the text. Save or copy the card first, then attach it to your post yourself.</p>
              </>
            )}
          </section>
        ))}
        <p className="sheet-foot">
          Project names are {hideNames ? 'hidden' : 'shown'} in every file.{' '}
          <button type="button" className="text-link" onClick={onToggleNames} aria-pressed={hideNames}>
            {hideNames ? 'show names' : 'hide names'}
          </button>
          <br />
          Everything is drawn on this device. Nothing is uploaded.
        </p>
      </motion.div>
      {portal}
    </>
  );
}
