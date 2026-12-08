import { motion } from 'motion/react';
import { useReducedMotion } from '../lib/still';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

export interface SlideDef {
  id: string;
  /** Ground colour of the slide; also used for the colour flood. */
  bg: string;
  /** Ink colour for the story chrome on this slide. */
  fg: string;
  dark?: boolean;
  /** Auto-advance after this many ms. Omit to stay (last slide). */
  duration?: number;
  /** Plain-language summary announced to screen readers. */
  label: string;
  render: (ctx: { paused: boolean }) => ReactNode;
}

interface Layer {
  key: number;
  index: number;
  origin: { x: number; y: number };
}

const HOLD_MS = 220;

/**
 * Story mechanics: segmented progress, tap left/right, arrow keys, space or
 * press-and-hold to pause, auto-pause when the tab is hidden, colour flood
 * transitions (a crossfade under reduced motion).
 */
export function Story({ slides, brand }: { slides: SlideDef[]; brand: ReactNode }) {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(() => {
    const n = Number(new URLSearchParams(window.location.search).get('slide'));
    return Number.isFinite(n) && n >= 1 && n <= slides.length ? n - 1 : 0;
  });
  const [layers, setLayers] = useState<Layer[]>(() => [{ key: 0, index, origin: { x: 50, y: 50 } }]);
  const [userPaused, setUserPaused] = useState(false);
  const [holding, setHolding] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);
  const paused = userPaused || holding || hidden;
  const keyRef = useRef(1);
  const frameRef = useRef<HTMLDivElement>(null);

  const go = useCallback(
    (next: number, origin = { x: next > index ? 100 : 0, y: 50 }) => {
      if (next < 0 || next >= slides.length || next === index) return;
      setIndex(next);
      const key = keyRef.current++;
      setLayers((ls) => [...ls.slice(-1), { key, index: next, origin }]);
    },
    [index, slides.length],
  );

  // Drop covered layers once the flood has finished.
  useEffect(() => {
    if (layers.length < 2) return;
    const t = setTimeout(() => setLayers((ls) => ls.slice(-1)), reduced ? 350 : 750);
    return () => clearTimeout(t);
  }, [layers, reduced]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // An open dialog (the share sheet) owns the keyboard; Escape closes it.
      if (document.querySelector('[aria-modal="true"]')) return;
      if (e.key === 'ArrowRight') go(index + 1);
      else if (e.key === 'ArrowLeft') go(index - 1);
      else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        setUserPaused((p) => !p);
      }
    };
    const onVis = () => setHidden(document.hidden);
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [go, index]);

  // Tap vs hold anywhere on the frame, except on real controls.
  // Left 30% goes back, the rest goes forward.
  const press = useRef<{ t: number; timer: number } | null>(null);
  const isControl = (e: React.PointerEvent) => (e.target as Element).closest?.('button, a, .interactive, .chrome') != null;
  const onPointerDown = (e: React.PointerEvent) => {
    if (isControl(e) || e.button !== 0) return;
    const timer = window.setTimeout(() => setHolding(true), HOLD_MS);
    press.current = { t: Date.now(), timer };
  };
  const endPress = (e: React.PointerEvent, cancelled = false) => {
    const p = press.current;
    press.current = null;
    if (!p) return;
    clearTimeout(p.timer);
    const wasHold = Date.now() - p.t >= HOLD_MS;
    setHolding(false);
    const rect = frameRef.current?.getBoundingClientRect();
    if (wasHold || cancelled || !rect) return;
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    go(x < 30 ? index - 1 : index + 1, { x, y });
  };

  const slide = slides[index];

  return (
    <div className="stage" style={{ background: '#120f0c' }}>
      <div
        ref={frameRef}
        className="frame"
        style={{ color: slide.fg, background: slides[layers[0].index].bg }}
        role="region"
        aria-roledescription="story"
        aria-label="Claude Wrapped"
        onPointerDown={onPointerDown}
        onPointerUp={(e) => endPress(e)}
        onPointerLeave={(e) => endPress(e, true)}
        onPointerCancel={(e) => endPress(e, true)}
        onContextMenu={(e) => e.preventDefault()}
      >
        {layers.map((l, i) => {
          const s = slides[l.index];
          const entering = i > 0;
          return (
            <motion.div
              key={l.key}
              className={`slide grain${s.dark ? ' on-dark' : ''}`}
              data-slide-id={s.id}
              style={{ background: s.bg, color: s.fg, zIndex: i + 1 }}
              initial={
                entering
                  ? reduced
                    ? { opacity: 0 }
                    : { clipPath: `circle(0% at ${l.origin.x}% ${l.origin.y}%)` }
                  : false
              }
              animate={reduced ? { opacity: 1 } : { clipPath: `circle(150% at ${l.origin.x}% ${l.origin.y}%)` }}
              transition={reduced ? { duration: 0.3 } : { duration: 0.7, ease: [0.65, 0, 0.35, 1] }}
              aria-hidden={l.index !== index}
            >
              {s.render({ paused })}
            </motion.div>
          );
        })}

        <Progress count={slides.length} index={index} duration={slide.duration} paused={paused} onDone={() => go(index + 1)} />

        <div className="chrome">
          <div className="brand">{brand}</div>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setUserPaused((p) => !p)}
            aria-label={userPaused ? 'Play story' : 'Pause story'}
            aria-pressed={userPaused}
          >
            {userPaused ? <PlayIcon /> : <PauseIcon />}
          </button>
        </div>

        {/* Keyboard and screen-reader navigation; pointer taps are handled on the frame. */}
        <div className="sr-only">
          <button type="button" onClick={() => go(index - 1)} disabled={index === 0}>
            Previous screen
          </button>
          <button type="button" onClick={() => go(index + 1)} disabled={index === slides.length - 1}>
            Next screen
          </button>
        </div>

        <p className="sr-only" aria-live="polite">
          {`Screen ${index + 1} of ${slides.length}. ${slide.label}`}
        </p>
        {/* Pausing is announced to screen readers only: the play button shows it on screen. */}
        <p className="sr-only" aria-live="polite">
          {userPaused ? 'Paused.' : ''}
        </p>
      </div>
    </div>
  );
}

function Progress({ count, index, duration, paused, onDone }: { count: number; index: number; duration?: number; paused: boolean; onDone: () => void }) {
  const [p, setP] = useState(0);
  const elapsed = useRef(0);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    elapsed.current = 0;
    setP(0);
  }, [index]);

  useEffect(() => {
    if (paused || !duration) return;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      elapsed.current += now - last;
      last = now;
      const v = Math.min(1, elapsed.current / duration);
      setP(v);
      if (v >= 1) doneRef.current();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused, duration, index]);

  return (
    <div className="progress" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span key={i}>
          <i style={{ transform: `scaleX(${i < index ? 1 : i > index ? 0 : duration ? p : 1})` }} />
        </span>
      ))}
    </div>
  );
}

const PauseIcon = () => (
  <svg viewBox="0 0 24 24" width="45%" height="45%" aria-hidden="true">
    <rect x="6" y="5" width="4" height="14" rx="1.5" fill="currentColor" />
    <rect x="14" y="5" width="4" height="14" rx="1.5" fill="currentColor" />
  </svg>
);

const PlayIcon = () => (
  <svg viewBox="0 0 24 24" width="45%" height="45%" aria-hidden="true">
    <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" fill="currentColor" />
  </svg>
);
