import type { PartialPose } from '../lib/pose';

export type Category =
  | 'stance'
  | 'footwork'
  | 'punches'
  | 'kicks'
  | 'knees'
  | 'elbows'
  | 'defense'
  | 'clinch';

export type Level = 'beginner' | 'intermediate' | 'advanced';

export const LEVELS: { id: Level; name: string }[] = [
  { id: 'beginner', name: 'Beginner' },
  { id: 'intermediate', name: 'Intermediate' },
  { id: 'advanced', name: 'Advanced' },
];

/** Coerce unknown input (saved data, server rows) to a valid level. */
export const toLevel = (v: unknown): Level => (v === 'intermediate' || v === 'advanced' ? v : 'beginner');

export interface Phase {
  label: string;
  pose: PartialPose;
  /** Transition time into this pose, in ms at 1x speed. */
  ms: number;
  /** The striking point whose path is drawn as a swoosh behind it: lead/rear hand, elbow, knee or foot. */
  trail?: TrailPoint;
  /** How many phases back the swoosh starts (default 1: from the previous pose). */
  trailFrom?: number;
  /** Draw a horizontal arc instead of the straight path: hooks and horizontal elbows swing across. */
  arc?: boolean;
}

export type TrailPoint = 'lh' | 'rh' | 'le' | 're' | 'lk' | 'rk' | 'lf' | 'rf';

export interface Technique {
  id: string;
  name: string;
  /** Number code used in callouts (1 = jab, 2 = cross, ...). */
  code?: string;
  /** Short spoken/displayed callout name. */
  call: string;
  category: Category;
  level: Level;
  summary: string;
  cues: string[];
  mistakes: string[];
  phases: Phase[];
  /** Whether this can be used inside a combo. */
  strike: boolean;
  videoQuery: string;
  /** A good YouTube tutorial embedded by default (users can replace it with their own). */
  videoId?: string;
}

export const CATEGORIES: { id: Category; name: string; blurb: string }[] = [
  { id: 'stance', name: 'Stance & Guard', blurb: 'The base everything is built on.' },
  { id: 'footwork', name: 'Footwork', blurb: 'Move without losing your base.' },
  { id: 'punches', name: 'Punches', blurb: 'The numbered strikes 1–6.' },
  { id: 'kicks', name: 'Kicks', blurb: 'Teeps and roundhouse kicks.' },
  { id: 'knees', name: 'Knees', blurb: 'Close-range power.' },
  { id: 'elbows', name: 'Elbows', blurb: 'Short, sharp, cutting strikes.' },
  { id: 'defense', name: 'Defense', blurb: 'Checks, parries, blocks and evasions.' },
  { id: 'clinch', name: 'Clinch', blurb: 'Control the head, land the knees.' },
];

const RETURN: Phase = { label: 'Return to guard', pose: {}, ms: 380 };

export const TECHNIQUES: Technique[] = [
  // ---------- Stance & guard ----------
  {
    id: 'stance',
    name: 'Stance & Guard',
    call: 'Guard',
    category: 'stance',
    level: 'beginner',
    strike: false,
    summary:
      'Orthodox stance: left foot forward, feet about shoulder-width, weight mostly on the rear leg so the lead leg is light enough to teep or check.',
    cues: [
      'Feet shoulder-width, lead foot slightly turned in',
      'Weight ~60–70% on the rear leg, lead heel light',
      'Hands high at brow level, elbows tucked',
      'Chin down, eyes looking through your gloves',
      'Stay tall — Muay Thai stance is more upright than boxing',
      'Rock gently front to back, shifting the weight between the feet, to stay loose and ready',
    ],
    mistakes: ['Hands dropping to chest height', 'Standing square with feet in line', 'Locking the knees'],
    phases: [
      { label: 'Guard', pose: {}, ms: 300 },
      { label: 'Rock forward onto the lead foot', pose: { x: 6, torso: 9, leadHip: 24, leadKnee: -32, rearHip: -28, rearKnee: 0, heel: 0.5 }, ms: 550 },
      { label: 'Rock back onto the rear foot', pose: { x: -8, torso: 2, leadHip: 30, leadKnee: -25, rearHip: -12, rearKnee: -17, heel: -0.58, leadHeel: 0.5 }, ms: 650 },
      { label: 'Guard', pose: {}, ms: 450 },
    ],
    videoQuery: 'muay thai stance and guard for beginners',
    videoId: '0VGI-IQ8Z54',
  },

  // ---------- Footwork ----------
  {
    id: 'step',
    name: 'Step & Slide',
    call: 'Step',
    category: 'footwork',
    level: 'beginner',
    strike: false,
    summary: 'Move forward and back without crossing your feet: the foot closest to where you are going moves first.',
    cues: [
      'Moving forward: lead foot steps, rear foot follows the same distance',
      'Moving back: rear foot steps, lead foot follows',
      'Short steps — never cross or bring the feet together',
      'Keep the guard up while you move',
    ],
    mistakes: ['Crossing the feet', 'Bouncing too high', 'Leaning the head forward ahead of the feet'],
    phases: [
      { label: 'Lead foot steps forward', pose: { x: 10, leadHip: 30, rearHip: -30 }, ms: 350 },
      { label: 'Rear foot follows', pose: { x: 16 }, ms: 300 },
      { label: 'Rear foot steps back', pose: { x: 6, leadHip: 30, rearHip: -32 }, ms: 350 },
      { label: 'Lead foot follows', pose: { x: 0 }, ms: 300 },
    ],
    videoQuery: 'muay thai footwork basics step and slide',
    videoId: '7E6B3seSJMU',
  },
  {
    id: 'switch',
    name: 'Switch Stance',
    call: 'Switch',
    category: 'footwork',
    level: 'intermediate',
    strike: false,
    summary: 'A quick hop that swaps your feet, used to load the lead leg for a switch kick or knee.',
    cues: ['Small, quick hop — just enough to swap the feet', 'Hands stay up the whole time', 'Land balanced, ready to fire'],
    mistakes: ['Jumping too high', 'Dropping hands during the switch'],
    phases: [
      { label: 'Hop & swap', pose: { leadHip: -20, rearHip: 18, leadKnee: -10, rearKnee: -12 }, ms: 260 },
      { label: 'Hold', pose: { leadHip: -20, rearHip: 18, leadKnee: -10, rearKnee: -12 }, ms: 400 },
      { label: 'Swap back', pose: {}, ms: 260 },
    ],
    videoQuery: 'muay thai switch stance footwork',
    videoId: '52CXzNGDDV0',
  },

  // ---------- Punches ----------
  {
    id: 'jab',
    name: 'Jab',
    code: '1',
    call: 'Jab',
    category: 'punches',
    level: 'beginner',
    strike: true,
    summary: 'A straight punch with the lead hand. Your range finder and set-up for everything else.',
    cues: [
      'Punch straight from the guard, turn the fist over at the end',
      'Rear hand stays glued to the cheek',
      'Lead shoulder rises to protect the chin',
      'Snap it back along the same line',
    ],
    mistakes: ['Pulling the hand back before punching ("telegraphing")', 'Dropping the rear hand', 'Reaching with the head'],
    phases: [
      { label: 'Extend', pose: { leadShoulder: 94, leadElbow: 0, torso: 14, x: 6, leadHip: 26 }, ms: 160, trail: 'lh' },
      RETURN,
    ],
    videoQuery: 'muay thai jab technique tutorial',
    videoId: '6cQ7Z4tovME',
  },
  {
    id: 'cross',
    name: 'Cross',
    code: '2',
    call: 'Cross',
    category: 'punches',
    level: 'beginner',
    strike: true,
    summary: 'A straight power punch with the rear hand, driven by the rear foot and hip rotation.',
    cues: [
      'Pivot on the ball of the rear foot, heel turns out',
      'Rotate the hip and shoulder through the target',
      'Lead hand comes back to protect the face',
      'Return to guard immediately',
    ],
    mistakes: ['Arm-only punch without hip rotation', 'Leaning too far over the lead knee', 'Dropping the lead hand'],
    phases: [
      { label: 'Pivot & extend', pose: { rearShoulder: 97, rearElbow: 0, torso: 22, x: 10, rearHip: -26, rearKnee: -4, heel: 1, leadShoulder: 30, leadElbow: 140 }, ms: 190, trail: 'rh' },
      RETURN,
    ],
    videoQuery: 'muay thai cross punch technique',
    videoId: 'Lncq7xE3rcY',
  },
  {
    id: 'lead-hook',
    name: 'Lead Hook',
    code: '3',
    call: 'Hook',
    category: 'punches',
    level: 'beginner',
    strike: true,
    summary: 'A short horizontal punch with the lead hand, powered by turning the lead hip and foot.',
    cues: [
      'Elbow up to shoulder height, arm bent ~90°',
      'Turn the lead foot and hip in together',
      'Keep it tight — the fist travels a short arc',
      'Rear hand stays home on the cheek',
    ],
    mistakes: ['Looping it wide', 'Dropping the elbow', 'Not turning the lead foot'],
    phases: [
      { label: 'Load the lead hip', pose: { torso: 2, leadShoulder: 62, leadElbow: 100, leadKnee: -22, twist: 0.2 }, ms: 150 },
      { label: 'Turn through', pose: { torso: 10, leadShoulder: 86, leadElbow: 6, leadFore: 0.3, x: 4, leadHeel: 0.6, twist: -0.8 }, ms: 160, trail: 'lh', arc: true },
      RETURN,
    ],
    videoQuery: 'muay thai lead hook technique',
    videoId: 'ahSbkncXEvQ',
  },
  {
    id: 'rear-hook',
    name: 'Rear Hook',
    code: '4',
    call: 'Rear hook',
    category: 'punches',
    level: 'beginner',
    strike: true,
    summary: 'The rear-hand hook: a big rotation from the rear foot, often thrown after a lead hook or jab.',
    cues: ['Pivot on the rear foot like the cross', 'Elbow up, arm bent, fist level with the target', 'Lead hand covers your face'],
    mistakes: ['Swinging wide like a haymaker', 'Squaring up and staying there'],
    phases: [
      { label: 'Pivot & hook', pose: { rearShoulder: 86, rearElbow: 6, rearFore: 0.3, torso: 16, x: 8, rearHip: -24, heel: 1, leadShoulder: 30, leadElbow: 140 }, ms: 210, trail: 'rh', arc: true },
      RETURN,
    ],
    videoQuery: 'muay thai rear hook punch',
    videoId: 'mFGOP_U892c',
  },
  {
    id: 'lead-uppercut',
    name: 'Lead Uppercut',
    code: '5',
    call: 'Uppercut',
    category: 'punches',
    level: 'beginner',
    strike: true,
    summary: 'A rising punch with the lead hand. Dip into the lead leg, then drive up through the target.',
    cues: ['Small dip into the lead knee first', 'Drive up with the legs, palm facing you', 'Short range — don\'t wind it up'],
    mistakes: ['Dropping the hand low to "load" it', 'Leaning back while throwing'],
    phases: [
      { label: 'Dip', pose: { torso: 16, leadKnee: -34, rearKnee: -30, leadHip: 30, rearHip: -14, leadShoulder: 8, leadElbow: 100 }, ms: 200 },
      { label: 'Drive up', pose: { torso: -4, leadShoulder: 72, leadElbow: 100, leadHip: 24, x: 4, leadHeel: 0.4, twist: -0.55 }, ms: 160, trail: 'lh' },
      RETURN,
    ],
    videoQuery: 'muay thai uppercut technique',
    videoId: 'gxMg_IBihKM',
  },
  {
    id: 'rear-uppercut',
    name: 'Rear Uppercut',
    code: '6',
    call: 'Rear uppercut',
    category: 'punches',
    level: 'beginner',
    strike: true,
    summary: 'A rising punch with the rear hand, powered by the rear hip — great after a lead hook.',
    cues: ['Dip slightly to the rear side', 'Turn the rear hip up and through', 'Lead hand protects the face'],
    mistakes: ['Telegraphing by dropping the hand', 'Standing too far away'],
    phases: [
      { label: 'Dip', pose: { torso: 16, leadKnee: -30, rearKnee: -34, leadHip: 26, rearHip: -16, rearShoulder: 0, rearElbow: 105 }, ms: 200 },
      { label: 'Drive up', pose: { torso: 0, rearShoulder: 74, rearElbow: 98, x: 7, rearHip: -24, heel: 1 }, ms: 170, trail: 'rh' },
      RETURN,
    ],
    videoQuery: 'muay thai rear uppercut',
    videoId: 'gYPB-BlVLeI',
  },

  // ---------- Kicks ----------
  {
    id: 'teep',
    name: 'Lead Teep (Push Kick)',
    call: 'Teep',
    category: 'kicks',
    level: 'beginner',
    strike: true,
    summary: 'A straight push kick with the lead leg. Used to keep distance and break the opponent\'s rhythm.',
    cues: [
      'Lift the knee high first (chamber)',
      'Push the hips forward and strike with the ball of the foot',
      'Lean back slightly for balance',
      'Bring the knee back to chamber before putting the foot down',
    ],
    mistakes: ['Swinging the leg up straight instead of chambering', 'Pushing with the toes', 'Dropping the hands'],
    phases: [
      { label: 'Chamber the knee', pose: { leadShoulder: 22, leadElbow: 70, leadHip: 92, leadKnee: -105, torso: -4, x: -8, rearHip: -8, rearKnee: -10 }, ms: 220 },
      { label: 'Push the hips through', pose: { leadShoulder: -4, leadElbow: 10, leadHip: 92, leadKnee: -2, torso: -10, x: 15, rearHip: -28, rearKnee: -4 }, ms: 170, trail: 'lf' },
      { label: 'Re-chamber', pose: { leadShoulder: 24, leadElbow: 80, leadHip: 88, leadKnee: -105, torso: -4, x: 1, rearHip: -14, rearKnee: -10 }, ms: 200 },
      RETURN,
    ],
    videoQuery: 'muay thai teep push kick tutorial',
    videoId: 'xoxnkg_poU8',
  },
  {
    id: 'rear-teep',
    name: 'Rear Teep',
    call: 'Rear teep',
    category: 'kicks',
    level: 'beginner',
    strike: true,
    summary: 'A straight push kick with the rear leg. Slower than the lead teep but far heavier — it can knock an opponent back or off balance.',
    cues: [
      'Bring the rear knee straight up through the middle, high to the chest',
      'Drive the hips forward and push through with the ball of the foot (or the heel)',
      'Lean back over the support leg and keep both hands up',
      'Re-chamber, then step down — either back to stance or forward into southpaw',
    ],
    mistakes: ['Swinging the leg round like a roundhouse', 'Kicking up instead of pushing through', 'Leaning forward into it and losing balance'],
    phases: [
      { label: 'Chamber the rear knee', pose: { rearHip: 95, rearKnee: -110, torso: -6, x: 16, leadHip: 8, leadKnee: -14, rearPush: 1, rearShoulder: 18, rearElbow: 80 }, ms: 260 },
      { label: 'Drive the hips through', pose: { rearHip: 92, rearKnee: -2, torso: -12, x: 29, leadHip: -6, leadKnee: -4, rearPush: 1, rearShoulder: -4, rearElbow: 10 }, ms: 190, trail: 'rf' },
      { label: 'Re-chamber', pose: { rearHip: 92, rearKnee: -110, torso: -6, x: 16, leadHip: 8, leadKnee: -14, rearPush: 1, rearShoulder: 20, rearElbow: 90 }, ms: 210 },
      { ...RETURN, pose: { ...RETURN.pose, rearPush: 1 } },
    ],
    videoQuery: 'muay thai rear teep push kick tutorial',
    videoId: 'I4OTeGEBoxk',
  },
  {
    id: 'rear-kick',
    name: 'Rear Roundhouse (Body)',
    call: 'Kick',
    category: 'kicks',
    level: 'beginner',
    strike: true,
    summary: 'The signature Muay Thai kick: a rotating swing of the rear shin into the body.',
    cues: [
      'Step out slightly with the lead foot and pivot on the ball of it',
      'Swing the leg like a bat — the hip turns over, the leg stays mostly straight',
      'Strike with the shin, not the foot',
      'Swing the kicking-side arm down and back for counterbalance',
      'Kick through the target, then return to stance',
    ],
    mistakes: ['Not pivoting the support foot', 'Snapping from the knee like a karate kick', 'Keeping the hips square'],
    phases: [
      { label: 'Step up', pose: { leadElbow: 136, leadShoulder: 60, leadHip: 60, leadKnee: -80, x: 6, torso: 3, rearHip: -27, rearKnee: -8, heel: 0.3 }, ms: 130 },
      { label: 'Plant & pivot', pose: { leadElbow: 138, leadShoulder: 60, leadKnee: -10, leadHip: 10, x: 18.7, torso: -5, rearHip: -40, rearKnee: -6, heel: 0.6, turn: 0.35 }, ms: 120 },
      { label: 'Turn the hip over', pose: { x: 18.7, rearHip: 55, rearKnee: -55, torso: -12, rearShoulder: 60, rearElbow: 30, leadShoulder: 62, leadElbow: 145, leadHip: 8, leadKnee: -6, leadHeel: 0.6, turn: 0.8 }, ms: 140 },
      { label: 'Swing through (shin)', pose: { rearHip: 88, rearKnee: -4, torso: -20, neck: 8, rearShoulder: 92, rearElbow: 5, leadShoulder: 64, leadElbow: 148, leadHip: 4, leadKnee: -6, leadHeel: 0.6, x: 24.5, turn: 1 }, ms: 160, trail: 'rf', trailFrom: 2 },
      RETURN,
    ],
    videoQuery: 'muay thai roundhouse kick tutorial for beginners',
    videoId: 'J9dK0uIEXIM',
  },
  {
    id: 'head-kick',
    name: 'Rear Roundhouse (Head)',
    call: 'Head kick',
    category: 'kicks',
    level: 'intermediate',
    strike: true,
    summary: 'The same roundhouse mechanics aimed high — needs more hip turn and lean back.',
    cues: ['Same pivot as the body kick, more of it', 'Lean back further to lift the leg', 'Keep the lead hand near your face'],
    mistakes: ['Losing balance from not pivoting enough', 'Throwing it without a set-up'],
    phases: [
      { label: 'Step up', pose: { leadElbow: 136, leadShoulder: 60, leadHip: 60, leadKnee: -80, x: 6, torso: 3, rearHip: -27, rearKnee: -8, heel: 0.3 }, ms: 130 },
      { label: 'Plant & pivot', pose: { leadElbow: 139, leadShoulder: 60, leadKnee: -10, leadHip: 10, x: 18.7, torso: -6, rearHip: -40, rearKnee: -6, heel: 0.6, turn: 0.4 }, ms: 130 },
      { label: 'Turn the hip over', pose: { x: 18.7, rearHip: 85, rearKnee: -60, torso: -18, rearShoulder: 70, rearElbow: 30, leadShoulder: 62, leadElbow: 150, leadHip: 8, leadKnee: -6, leadHeel: 0.6, turn: 0.9 }, ms: 150 },
      { label: 'Swing high', pose: { rearHip: 128, rearKnee: -4, torso: -30, neck: 10, rearShoulder: 122, rearElbow: 5, leadShoulder: 66, leadElbow: 156, leadHip: 4, leadKnee: -2, leadHeel: 1, x: 21.6, turn: 1.1 }, ms: 170, trail: 'rf', trailFrom: 2 },
      RETURN,
    ],
    videoQuery: 'muay thai head kick technique',
    videoId: 'xCWRe_ugJfI',
  },
  {
    id: 'low-kick',
    name: 'Low Kick',
    call: 'Low kick',
    category: 'kicks',
    level: 'beginner',
    strike: true,
    summary: 'A roundhouse kick to the opponent\'s thigh. Slightly downward angle, shin into the meat of the leg.',
    cues: ['Pivot and turn the hip as for the body kick', 'Kick slightly downward through the thigh', 'Keep your guard high — low kicks invite counters'],
    mistakes: ['Kicking the knee', 'Hitting with the foot'],
    phases: [
      { label: 'Step up', pose: { leadElbow: 136, leadShoulder: 60, leadHip: 60, leadKnee: -80, x: 6, torso: 3, rearHip: -27, rearKnee: -8, heel: 0.3 }, ms: 130 },
      { label: 'Plant & pivot', pose: { leadElbow: 137, leadShoulder: 60, leadKnee: -10, leadHip: 10, x: 18.7, torso: -4, rearHip: -40, rearKnee: -6, heel: 0.6, turn: 0.35 }, ms: 120 },
      { label: 'Chop through', pose: { rearHip: 52, rearKnee: -4, torso: -12, neck: 6, rearShoulder: 78, rearElbow: 5, leadShoulder: 62, leadElbow: 142, leadHip: 6, leadKnee: -12, leadHeel: 0.4, x: 26.0, turn: 0.85 }, ms: 160, trail: 'rf', trailFrom: 2 },
      RETURN,
    ],
    videoQuery: 'muay thai low kick tutorial',
    videoId: 'mXb5Nolg30Y',
  },
  {
    id: 'switch-kick',
    name: 'Switch Kick (Lead Roundhouse)',
    call: 'Switch kick',
    category: 'kicks',
    level: 'intermediate',
    strike: true,
    summary: 'Switch your feet, then throw a roundhouse with the (now rear) lead leg.',
    cues: ['Fast, small switch step', 'Kick immediately off the switch', 'Same hip turn as a rear kick'],
    mistakes: ['A slow, obvious switch', 'Not turning the hip over'],
    phases: [
      { label: 'Switch feet', pose: { rearKnee: -8, leadHip: -20, rearHip: 18, x: 3.7 }, ms: 200 },
      { label: 'Turn the hip over', pose: { x: 19.5, leadHip: 60, leadKnee: -55, rearHip: 4, rearKnee: -10, heel: 0.4, torso: -12, leadShoulder: 60, leadElbow: 30, rearShoulder: 62, rearElbow: 145, turn: -0.8 }, ms: 140 },
      { label: 'Swing through', pose: { x: 22.4, leadHip: 88, leadKnee: -4, rearHip: 0, rearKnee: -6, heel: 0.6, torso: -20, neck: 8, leadShoulder: 92, leadElbow: 5, rearShoulder: 64, rearElbow: 148, turn: -1 }, ms: 160, trail: 'lf', trailFrom: 2 },
      RETURN,
    ],
    videoQuery: 'muay thai switch kick tutorial',
    videoId: 'saN1yQqFdx8',
  },

  // ---------- Knees ----------
  {
    id: 'knee',
    name: 'Straight Knee',
    call: 'Knee',
    category: 'knees',
    level: 'beginner',
    strike: true,
    summary: 'Drive the rear knee straight up and forward into the body, pushing the hips through.',
    cues: ['Rise onto the ball of the support foot', 'Push the hips forward — the knee is the tip of the spear', 'Point the toes down', 'Lead hand guards your face; swing the rear arm down and back for power'],
    mistakes: ['Lifting the knee without hip drive', 'Leaning back too far', 'Dropping both hands or flinging both arms up'],
    phases: [
      { label: 'Chamber', pose: { rearHip: 55, rearKnee: -120, torso: -2, x: 13, leadHip: 8, leadKnee: -10, leadShoulder: 58, leadElbow: 136 }, ms: 190 },
      { label: 'Hips through', pose: { rearHip: 105, rearKnee: -150, torso: -14, x: 31.0, leadHip: -2, leadKnee: -12, heel: 1, leadHeel: 0.4, leadShoulder: 62, leadElbow: 145, rearShoulder: -40, rearElbow: 10 }, ms: 160, trail: 'rk', trailFrom: 2 },
      RETURN,
    ],
    videoQuery: 'muay thai straight knee technique',
    videoId: '4yUks9kpvto',
  },
  {
    id: 'diagonal-knee',
    name: 'Diagonal Knee',
    call: 'Diagonal knee',
    category: 'knees',
    level: 'intermediate',
    strike: true,
    summary: 'A knee that travels in from the side at an angle, turning the hip over like a kick.',
    cues: ['Turn the hip over as the knee rises', 'Lean the upper body back and away', 'Target the ribs'],
    mistakes: ['No hip rotation', 'Dropping the guard'],
    phases: [
      { label: 'Chamber', pose: { rearHip: 45, rearKnee: -110, torso: -6 }, ms: 180 },
      { label: 'Turn in', pose: { rearHip: 90, rearKnee: -140, torso: -28, x: 6, rearShoulder: 0, rearElbow: 60, turn: 0.5 }, ms: 170, trail: 'rk', trailFrom: 2 },
      RETURN,
    ],
    videoQuery: 'muay thai diagonal knee',
    videoId: 'iGlyEbd54D4',
  },

  // ---------- Elbows ----------
  {
    id: 'elbow',
    name: 'Horizontal Elbow',
    call: 'Elbow',
    category: 'elbows',
    level: 'beginner',
    strike: true,
    summary: 'A short, flat elbow with the rear arm across the target, powered by hip rotation like a cross.',
    cues: ['Lift the elbow to shoulder height, hand near your own ear', 'Rotate the hip and slice across with the forearm tip', 'Other hand covers your face'],
    mistakes: ['Throwing from too far away', 'Opening the arm instead of keeping it folded'],
    phases: [
      { label: 'Raise & fold', pose: { rearShoulder: 70, rearElbow: 145, torso: 8 }, ms: 150 },
      { label: 'Slice across', pose: { rearShoulder: 94, rearElbow: 150, rearFore: 0.55, torso: 20, x: 9, rearHip: -24, heel: 1 }, ms: 150, trail: 're', arc: true },
      RETURN,
    ],
    videoQuery: 'muay thai horizontal elbow technique',
    videoId: '2H-IS_EorCw',
  },
  {
    id: 'up-elbow',
    name: 'Uppercut Elbow',
    call: 'Up elbow',
    category: 'elbows',
    level: 'intermediate',
    strike: true,
    summary: 'An elbow that rises vertically through the chin or between the opponent\'s guard.',
    cues: ['Drive up from the legs', 'Elbow travels straight up the centre line', 'Keep the fist close to your ear'],
    mistakes: ['Swinging outward instead of straight up'],
    phases: [
      { label: 'Dip', pose: { torso: 12, leadKnee: -28, rearKnee: -28, leadHip: 28, rearHip: -14 }, ms: 180 },
      { label: 'Drive up', pose: { torso: 0, rearShoulder: 150, rearElbow: 160, x: 5, heel: 1 }, ms: 160, trail: 're' },
      RETURN,
    ],
    videoQuery: 'muay thai uppercut elbow',
    videoId: 'r9_PfUxGseI',
  },
  {
    id: 'spin-elbow',
    name: 'Spinning Elbow',
    call: 'Spinning elbow',
    category: 'elbows',
    level: 'intermediate',
    strike: true,
    summary: 'Step across, spin on the lead foot and whip the rear elbow around. Powerful but risky — drill slowly.',
    cues: ['Step the lead foot across', 'Look over your rear shoulder first — eyes lead the spin', 'Whip the elbow at head height', 'Finish back in stance'],
    mistakes: ['Spinning blind without turning the head first', 'Spinning from too far away'],
    phases: [
      { label: 'Step across', pose: { x: 8, leadHip: 32, leadKnee: -18, rearHip: -16, rearKnee: -10, leadHeel: 0.5, twist: -0.7, torso: 3, leadShoulder: 45, leadElbow: 128 }, ms: 190 },
      // Back turned to the target, looking over the rear shoulder: the rear elbow is cocked behind, pointing
      // back, so finishing the spin whips it round into the target (seen from the other side as it lands).
      { label: 'Spin & look', pose: { facing: -0.35, x: 10, leadHip: 22, leadKnee: -36, rearHip: -18, rearKnee: -26, leadHeel: 0.5, heel: 0.2, torso: 4, rearShoulder: -95, rearElbow: 150, leadShoulder: 45, leadElbow: 128 }, ms: 210 },
      { label: 'Whip the elbow', pose: { facing: -1, x: 14, torso: 8, rearShoulder: -122, rearElbow: 150, leadShoulder: 40, leadElbow: 130, leadHip: 20, leadKnee: -22, rearHip: -22, rearKnee: -14, leadHeel: 0.6 }, ms: 190, trail: 're', arc: true },
      RETURN,
    ],
    videoQuery: 'muay thai spinning elbow tutorial',
    videoId: '2Z1wLM4wsXE',
  },

  // ---------- Defense ----------
  {
    id: 'check',
    name: 'Check (Shin Block)',
    call: 'Check',
    category: 'defense',
    level: 'beginner',
    strike: true,
    summary: 'Lift the lead shin to block an incoming kick with your shin bone.',
    cues: ['Lift the knee out and up until it meets the same-side elbow — no gap', 'Turn the shin out to meet the kick', 'Hands stay high', 'Plant it straight back down'],
    mistakes: ['Lifting the leg straight forward', 'Leaning back off balance', 'Dropping the hands'],
    phases: [
      // The knee comes up high and the lead elbow drops onto it, closing the gap so nothing gets through.
      { label: 'Lift & turn out', pose: { leadHip: 110, leadKnee: -115, x: -3, torso: 12, rearKnee: -16, twist: 0.3, leadShoulder: 28, leadElbow: 142, rearShoulder: 35, rearElbow: 145 }, ms: 160 },
      { label: 'Hold — elbow to knee', pose: { leadHip: 120, leadKnee: -125, x: -3, torso: 18, rearKnee: -16, twist: 0.3, leadShoulder: 25, leadElbow: 145, rearShoulder: 35, rearElbow: 145 }, ms: 280 },
      RETURN,
    ],
    videoQuery: 'muay thai how to check a kick',
    videoId: 'nIzD8_I_hY0',
  },
  {
    id: 'parry',
    name: 'Parry',
    call: 'Parry',
    category: 'defense',
    level: 'beginner',
    strike: true,
    summary: 'Redirect a straight punch with a small slap of the hand rather than taking it on the guard.',
    cues: ['Small movement — just enough to redirect', 'Use the opposite hand (rear parries jab)', 'Return to guard instantly'],
    mistakes: ['Reaching out to meet the punch', 'Big swatting movement'],
    phases: [
      { label: 'Tap across', pose: { rearShoulder: 55, rearElbow: 100 }, ms: 140 },
      RETURN,
    ],
    videoQuery: 'muay thai parry technique',
    videoId: 'fqB_szSOQBk',
  },
  {
    id: 'block',
    name: 'High Block',
    call: 'Block',
    category: 'defense',
    level: 'beginner',
    strike: true,
    summary: 'Cover up against hooks and high kicks by bringing the forearm and glove tight to the head.',
    cues: ['Raise the arm: glove on top of your head, forearm shielding the temple', 'Rear hand stays at the chin', 'Tuck the chin and bend the knees to brace', 'Don\'t flinch backward'],
    mistakes: ['Blocking with the glove away from the head', 'Closing the eyes'],
    phases: [
      { label: 'Arm up', pose: { leadShoulder: 85, leadElbow: 100, rearShoulder: 30, rearElbow: 145, torso: 8, neck: 10, leadKnee: -24, rearKnee: -18, twist: 0.15 }, ms: 140 },
      { label: 'Brace', pose: { leadShoulder: 88, leadElbow: 105, rearShoulder: 30, rearElbow: 145, torso: 10, neck: 12, leadKnee: -30, rearKnee: -24, twist: 0.15 }, ms: 300 },
      RETURN,
    ],
    videoQuery: 'muay thai high block defense',
    videoId: 'x9YiOKELqdA',
  },
  {
    id: 'lean-back',
    name: 'Lean Back',
    call: 'Lean back',
    category: 'defense',
    level: 'intermediate',
    strike: true,
    summary: 'Sway the upper body back over the rear leg to make a punch or kick miss by inches.',
    cues: ['Weight shifts onto the rear leg', 'Lean back from the waist, chin tucked', 'Hands stay up', 'Come back ready to counter'],
    mistakes: ['Leaning back without shifting weight', 'Lifting the chin'],
    phases: [
      { label: 'Sway back', pose: { torso: -28, x: -6, rearKnee: -24, rearHip: -16 }, ms: 220 },
      RETURN,
    ],
    videoQuery: 'muay thai lean back defense',
    videoId: 'qywGkWcVcNc',
  },

  // ---------- Clinch ----------
  {
    id: 'clinch',
    name: 'Plum Clinch & Knee',
    call: 'Clinch knee',
    category: 'clinch',
    level: 'intermediate',
    strike: true,
    summary: 'Clasp both hands behind the opponent\'s head, pull the head down and drive knees up.',
    cues: ['Hands on top of each other behind the head — never interlace fingers', 'Forearms squeeze the neck, elbows together', 'Pull down as the knee drives up', 'Stay tall and keep your hips close'],
    mistakes: ['Interlacing the fingers', 'Elbows flared wide', 'Bending over with the opponent'],
    phases: [
      { label: 'Reach & clasp', pose: { leadShoulder: 130, leadElbow: 70, rearShoulder: 125, rearElbow: 75, torso: 8 }, ms: 260 },
      { label: 'Pull down', pose: { leadShoulder: 105, leadElbow: 50, rearShoulder: 100, rearElbow: 55, torso: 4 }, ms: 200 },
      { label: 'Knee', pose: { leadShoulder: 100, leadElbow: 50, rearShoulder: 95, rearElbow: 55, rearHip: 100, rearKnee: -150, torso: -12, x: 5, heel: 1 }, ms: 180, trail: 'rk' },
      RETURN,
    ],
    videoQuery: 'muay thai plum clinch knees tutorial',
    videoId: 'z6argMW5Dtw',
  },
];

export const TECH_BY_ID: Record<string, Technique> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t]));

export const STRIKES = TECHNIQUES.filter((t) => t.strike);

export const youtubeSearchUrl = (q: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;

/** Extract a YouTube video id from common URL forms; null if not a YouTube link. */
export function youtubeId(url: string): string | null {
  try {
    const u = new URL(url.trim());
    const host = u.hostname.replace(/^www\.|^m\./, '');
    if (host === 'youtu.be') return u.pathname.slice(1).split('/')[0] || null;
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') return u.searchParams.get('v');
      const m = u.pathname.match(/^\/(embed|shorts|live)\/([^/?]+)/);
      if (m) return m[2];
    }
  } catch {
    /* not a URL */
  }
  return null;
}
