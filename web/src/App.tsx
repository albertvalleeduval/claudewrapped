import { useEffect, useMemo, useState } from 'react';
import { Ember } from './components/Ember';
import { dataSourceFromUrl, loadStats } from './data';
import { Clock } from './slides/Clock';
import { Drive, hasDriveData } from './slides/Drive';
import { Languages, languageOfYear } from './slides/Languages';
import { Model } from './slides/Model';
import { Intro } from './slides/Intro';
import { Projects, topProjects } from './slides/Projects';
import { Summary } from './slides/Summary';
import { Time } from './slides/Time';
import { Tokens } from './slides/Tokens';
import { Work } from './slides/Work';
import { Story, type SlideDef } from './story/Story';
import type { Stats } from './types';
import { hourLabel } from './data';

export function App() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Names show in the story (it is your screen) but are hidden on the share card by default.
  const [hideStoryNames, setHideStoryNames] = useState(false);
  const [hideCardNames, setHideCardNames] = useState(true);

  useEffect(() => {
    loadStats(dataSourceFromUrl()).then(setStats, (e: unknown) => setError(String(e instanceof Error ? e.message : e)));
  }, []);

  const slides = useMemo<SlideDef[]>(() => {
    if (!stats) return [];
    const top = topProjects(stats)[0];
    const fav = stats.favourite;
    const all: (SlideDef | false)[] = [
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
        id: 'time',
        bg: 'var(--clay)',
        fg: 'var(--soot)',
        duration: 11000,
        label: `You spent ${Math.round(stats.totals.hours)} hours with Claude over ${stats.totals.activeDays} days. Longest streak: ${stats.totals.longestStreak.days} days.`,
        render: ({ paused }) => <Time stats={stats} paused={paused} />,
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
        id: 'projects',
        bg: 'var(--ivory)',
        fg: 'var(--soot)',
        duration: 12000,
        label: `${top ? `Your top project took ${Math.round(top.hours)} hours. ` : ''}${stats.commits ? `${stats.commits.total} commits this year.` : ''}`,
        render: () => <Projects stats={stats} hideNames={hideStoryNames} onToggleNames={() => setHideStoryNames((h) => !h)} />,
      },
      stats.languages.length > 0 && {
        id: 'languages',
        bg: 'var(--glaze)',
        fg: 'var(--soot)',
        duration: 10000,
        label: `The language Claude wrote most for you: ${languageOfYear(stats.languages)?.name}.`,
        render: () => <Languages stats={stats} />,
      },
      {
        id: 'model',
        bg: 'var(--kiln)',
        fg: 'var(--ivory)',
        dark: true,
        duration: 11000,
        label: fav.model ? `Your model of the year: ${fav.model.label}, ${fav.model.share} percent of Claude's output.` : 'Your models.',
        render: ({ paused }) => <Model stats={stats} paused={paused} />,
      },
      hasDriveData(stats) && {
        id: 'drive',
        bg: 'var(--moss)',
        fg: 'var(--ivory)',
        dark: true,
        duration: 10000,
        label: [
          fav.effort[0] ? `Thinking effort: mostly ${fav.effort[0].level}.` : '',
          fav.permissionModes[0] ? `Permissions: ${fav.permissionModes[0].label} in ${fav.permissionModes[0].share} percent of sessions.` : '',
        ].join(' '),
        render: () => <Drive stats={stats} />,
      },
      {
        id: 'tokens',
        bg: 'var(--ochre)',
        fg: 'var(--soot)',
        duration: 11000,
        label: `${stats.tokens.total} tokens. At API prices, ${stats.cost.lowerBound ? 'at least' : 'about'} ${Math.round(stats.cost.totalUSD)} dollars.`,
        render: () => <Tokens stats={stats} />,
      },
      {
        id: 'work',
        bg: 'var(--glaze)',
        fg: 'var(--soot)',
        duration: 11000,
        label: `${stats.totals.toolCalls} tool calls and ${stats.totals.subagents} subagents.`,
        render: ({ paused }) => <Work stats={stats} paused={paused} />,
      },
      {
        id: 'summary',
        bg: 'var(--bisque)',
        fg: 'var(--soot)',
        label: `Summary card. You are ${stats.archetype.name}.`,
        render: () => <Summary stats={stats} hideNames={hideCardNames} onToggleNames={() => setHideCardNames((h) => !h)} />,
      },
    ];
    return all.filter((s): s is SlideDef => s !== false);
  }, [stats, hideStoryNames, hideCardNames]);

  if (error) return <Message title="Could not load your stats." body={error} />;
  if (!stats) return <Message title="Counting your year…" />;

  return (
    <Story
      slides={slides}
      brand={
        <>
          <Ember rays={[1, 0.6, 0.9, 0.5, 0.8, 0.7, 1, 0.55]} size="calc(var(--u) * 5)" color="currentColor" spin={false} grow={false} weight={12} />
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
