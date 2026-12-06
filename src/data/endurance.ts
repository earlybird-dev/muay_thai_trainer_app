/** Endurance: long steady work at a pace you can hold, as preset sessions. */

export type Pace = 'easy' | 'moderate' | 'hard';

export const PACES: Record<Pace, { name: string; hint: string }> = {
  easy: { name: 'Easy', hint: 'You can talk in full sentences' },
  moderate: { name: 'Moderate', hint: 'Short sentences only' },
  hard: { name: 'Hard', hint: 'A few words at a time — push' },
};

export type ActivityId = 'shadowboxing' | 'skipping' | 'running' | 'airbike';

export interface Activity {
  id: ActivityId;
  name: string;
  /** Combos are called out while you work (shadowboxing). */
  calls: boolean;
  cues: string[];
}

export const ACTIVITIES: Record<ActivityId, Activity> = {
  shadowboxing: {
    id: 'shadowboxing',
    name: 'Shadowboxing',
    calls: true,
    cues: ['Throw the combos called, then keep moving', 'Breathe out on every strike', 'Guard back up between combos'],
  },
  skipping: {
    id: 'skipping',
    name: 'Skipping',
    calls: false,
    cues: ['Small jumps on the balls of the feet', 'Turn the rope with the wrists', 'No rope? Bounce and turn imaginary handles'],
  },
  running: {
    id: 'running',
    name: 'Roadwork',
    calls: false,
    cues: ['Run outside, or jog on the spot', 'Relaxed shoulders, steady breathing', 'Easy enough to keep going the whole time'],
  },
  airbike: {
    id: 'airbike',
    name: 'Air bike',
    calls: false,
    cues: ['Push and pull the handles, drive with the legs', 'Seat high enough for a slight bend in the knee', 'Sprints: everything you have until the bell'],
  },
};

export type EnduranceBlock =
  | {
      kind: 'work';
      activity: ActivityId;
      sec: number;
      /** Pace from the start of the block, changing at the given seconds into it. */
      pace: { at: number; pace: Pace }[];
    }
  | { kind: 'rest'; sec: number };

export interface EnduranceSession {
  id: string;
  name: string;
  blurb: string;
  blocks: EnduranceBlock[];
}

const work = (activity: ActivityId, sec: number, ...pace: [number, Pace][]): EnduranceBlock => ({
  kind: 'work',
  activity,
  sec,
  pace: pace.map(([at, p]) => ({ at, pace: p })),
});
const rest = (sec: number): EnduranceBlock => ({ kind: 'rest', sec });

export const ENDURANCE_SESSIONS: EnduranceSession[] = [
  {
    id: 'steady-shadow',
    name: 'Steady shadowboxing',
    blurb: '15 minutes non-stop with relaxed combo calls. Settle into a pace you could hold all day.',
    blocks: [work('shadowboxing', 15 * 60, [0, 'easy'], [3 * 60, 'moderate'], [13 * 60, 'hard'])],
  },
  {
    id: 'skipping',
    name: 'Skipping',
    blurb: '10 minutes of rope: build from easy to a hard last two minutes.',
    blocks: [work('skipping', 10 * 60, [0, 'easy'], [2 * 60, 'moderate'], [8 * 60, 'hard'])],
  },
  {
    id: 'fight-sim',
    name: 'Fight rounds (5 × 3 min)',
    blurb: 'A full Muay Thai fight: five 3-minute rounds with a minute of rest.',
    blocks: [1, 2, 3, 4, 5].flatMap((r) => [
      work('shadowboxing', 3 * 60, [0, r === 5 ? 'hard' : 'moderate'], ...(r < 5 ? ([[150, 'hard']] as [number, Pace][]) : [])),
      ...(r < 5 ? [rest(60)] : []),
    ]),
  },
  {
    id: 'long-rounds',
    name: 'Long rounds (3 × 5 min)',
    blurb: 'Skipping, then two long shadowboxing rounds. Longer than a fight round, at a steady pace.',
    blocks: [
      work('skipping', 5 * 60, [0, 'easy'], [60, 'moderate']),
      rest(60),
      work('shadowboxing', 5 * 60, [0, 'moderate']),
      rest(60),
      work('shadowboxing', 5 * 60, [0, 'moderate'], [4 * 60, 'hard']),
    ],
  },
  {
    id: 'roadwork',
    name: 'Roadwork (20 min)',
    blurb: 'An easy run with check-ins every 5 minutes. Outside, or on the spot.',
    blocks: [work('running', 20 * 60, [0, 'easy'], [5 * 60, 'moderate'], [18 * 60, 'easy'])],
  },
  {
    id: 'steady-finisher',
    name: 'Steady + finisher',
    blurb: '10 minutes steady, a minute off, then 8 rounds of 20 seconds all-out, 10 seconds rest.',
    blocks: [
      work('shadowboxing', 10 * 60, [0, 'easy'], [2 * 60, 'moderate']),
      rest(60),
      ...Array.from({ length: 8 }, (_, i) => [work('shadowboxing', 20, [0, 'hard']), ...(i < 7 ? [rest(10)] : [])]).flat(),
    ],
  },
  {
    id: 'airbike-intervals',
    name: 'Air bike intervals',
    blurb: '5 minutes to warm up, 10 sprints of 30 seconds with 30 seconds off, then 4 minutes steady.',
    blocks: [
      work('airbike', 5 * 60, [0, 'easy'], [2 * 60, 'moderate']),
      rest(60),
      ...Array.from({ length: 10 }, (_, i) => [work('airbike', 30, [0, 'hard']), ...(i < 9 ? [rest(30)] : [])]).flat(),
      rest(60),
      work('airbike', 4 * 60, [0, 'moderate'], [3 * 60, 'easy']),
    ],
  },
];

export const ENDURANCE_BY_ID: Record<string, EnduranceSession> = Object.fromEntries(ENDURANCE_SESSIONS.map((s) => [s.id, s]));
