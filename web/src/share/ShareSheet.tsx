import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useReducedMotion } from '../lib/still';
import type { Stats } from '../types';
import { BRANDS } from './brands';
import { postText } from '../lib/format';
import { cardImage, download, instagramFeed, instagramStories, linkedinPdf, yearTag, type ExportJob } from './exports';
import { useOffscreen } from './offscreen';

type Action = 'pdf' | 'stories' | 'feed' | 'square' | 'story' | 'copy' | 'native';
type State = { phase: 'busy'; progress: number | null } | { phase: 'done'; label: string } | { phase: 'error' };

function canShareFiles() {
  try {
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File([new Blob()], 'card.png', { type: 'image/png' })] });
  } catch {
    return false;
  }
}

/** A brand mark from Simple Icons (24-unit box), in one colour. */
const Mark = ({ path, color }: { path: string; color: string }) => (
  <svg viewBox="0 0 24 24" width="48%" height="48%" aria-hidden="true">
    <path d={path} fill={color} />
  </svg>
);

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
const Glyph = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="46%" height="46%" aria-hidden="true">
    {children}
  </svg>
);
const DownloadIcon = () => (
  <Glyph>
    <path d="M12 4v11M7 10.5l5 5 5-5M5 19.5h14" {...stroke} />
  </Glyph>
);
const CopyIcon = () => (
  <Glyph>
    <rect x="8.5" y="8.5" width="11" height="11" rx="2.2" {...stroke} />
    <path d="M15.5 8.5V6.2a1.7 1.7 0 0 0-1.7-1.7H6.2a1.7 1.7 0 0 0-1.7 1.7v7.6a1.7 1.7 0 0 0 1.7 1.7h2.3" {...stroke} />
  </Glyph>
);
const ShareIcon = () => (
  <Glyph>
    <path d="M12 14.5V4M8 7.5l4-3.5 4 3.5M7.5 11H6.2a1.7 1.7 0 0 0-1.7 1.7v5.6a1.7 1.7 0 0 0 1.7 1.7h11.6a1.7 1.7 0 0 0 1.7-1.7v-5.6a1.7 1.7 0 0 0-1.7-1.7h-1.3" {...stroke} />
  </Glyph>
);

/** Progress ring drawn around a tile while its file is being made. */
function Ring({ progress }: { progress: number | null }) {
  const reduced = useReducedMotion();
  const c = 2 * Math.PI * 46;
  const indeterminate = progress == null;
  return (
    <motion.svg
      className="share-ring"
      viewBox="0 0 100 100"
      aria-hidden="true"
      animate={indeterminate && !reduced ? { rotate: 360 } : undefined}
      transition={{ rotate: { duration: 1.1, ease: 'linear', repeat: Infinity } }}
    >
      <circle cx="50" cy="50" r="46" fill="none" stroke="color-mix(in srgb, var(--soot) 12%, transparent)" strokeWidth="5" />
      <circle
        cx="50"
        cy="50"
        r="46"
        fill="none"
        stroke="var(--clay)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={`${indeterminate ? c * 0.28 : c * Math.max(0.04, progress)} ${c}`}
        transform="rotate(-90 50 50)"
        style={{ transition: 'stroke-dasharray 0.3s ease' }}
      />
    </motion.svg>
  );
}

/**
 * The share sheet, laid out like a system one: a grid of targets, each a
 * labelled icon. Every file is drawn here, in the browser, from the same
 * screens. Nothing is uploaded; a file is saved, copied or handed to the
 * system share sheet only when its icon is pressed.
 */
export function ShareSheet({ stats, hideNames, onToggleNames, onClose }: { stats: Stats; hideNames: boolean; onToggleNames: () => void; onClose: () => void }) {
  const reduced = useReducedMotion();
  const { capture, done, portal } = useOffscreen();
  const [state, setState] = useState<Partial<Record<Action, State>>>({});
  const [xHint, setXHint] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const native = useMemo(canShareFiles, []);
  const busy = Object.values(state).some((s) => s?.phase === 'busy');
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
    const set = (s: State | undefined) => setState((all) => ({ ...all, [action]: s }));
    set({ phase: 'busy', progress: null });
    const job: ExportJob = { stats, hideNames, capture, onProgress: (d, t) => t > 1 && set({ phase: 'busy', progress: d / t }) };
    try {
      set({ phase: 'done', label: await work(job) });
    } catch (e) {
      // A dismissed system share sheet is not an error.
      set(e instanceof DOMException && e.name === 'AbortError' ? undefined : { phase: 'error' });
    } finally {
      done();
    }
    setTimeout(() => setState((all) => (all[action]?.phase === 'busy' ? all : { ...all, [action]: undefined })), 2600);
  };

  const save = (action: Action, make: (job: ExportJob) => Promise<Blob>, name: string) => () =>
    run(action, async (job) => {
      download(await make(job), name);
      return 'Saved';
    });

  const targets: { id: Action | 'x'; label: string; title: string; tile: string; icon: ReactNode; act?: () => void; href?: string }[] = [
    { id: 'pdf', label: 'Carousel', title: 'LinkedIn carousel, a PDF of 1080 × 1350 pages', tile: '#fff', icon: <Mark path={BRANDS.linkedin.path} color={BRANDS.linkedin.hex} />, act: save('pdf', linkedinPdf, `claude-wrapped-${tag}.pdf`) },
    { id: 'stories', label: 'Story', title: 'Instagram story images, 1080 × 1920, zipped', tile: BRANDS.instagram.hex, icon: <Mark path={BRANDS.instagram.path} color="#fff" />, act: save('stories', instagramStories, `claude-wrapped-${tag}-instagram-stories.zip`) },
    { id: 'feed', label: 'Feed', title: 'Instagram feed carousel, 1080 × 1350 images, zipped', tile: BRANDS.instagram.hex, icon: <Mark path={BRANDS.instagram.path} color="#fff" />, act: save('feed', instagramFeed, `claude-wrapped-${tag}-instagram-feed.zip`) },
    { id: 'x', label: 'Post', title: 'Post on X: opens X with a short text', tile: '#000', icon: <Mark path={BRANDS.x.path} color="#fff" />, href: `https://x.com/intent/post?text=${encodeURIComponent(postText(stats))}` },
    { id: 'square', label: 'Square card', title: 'Save the square card, PNG 1080 × 1080', tile: 'var(--bisque)', icon: <DownloadIcon />, act: save('square', (job) => cardImage(job, 'square'), `claude-wrapped-${tag}-1x1.png`) },
    { id: 'story', label: 'Story card', title: 'Save the story card, PNG 1080 × 1920', tile: 'var(--bisque)', icon: <DownloadIcon />, act: save('story', (job) => cardImage(job, 'story'), `claude-wrapped-${tag}-9x16.png`) },
    {
      id: 'copy',
      label: 'Copy image',
      title: 'Copy the 4:5 card (1080 × 1350) to the clipboard: fits a LinkedIn or Instagram post',
      tile: 'var(--bisque)',
      icon: <CopyIcon />,
      act: () =>
        run('copy', async (job) => {
          // The clipboard write starts inside the click; the image follows when drawn.
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': cardImage(job, 'portrait') })]);
          return 'Copied';
        }),
    },
    ...(native
      ? [
          {
            id: 'native' as const,
            label: 'More…',
            title: 'Share the story card with another app',
            tile: 'var(--bisque)',
            icon: <ShareIcon />,
            act: () =>
              run('native', async (job) => {
                const b = await cardImage(job, 'story');
                await navigator.share({ files: [new File([b], `claude-wrapped-${tag}-9x16.png`, { type: 'image/png' })], title: 'Claude Wrapped' });
                return 'Shared';
              }),
          },
        ]
      : []),
  ];

  return (
    <>
      <motion.div className="sheet-backdrop interactive" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }} />
      <motion.div
        className="sheet interactive"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-title"
        initial={reduced ? { opacity: 0 } : { y: '100%' }}
        animate={reduced ? { opacity: 1 } : { y: 0 }}
        transition={reduced ? { duration: 0.2 } : { type: 'spring', stiffness: 260, damping: 30 }}
      >
        <div className="sheet-grip" aria-hidden="true" />
        <div className="sheet-head">
          <h2 id="share-title">Share your year</h2>
          <button ref={closeRef} type="button" className="sheet-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <div className="share-grid">
          {targets.map((t) => {
            const s = t.id === 'x' ? undefined : state[t.id];
            const label = s?.phase === 'done' ? s.label : s?.phase === 'error' ? 'Failed' : t.label;
            const inner = (
              <>
                <span className="share-tile" style={{ background: t.tile, color: 'var(--soot)' }}>
                  {t.icon}
                  {s?.phase === 'busy' && <Ring progress={s.progress} />}
                </span>
                <span className={`share-label${s?.phase === 'done' ? ' ok' : ''}`}>{label}</span>
              </>
            );
            return t.href ? (
              <a key={t.id} className="share-target" href={t.href} target="_blank" rel="noopener noreferrer" title={t.title} aria-label={t.title} onClick={() => setXHint(true)}>
                {inner}
              </a>
            ) : (
              <button
                key={t.id}
                type="button"
                className="share-target"
                onClick={t.act}
                disabled={busy && s?.phase !== 'busy'}
                aria-busy={s?.phase === 'busy'}
                title={t.title}
                aria-label={t.title}
              >
                {inner}
              </button>
            );
          })}
        </div>

        <p className="sheet-hint" aria-live="polite">
          {xHint ? 'X only gets the text. Attach the card you saved or copied.' : ' '}
        </p>
        <p className="sheet-foot">
          Names {hideNames ? 'hidden' : 'shown'} in every file ·{' '}
          <button type="button" className="text-link" onClick={onToggleNames} aria-pressed={hideNames}>
            {hideNames ? 'show names' : 'hide names'}
          </button>{' '}
          · nothing uploaded
        </p>
      </motion.div>
      {portal}
    </>
  );
}
