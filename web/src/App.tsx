import { useEffect, useMemo, useState } from 'react';
import { Ember } from './components/Ember';
import { dataSourceFromUrl, loadStats } from './data';
import { Clock } from './slides/Clock';
import { Hours } from './slides/Hours';
import { Intro } from './slides/Intro';
import { Projects, topProjects } from './slides/Projects';
import { Summary } from './slides/Summary';
import { Story, type SlideDef } from './story/Story';
import type { Stats } from './types';
import { hourLabel } from './data';

export function App() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hideNames, setHideNames] = useState(false);

  useEffect(() => {
    loadStats(dataSourceFromUrl()).then(setStats, (e: unknown) => setError(String(e instanceof Error ? e.message : e)));
  }, []);

  const slides = useMemo<SlideDef[]>(() => {
    if (!stats) return [];
    const toggle = () => setHideNames((h) => !h);
    const top = topProjects(stats)[0];
    return [
      {
        id: 'intro',
        bg: 'var(--soot)',
        fg: 'var(--ivory)',
        dark: true,
        duration: 7000,
        label: 'Your year with Claude, counted on this machine.',
        render: ({ paused }) => <Intro stats={stats} paused={paused} />,
      },
      {
        id: 'hours',
        bg: 'var(--clay)',
        fg: 'var(--soot)',
        duration: 9000,
        label: `You spent ${Math.round(stats.totals.hours)} hours with Claude across ${stats.totals.sessions} sessions.`,
        render: () => <Hours stats={stats} />,
      },
      {
        id: 'projects',
        bg: 'var(--ivory)',
        fg: 'var(--soot)',
        duration: 10000,
        label: top ? `Your top project took ${Math.round(top.hours)} hours.` : 'Your top projects.',
        render: () => <Projects stats={stats} hideNames={hideNames} onToggleNames={toggle} />,
      },
      {
        id: 'clock',
        bg: 'var(--soot)',
        fg: 'var(--ivory)',
        dark: true,
        duration: 10000,
        label: `You peak at ${hourLabel(stats.activity.peakHour)}. ${stats.activity.nightOwlPct} percent of your activity is after 10 pm.`,
        render: () => <Clock stats={stats} />,
      },
      {
        id: 'summary',
        bg: 'var(--glaze)',
        fg: 'var(--soot)',
        label: `Summary card. You are ${stats.archetype.name}.`,
        render: () => <Summary stats={stats} hideNames={hideNames} onToggleNames={toggle} />,
      },
    ];
  }, [stats, hideNames]);

  if (error) return <Message title="Could not load your stats." body={error} />;
  if (!stats) return <Message title="Counting your year…" />;

  return (
    <Story
      slides={slides}
      brand={
        <>
          <Ember rays={[1, 0.6, 0.9, 0.5, 0.8, 0.7, 1, 0.55]} size="calc(var(--u) * 5)" color="currentColor" spin={false} grow={false} weight={10} />
          <span>Claude Wrapped</span>
        </>
      }
    />
  );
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
