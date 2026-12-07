import type { ReactNode } from 'react';

/**
 * Flexible spacer for tall phone screens: takes the free height of a slide and
 * centres an illustration in it, scaled down (or hidden) when there is little room.
 */
export function Filler({ children, min = 'calc(var(--u) * 4)', align = 'center' }: { children?: ReactNode; min?: string; align?: 'center' | 'flex-end' | 'flex-start' }) {
  return (
    <div style={{ flex: 1, minHeight: min, containerType: 'size', display: 'flex', alignItems: 'center', justifyContent: align, overflow: 'visible', position: 'relative' }}>
      <div className="filler-art" style={{ width: 'min(100cqw, 100cqh)', height: 'min(100cqw, 100cqh)', display: 'grid', placeItems: 'center' }}>{children}</div>
    </div>
  );
}
