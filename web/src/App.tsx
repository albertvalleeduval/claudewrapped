import { useEffect, useMemo, useState } from 'react';
import { dataSourceFromUrl, devParam, loadStats } from './data';
import { Brand, buildSlides } from './slides/registry';
import { Summary } from './slides/Summary';
import { Story, type SlideDef } from './story/Story';
import type { Stats } from './types';

export function App() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Names show in the story (it is your screen) but are hidden in everything you share by default.
  const [hideStoryNames, setHideStoryNames] = useState(false);
  // Dev server only: `&names=shown` starts with names shown, for screenshots.
  const [hideCardNames, setHideCardNames] = useState(() => devParam('names') !== 'shown');

  useEffect(() => {
    loadStats(dataSourceFromUrl()).then(setStats, (e: unknown) => setError(String(e instanceof Error ? e.message : e)));
  }, []);

  const slides = useMemo<SlideDef[]>(() => {
    if (!stats) return [];
    return buildSlides(stats, {
      hideProjectNames: hideStoryNames,
      onToggleProjectNames: () => setHideStoryNames((h) => !h),
      summary: () => <Summary stats={stats} hideNames={hideCardNames} onToggleNames={() => setHideCardNames((h) => !h)} />,
    });
  }, [stats, hideStoryNames, hideCardNames]);

  if (error) return <Message title="Could not load your stats." body={error} />;
  if (!stats) return <Message title="Counting your year…" />;

  return <Story slides={slides} brand={<Brand />} />;
}

function Message({ title, body }: { title: string; body?: string }) {
  return (
    <div className="stage">
      <div className="frame grain on-dark" style={{ color: 'var(--ivory)', display: 'grid', placeItems: 'center', padding: 'calc(var(--u) * 10)' }}>
        <div>
          <p className="headline">{title}</p>
          {body && <p className="body mono" style={{ marginTop: 'calc(var(--u) * 4)', opacity: 0.7 }}>{body}</p>}
        </div>
      </div>
    </div>
  );
}
