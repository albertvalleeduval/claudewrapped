// Tokens printed as paperbacks, compared with something of the same height.
// Plain TypeScript with no imports, so Node can run its tests directly.

/** Which drawing stands next to the stack. */
export type LandmarkKind = 'books' | 'mug' | 'table' | 'person' | 'giraffe' | 'house' | 'lighthouse' | 'tower' | 'mountain' | 'plane' | 'space' | 'station';

interface Landmark {
  name: string;
  m: number;
  kind: LandmarkKind;
  /** Phrases for: many times its height, above it, about level with it, nearly level with it. */
  times?: (n: string) => string;
  above?: string;
  level?: string;
  near?: string;
}

const tall = (name: string, m: number, kind: LandmarkKind): Landmark => ({ name, m, kind });

/** Smallest first. Heights in metres. */
export const LANDMARKS: Landmark[] = [
  tall('a coffee mug', 0.1, 'mug'),
  tall('a dining table', 0.75, 'table'),
  tall('a person', 1.7, 'person'),
  tall('a giraffe', 5.5, 'giraffe'),
  tall('a two-storey house', 9, 'house'),
  tall('a lighthouse', 30, 'lighthouse'),
  tall('the Statue of Liberty', 93, 'tower'),
  tall('the Eiffel Tower', 330, 'tower'),
  tall('the Burj Khalifa', 828, 'tower'),
  tall('Mont Blanc', 4806, 'mountain'),
  tall('Everest', 8849, 'mountain'),
  {
    name: 'cruising altitude',
    m: 11000,
    kind: 'plane',
    times: (n) => `${n} as high as airliners cruise`,
    above: 'higher than airliners cruise',
    level: 'as high as airliners cruise',
    near: 'nearly as high as airliners cruise',
  },
  {
    name: 'the edge of space',
    m: 100000,
    kind: 'space',
    times: (n) => `${n} the distance to the edge of space`,
    above: 'past the edge of space',
    level: 'up to the edge of space',
    near: 'nearly up to the edge of space',
  },
  {
    name: 'the International Space Station',
    m: 408000,
    kind: 'station',
    times: (n) => `${n} as high as the International Space Station`,
    above: 'above the orbit of the International Space Station',
    level: 'up to the International Space Station',
    near: 'nearly up to the International Space Station',
  },
];

/** A paperback: 300 words a page, 250 pages, 0.1 mm a sheet of paper. */
export const PAPERBACK_M = 0.025;
/** Below this share of a landmark's height we compare with the one below it. */
const NEAR = 0.8;

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const count = (n: number) => (n <= 10 ? NUMBER_WORDS[n] : n.toLocaleString('en-US'));
const timesWord = (n: number) => (n === 2 ? 'twice' : `${count(n)} times`);

/** "2.5 cm", "48 m", "7.9 km", "250 km". */
export function formatHeight(m: number) {
  if (m < 1) return `${Math.max(0.1, Math.round(m * 1000) / 10)} cm`;
  if (m < 10) return `${(Math.round(m * 10) / 10).toString()} m`;
  if (m < 1000) return `${Math.round(m)} m`;
  const km = m / 1000;
  return `${km < 100 ? (Math.round(km * 10) / 10).toString() : Math.round(km).toLocaleString('en-US')} km`;
}

/** Tokens printed as paperback pages (0.75 words a token, 300 words a page, 0.1 mm a sheet). */
export function paperHeight(tokens: number) {
  const meters = ((Math.max(0, tokens) * 0.75) / 300) * 0.0001;
  const height = formatHeight(meters);
  // Too short for any landmark: count the paperbacks themselves.
  if (meters < LANDMARKS[0].m * NEAR) {
    const books = Math.max(1, Math.round(meters / PAPERBACK_M));
    return { meters, height, books, kind: 'books' as LandmarkKind, landmark: null, ratio: meters / LANDMARKS[0].m, phrase: books === 1 ? 'about one paperback novel' : `about ${count(books)} paperback novels` };
  }
  let landmark = LANDMARKS[0];
  for (const l of LANDMARKS) if (meters >= l.m * NEAR) landmark = l;
  const ratio = meters / landmark.m;
  let phrase: string;
  if (ratio >= 1.8) {
    const n = timesWord(Math.round(ratio));
    phrase = landmark.times ? landmark.times(n) : `${n} as tall as ${landmark.name}`;
  } else if (ratio >= 1.05) phrase = landmark.above ?? `taller than ${landmark.name}`;
  else if (ratio >= 0.9) phrase = landmark.level ?? `about as tall as ${landmark.name}`;
  else phrase = landmark.near ?? `nearly as tall as ${landmark.name}`;
  return { meters, height, books: Math.round(meters / PAPERBACK_M), kind: landmark.kind, landmark, ratio, phrase };
}
