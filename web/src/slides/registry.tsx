import type { ReactNode } from 'react';
import { ClaudeMark } from '../components/ClaudeMark';
import { hourLabel } from '../data';
import { timeSpentText } from '../lib/format';
import type { SlideDef } from '../story/Story';
import type { Stats } from '../types';
import { Clock } from './Clock';
import { Drive, hasDriveData } from './Drive';
import { Intro } from './Intro';
import { Languages, languageOfYear } from './Languages';
import { Model } from './Model';
import { Projects, topProjects } from './Projects';
import { Time } from './Time';
import { Tokens } from './Tokens';
import { Work } from './Work';

export interface SlideOptions {
  hideProjectNames: boolean;
  onToggleProjectNames: () => void;
  /** The last screen; omitted for exports, which end on the share card instead. */
  summary?: () => ReactNode;
  /** Call to action on the intro ("tap to begin", "swipe"). */
  introCta?: string;
}

/** Every screen of the story, in order. Screens without data are left out. */
export function buildSlides(stats: Stats, o: SlideOptions): SlideDef[] {
  const top = topProjects(stats)[0];
  const fav = stats.favourite;
  const peak = stats.activity.peakHour;
  const all: (SlideDef | false)[] = [
    {
      id: 'intro',
      bg: 'var(--soot)',
      fg: 'var(--ivory)',
      dark: true,
      duration: 7000,
      label: 'Your year with Claude, counted on this machine.',
      render: ({ paused }) => <Intro stats={stats} paused={paused} cta={o.introCta} />,
    },
    {
      id: 'time',
      bg: 'var(--clay)',
      fg: 'var(--soot)',
      duration: 11000,
      label: `You spent ${timeSpentText(stats.totals)} with Claude over ${stats.totals.activeDays} ${stats.totals.activeDays === 1 ? 'day' : 'days'}. Longest streak: ${stats.totals.longestStreak.days} ${stats.totals.longestStreak.days === 1 ? 'day' : 'days'}.`,
      render: ({ paused }) => <Time stats={stats} paused={paused} />,
    },
    peak != null && {
      id: 'clock',
      bg: 'var(--soot)',
      fg: 'var(--ivory)',
      dark: true,
      duration: 10000,
      label: `You peak at ${hourLabel(peak)}. ${stats.activity.nightOwlPct} percent of your activity is after 10 pm.`,
      render: () => <Clock stats={stats} />,
    },
    (!!top || !!stats.commits) && {
      id: 'projects',
      bg: 'var(--ivory)',
      fg: 'var(--soot)',
      duration: 12000,
      label: `${top ? `Your top project took ${Math.round(top.hours)} hours. ` : ''}${stats.commits ? `${stats.commits.total} commits this year.` : ''}`,
      render: () => <Projects stats={stats} hideNames={o.hideProjectNames} onToggleNames={o.onToggleProjectNames} />,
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
    !!o.summary && {
      id: 'summary',
      bg: 'var(--bisque)',
      fg: 'var(--soot)',
      label: `Summary card. You are ${stats.archetype.name}.`,
      render: () => o.summary?.(),
    },
  ];
  return all.filter((s): s is SlideDef => s !== false);
}

/** The small mark at the top of every screen. */
export function Brand() {
  return (
    <>
      <ClaudeMark size="calc(var(--u) * 4.6)" color="currentColor" />
      <span>Claude Wrapped</span>
    </>
  );
}
