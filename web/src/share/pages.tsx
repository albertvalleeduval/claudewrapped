import { Brand } from '../slides/registry';
import { ShareCard, type CardFormat } from '../slides/Summary';
import type { SlideDef } from '../story/Story';
import type { Stats } from '../types';

/**
 * A story screen redrawn at a fixed pixel size. Screens are laid out for a card
 * 177.78 units tall, so a unit is the height over 177.78: at 9:16 this is the
 * story itself, at 4:5 the same screen gets a wider canvas and breathes sideways.
 */
export function ExportSlide({ slide, w, h }: { slide: SlideDef; w: number; h: number }) {
  const u = h / 177.78;
  return (
    <div
      className="export-frame"
      style={{
        position: 'relative',
        width: w,
        height: h,
        overflow: 'hidden',
        background: slide.bg,
        color: slide.fg,
        fontFamily: 'var(--sans)',
        ['--u' as string]: `${u}px`,
        ['--fw' as string]: `${w}px`,
        ['--fh' as string]: `${h}px`,
      }}
    >
      <div className={`slide grain${slide.dark ? ' on-dark' : ''}`} style={{ background: slide.bg, color: slide.fg }}>
        {slide.render({ paused: true })}
      </div>
      <div className="chrome" style={{ top: 'calc(var(--u) * 4.5)' }}>
        <div className="brand">
          <Brand />
        </div>
        <span className="mono" style={{ fontSize: 'calc(var(--u) * 2.6)', opacity: 0.6 }}>
          unofficial · made locally
        </span>
      </div>
    </div>
  );
}

const CARD_W = 1080;

/** The share card at 1080 px wide (1080, 1350 or 1920 px tall). */
export function CardPage({ stats, hideNames, format }: { stats: Stats; hideNames: boolean; format: CardFormat }) {
  return (
    <div style={{ ['--cu' as string]: `${CARD_W / 100}px`, width: CARD_W }}>
      <ShareCard stats={stats} hideNames={hideNames} format={format} exporting />
    </div>
  );
}
