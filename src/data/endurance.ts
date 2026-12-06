/** Endurance: long steady work at a pace you can hold, as preset sessions. */

export type Pace = 'easy' | 'moderate' | 'hard';

/** hint: the talk test, said in full (session screen); talk: the same, short (the pace guide). */
export const PACES: Record<Pace, { name: string; hint: string; talk: string; level: number }> = {
  easy: { name: 'Easy', hint: 'You can talk in full sentences', talk: 'Full sentences', level: 1 },
  moderate: { name: 'Moderate', hint: 'Short sentences only', talk: 'Short sentences', level: 2 },
  hard: { name: 'Hard', hint: 'A few words at a time — push', talk: 'A few words', level: 3 },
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

/** Work/rest pairs repeated: `rounds` of `work` seconds, with `rest` seconds between them (none after the last). */
export interface EnduranceRounds {
  kind: 'rounds';
  activity: ActivityId;
  rounds: number;
  work: number;
  rest: number;
  /** Pace through each round, as for a work block. */
  pace: { at: number; pace: Pace }[];
}

/** What a session is written as: single blocks, and repeated rounds kept together (so they're edited as one). */
export type EndurancePart = EnduranceBlock | EnduranceRounds;

export interface EnduranceSession {
  id: string;
  name: string;
  blurb: string;
  /** Names it had before, so older history still counts towards plans. */
  formerNames?: string[];
  /** The session as written (preset sessions). */
  parts?: EndurancePart[];
  /** The session spelled out, one block after another: what runs. */
  blocks: EnduranceBlock[];
}

/** Spell out repeated rounds into their work and rest blocks. */
export const expandParts = (parts: EndurancePart[]): EnduranceBlock[] =>
  parts.flatMap((p): EnduranceBlock[] =>
    p.kind === 'rounds'
      ? Array.from({ length: p.rounds }, (_, i): EnduranceBlock[] => [
          { kind: 'work', activity: p.activity, sec: p.work, pace: p.pace },
          ...(i < p.rounds - 1 && p.rest > 0 ? [{ kind: 'rest' as const, sec: p.rest }] : []),
        ]).flat()
      : [p],
  );

const work = (activity: ActivityId, sec: number, ...pace: [number, Pace][]): EnduranceBlock => ({
  kind: 'work',
  activity,
  sec,
  pace: pace.map(([at, p]) => ({ at, pace: p })),
});
const rest = (sec: number): EnduranceBlock => ({ kind: 'rest', sec });
const rounds = (activity: ActivityId, n: number, workSec: number, restSec: number, ...pace: [number, Pace][]): EnduranceRounds => ({
  kind: 'rounds',
  activity,
  rounds: n,
  work: workSec,
  rest: restSec,
  pace: pace.map(([at, p]) => ({ at, pace: p })),
});

const PRESETS: Omit<EnduranceSession, 'blocks'>[] = [
  {
    id: 'airbike-intervals',
    name: 'Air bike intervals',
    blurb: '5 minutes to warm up, 10 sprints of 30 seconds with 30 seconds off, then 4 minutes steady.',
    parts: [
      work('airbike', 5 * 60, [0, 'easy'], [2 * 60, 'moderate']),
      rest(60),
      rounds('airbike', 10, 30, 30, [0, 'hard']),
      rest(60),
      work('airbike', 4 * 60, [0, 'moderate'], [3 * 60, 'easy']),
    ],
  },
  {
    id: 'skipping',
    name: 'Skipping',
    blurb: '10 minutes of rope: build from easy to a hard last two minutes.',
    parts: [work('skipping', 10 * 60, [0, 'easy'], [2 * 60, 'moderate'], [8 * 60, 'hard'])],
  },
  {
    id: 'roadwork',
    name: 'Roadwork',
    formerNames: ['Roadwork (20 min)'],
    blurb: 'An easy run with check-ins every 5 minutes. Outside, or on the spot.',
    parts: [work('running', 20 * 60, [0, 'easy'], [5 * 60, 'moderate'], [18 * 60, 'easy'])],
  },
  {
    id: 'steady-shadow',
    name: 'Steady shadowboxing',
    blurb: '15 minutes non-stop with relaxed combo calls. Settle into a pace you could hold all day.',
    parts: [work('shadowboxing', 15 * 60, [0, 'easy'], [3 * 60, 'moderate'], [13 * 60, 'hard'])],
  },
  {
    id: 'fight-sim',
    name: 'Fight rounds',
    formerNames: ['Fight rounds (5 × 3 min)'],
    blurb: 'A full Muay Thai fight: five 3-minute rounds with a minute of rest.',
    parts: [rounds('shadowboxing', 5, 3 * 60, 60, [0, 'moderate'], [150, 'hard'])],
  },
  {
    id: 'long-rounds',
    name: 'Long rounds',
    formerNames: ['Long rounds (3 × 5 min)'],
    blurb: 'Skipping, then two long shadowboxing rounds. Longer than a fight round, at a steady pace.',
    parts: [
      work('skipping', 5 * 60, [0, 'easy'], [60, 'moderate']),
      rest(60),
      work('shadowboxing', 5 * 60, [0, 'moderate']),
      rest(60),
      work('shadowboxing', 5 * 60, [0, 'moderate'], [4 * 60, 'hard']),
    ],
  },
  {
    id: 'steady-finisher',
    name: 'Steady + finisher',
    blurb: '10 minutes steady, a minute off, then 8 rounds of 20 seconds all-out, 10 seconds rest.',
    parts: [work('shadowboxing', 10 * 60, [0, 'easy'], [2 * 60, 'moderate']), rest(60), rounds('shadowboxing', 8, 20, 10, [0, 'hard'])],
  },
];

export const ENDURANCE_SESSIONS: EnduranceSession[] = PRESETS.map((s) => ({ ...s, blocks: expandParts(s.parts ?? []) }));

export const ENDURANCE_BY_ID: Record<string, EnduranceSession> = Object.fromEntries(ENDURANCE_SESSIONS.map((s) => [s.id, s]));
