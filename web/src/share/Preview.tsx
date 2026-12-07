import { useEffect, useState } from 'react';
import { dataSourceFromUrl, devParam, loadStats } from '../data';
import { StillContext } from '../lib/still';
import type { Stats } from '../types';
import { pageList, type PageKind } from './exports';

/**
 * Dev server only: `?preview=feed&page=3` shows one export page at its real
 * size, still, so the screenshot script can check it for overflow.
 * `&names=shown` shows project names (hidden by default, as in the exports).
 */
export function ExportPreview() {
  const [stats, setStats] = useState<Stats | null>(null);
  useEffect(() => {
    loadStats(dataSourceFromUrl()).then(setStats);
  }, []);
  if (!stats) return null;
  const pages = pageList(stats, devParam('names') !== 'shown', devParam('preview') as PageKind);
  const index = Math.min(pages.length - 1, Math.max(0, Number(devParam('page') ?? 1) - 1));
  const page = pages[index];
  return (
    <StillContext.Provider value={true}>
      <div data-check-root="" data-pages={pages.length} style={{ width: page.w, height: page.h, position: 'relative', overflow: 'hidden' }}>
        {page.node}
      </div>
    </StillContext.Provider>
  );
}
