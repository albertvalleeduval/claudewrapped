import { getFontEmbedCSS, toCanvas } from 'html-to-image';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { StillContext } from '../lib/still';

interface Job {
  key: number;
  node: ReactNode;
  w: number;
  h: number;
  resolve: (c: HTMLCanvasElement) => void;
  reject: (e: unknown) => void;
}

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

/** Every face the pages use, so the embedded font CSS is complete from the first capture. */
function FontSampler() {
  return (
    <div style={{ position: 'absolute', opacity: 0 }}>
      <span style={{ fontFamily: 'var(--serif)' }}>Aa</span>
      <em style={{ fontFamily: 'var(--serif)', fontStyle: 'italic' }}>Aa</em>
      <span style={{ fontFamily: 'var(--sans)' }}>Aa</span>
      <span style={{ fontFamily: 'var(--mono)' }}>Aa</span>
    </div>
  );
}

/**
 * Renders one page at a time far off-screen, at its final state, and turns it
 * into a canvas with html-to-image. Fonts are embedded once and reused, so the
 * pages carry the bundled Fraunces and Geist. Nothing leaves the browser.
 */
export function useOffscreen() {
  const [job, setJob] = useState<Job | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const fontCss = useRef<Promise<string> | null>(null);
  const keyRef = useRef(0);

  useEffect(() => {
    if (!job) return;
    (async () => {
      await document.fonts.ready;
      for (let i = 0; i < 3; i++) await nextFrame();
      const root = rootRef.current;
      const page = root?.querySelector<HTMLElement>('[data-export-page]');
      if (!root || !page) throw new Error('Nothing to capture');
      fontCss.current ??= getFontEmbedCSS(root);
      const fontEmbedCSS = await fontCss.current;
      const canvas = await toCanvas(page, { width: job.w, height: job.h, canvasWidth: job.w, canvasHeight: job.h, pixelRatio: 1, skipAutoScale: true, fontEmbedCSS });
      job.resolve(canvas);
    })().catch(job.reject);
  }, [job]);

  const capture = useCallback(
    (node: ReactNode, w: number, h: number) => new Promise<HTMLCanvasElement>((resolve, reject) => setJob({ key: keyRef.current++, node, w, h, resolve, reject })),
    [],
  );
  const done = useCallback(() => setJob(null), []);

  const portal = job
    ? createPortal(
        <div ref={rootRef} aria-hidden="true" style={{ position: 'fixed', left: -30000, top: 0, pointerEvents: 'none' }}>
          <StillContext.Provider value={true}>
            <div key={job.key} data-export-page="" style={{ width: job.w, height: job.h }}>
              {job.node}
            </div>
          </StillContext.Provider>
          <FontSampler />
        </div>,
        document.body,
      )
    : null;

  return { capture, done, portal };
}

export type Capture = ReturnType<typeof useOffscreen>['capture'];
