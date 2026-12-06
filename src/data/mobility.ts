/** Mobility: stretches and the preset routines built from them. */

export type BodyArea = 'neck' | 'shoulders' | 'back' | 'hips' | 'legs' | 'ankles';

export interface Stretch {
  id: string;
  name: string;
  /** Dynamic = keep moving (warm-ups); static = hold still and breathe (cool-downs). */
  type: 'dynamic' | 'static';
  areas: BodyArea[];
  /** Done one side at a time: run once per side with a "switch sides" in between. */
  perSide: boolean;
  /** What to do, short enough to read from across the room. */
  cues: string[];
  emoji: string;
  /** No picture or recorded voice yet: the animation and the device's voice stand in. */
  noArt?: true;
}

export const STRETCHES: Stretch[] = [
  // ---- Dynamic (warm-up) ----
  { id: 'neck-rolls', name: 'Neck rolls', type: 'dynamic', areas: ['neck'], perSide: false, emoji: '🙆', cues: ['Slow half circles, ear to shoulder', 'Keep the shoulders down', 'No full roll backwards'] },
  { id: 'arm-circles', name: 'Arm circles', type: 'dynamic', areas: ['shoulders'], perSide: false, emoji: '🔄', cues: ['Big circles, forwards then back', 'Arms long, stand tall', 'Breathe out as you go'] },
  { id: 'torso-twists', name: 'Torso twists', type: 'dynamic', areas: ['back'], perSide: false, emoji: '🌀', cues: ['Feet planted, turn from the ribs', 'Let the arms swing loose', 'Pivot the back foot like a cross'] },
  { id: 'hip-circles', name: 'Hip circles', type: 'dynamic', areas: ['hips'], perSide: false, emoji: '⭕', cues: ['Hands on hips, big slow circles', 'Change direction halfway', 'Knees soft'] },
  { id: 'leg-swings-front', name: 'Leg swings, front to back', type: 'dynamic', areas: ['hips', 'legs'], perSide: true, emoji: '🦵', cues: ['Hold a wall for balance', 'Swing from the hip, higher each time', 'Stay tall, no rounding'] },
  { id: 'leg-swings-side', name: 'Leg swings, side to side', type: 'dynamic', areas: ['hips'], perSide: true, emoji: '↔️', cues: ['Face the wall, swing across the body', 'Opens the hips for kicks', 'Standing foot flat'] },
  { id: 'ankle-rolls', name: 'Ankle rolls', type: 'dynamic', areas: ['ankles'], perSide: true, emoji: '🦶', cues: ['Toes on the floor, roll the ankle', 'Both directions', 'Ready for pivots and checks'] },
  { id: 'cossack', name: 'Cossack squats', type: 'dynamic', areas: ['hips', 'legs'], perSide: true, emoji: '🧘', cues: ['Wide stance, sit into one hip', 'Other leg straight, toes up', 'Slow and controlled'] },
  { id: 'slow-squats', name: 'Slow squats', type: 'dynamic', areas: ['hips', 'legs', 'ankles'], perSide: false, emoji: '🏋️', cues: ['Sit back and down, chest up', 'Three seconds down, one up', 'Heels stay on the floor'] },
  { id: 'cat-cow', name: 'Cat–cow', type: 'dynamic', areas: ['back'], perSide: false, emoji: '🐈', cues: ['On hands and knees', 'Round the back, then arch it', 'Move with your breath'] },
  { id: 'fire-hydrants', name: 'Fire hydrants', type: 'dynamic', areas: ['hips'], perSide: true, noArt: true, emoji: '🚒', cues: ['On hands and knees', 'Lift the bent knee out to the side', 'Hips level, slow on the way down'] },
  { id: 'front-leg-raises', name: 'Slow front leg raises', type: 'dynamic', areas: ['hips', 'legs'], perSide: true, noArt: true, emoji: '⬆️', cues: ['Stand tall, leg straight', 'Lift slowly, no swinging', 'Hold two seconds at the top'] },
  { id: 'side-leg-raises', name: 'Side leg raises', type: 'dynamic', areas: ['hips', 'legs'], perSide: true, noArt: true, emoji: '↗️', cues: ['Hold a wall, leg straight', 'Lift out to the side, toes forward', 'Hold at the top, lower slowly'] },
  { id: 'kick-hold', name: 'Kick hold at the wall', type: 'dynamic', areas: ['hips', 'legs'], perSide: true, noArt: true, emoji: '🥋', cues: ['Hold the wall, chamber the knee', 'Turn the hip over, extend high', 'Hold two seconds, then chamber back'] },

  // ---- Static (hold) ----
  { id: 'hip-flexor', name: 'Hip flexor lunge', type: 'static', areas: ['hips'], perSide: true, emoji: '🧎', cues: ['Back knee down, hips forward', 'Squeeze the back glute', 'Tall chest, no arching'] },
  { id: 'pigeon', name: 'Pigeon', type: 'static', areas: ['hips'], perSide: true, emoji: '🕊️', cues: ['Front shin across, back leg long', 'Hips square to the floor', 'Fold forward if it feels good'] },
  { id: 'butterfly', name: 'Butterfly', type: 'static', areas: ['hips'], perSide: false, emoji: '🦋', cues: ['Soles together, knees out', 'Sit tall, then lean forward', 'Elbows gently press the knees'] },
  { id: 'frog', name: 'Frog', type: 'static', areas: ['hips'], perSide: false, emoji: '🐸', cues: ['Knees wide, shins parallel', 'Rest on the forearms', 'Rock the hips slowly back'] },
  { id: 'hamstring-fold', name: 'Hamstring fold', type: 'static', areas: ['legs', 'back'], perSide: false, emoji: '🙇', cues: ['Feet together, fold from the hips', 'Soft knees are fine', 'Let the head hang'] },
  { id: 'deep-squat', name: 'Deep squat hold', type: 'static', areas: ['hips', 'ankles'], perSide: false, emoji: '🪑', cues: ['Sit as low as you can', 'Elbows push the knees out', 'Heels down, chest up'] },
  { id: 'quad', name: 'Standing quad', type: 'static', areas: ['legs'], perSide: true, emoji: '🦩', cues: ['Heel to glute, knees together', 'Push the hip forward', 'Hold a wall if needed'] },
  { id: 'calf', name: 'Calf against the wall', type: 'static', areas: ['legs', 'ankles'], perSide: true, emoji: '🧱', cues: ['Back leg straight, heel down', 'Lean into the wall', 'Then bend the knee a little'] },
  { id: 'childs-pose', name: "Child's pose", type: 'static', areas: ['back', 'shoulders'], perSide: false, emoji: '🙏', cues: ['Knees wide, sit back on the heels', 'Arms long in front', 'Slow breaths into the back'] },
  { id: 'open-book', name: 'Open book', type: 'dynamic', areas: ['back', 'shoulders'], perSide: true, emoji: '📖', cues: ['On hands and knees', 'Reach one arm up to the ceiling', 'Follow the hand with your eyes'] },
  { id: 'cross-body', name: 'Cross-body shoulder', type: 'static', areas: ['shoulders'], perSide: true, emoji: '🤗', cues: ['Arm across the chest', 'Pull at the elbow, not the hand', 'Shoulder stays down'] },
  { id: 'horse-stance', name: 'Horse stance', type: 'static', areas: ['hips', 'legs'], perSide: false, noArt: true, emoji: '🐎', cues: ['Feet wide, sit low', 'Knees push out over the toes', 'Chest up, breathe'] },
  { id: 'lizard', name: 'Lizard lunge', type: 'static', areas: ['hips'], perSide: true, noArt: true, emoji: '🦎', cues: ['Deep lunge, hands inside the front foot', 'Let the hips sink low', 'Back leg long'] },
  { id: 'half-split', name: 'Half split', type: 'static', areas: ['legs'], perSide: true, noArt: true, emoji: '📐', cues: ['Back knee down, front leg straight', 'Fold forward from the hips', 'Push the heel down five seconds, relax, sink deeper'] },
  { id: 'straddle', name: 'Wide-leg straddle', type: 'static', areas: ['hips', 'legs'], perSide: false, noArt: true, emoji: '🤸', cues: ['Sit with the legs wide, toes up', 'Walk the hands forward, back long', 'Press the legs down five seconds, relax, sink deeper'] },
  { id: 'neck-side', name: 'Side neck', type: 'static', areas: ['neck'], perSide: true, emoji: '😌', cues: ['Ear towards the shoulder', 'Opposite hand reaches down', 'Gentle, no pulling'] },
];

export const STRETCH_BY_ID: Record<string, Stretch> = Object.fromEntries(STRETCHES.map((s) => [s.id, s]));

export interface RoutineItem {
  stretchId: string;
  /** Seconds of work (per side for one-sided stretches). */
  sec: number;
}

export interface Routine {
  id: string;
  name: string;
  /** When to use it, one line. */
  blurb: string;
  items: RoutineItem[];
}

export const ROUTINES: Routine[] = [
  {
    id: 'warm-up',
    name: 'Pre-training warm-up',
    blurb: 'Loosen everything up before pads, bag or shadowboxing.',
    items: [
      { stretchId: 'neck-rolls', sec: 30 },
      { stretchId: 'arm-circles', sec: 30 },
      { stretchId: 'torso-twists', sec: 30 },
      { stretchId: 'hip-circles', sec: 30 },
      { stretchId: 'leg-swings-front', sec: 20 },
      { stretchId: 'leg-swings-side', sec: 20 },
      { stretchId: 'ankle-rolls', sec: 15 },
      { stretchId: 'cossack', sec: 20 },
      { stretchId: 'slow-squats', sec: 30 },
    ],
  },
  {
    id: 'kick-hips',
    name: 'Hips & legs for kicks',
    blurb: 'Open the hips and hamstrings for higher, easier kicks.',
    items: [
      { stretchId: 'hip-circles', sec: 30 },
      { stretchId: 'cat-cow', sec: 40 },
      { stretchId: 'hip-flexor', sec: 45 },
      { stretchId: 'pigeon', sec: 45 },
      { stretchId: 'butterfly', sec: 45 },
      { stretchId: 'frog', sec: 45 },
      { stretchId: 'hamstring-fold', sec: 45 },
      { stretchId: 'cossack', sec: 30 },
      { stretchId: 'deep-squat', sec: 45 },
    ],
  },
  {
    id: 'cool-down',
    name: 'Post-training cool-down',
    blurb: 'Slow holds to bring the heart rate down after a session.',
    items: [
      { stretchId: 'childs-pose', sec: 45 },
      { stretchId: 'hamstring-fold', sec: 45 },
      { stretchId: 'quad', sec: 30 },
      { stretchId: 'calf', sec: 30 },
      { stretchId: 'hip-flexor', sec: 30 },
      { stretchId: 'cross-body', sec: 30 },
      { stretchId: 'neck-side', sec: 20 },
    ],
  },
  {
    id: 'upper-body',
    name: 'Neck, shoulders & back',
    blurb: 'For a stiff guard and a tight upper back.',
    items: [
      { stretchId: 'neck-rolls', sec: 30 },
      { stretchId: 'neck-side', sec: 20 },
      { stretchId: 'arm-circles', sec: 30 },
      { stretchId: 'cross-body', sec: 30 },
      { stretchId: 'cat-cow', sec: 40 },
      { stretchId: 'open-book', sec: 30 },
      { stretchId: 'childs-pose', sec: 45 },
    ],
  },
  {
    id: 'high-kick-warm-up',
    name: 'High-kick warm-up',
    blurb: 'Swings, then slow lifts and holds: height you can kick with.',
    items: [
      { stretchId: 'hip-circles', sec: 30 },
      { stretchId: 'leg-swings-front', sec: 20 },
      { stretchId: 'leg-swings-side', sec: 20 },
      { stretchId: 'fire-hydrants', sec: 20 },
      { stretchId: 'cossack', sec: 30 },
      { stretchId: 'front-leg-raises', sec: 30 },
      { stretchId: 'side-leg-raises', sec: 30 },
      { stretchId: 'kick-hold', sec: 30 },
    ],
  },
  {
    id: 'high-kick-flex',
    name: 'High-kick flexibility',
    blurb: 'Long holds after training for hamstrings, groin and hips.',
    items: [
      { stretchId: 'lizard', sec: 45 },
      { stretchId: 'half-split', sec: 45 },
      { stretchId: 'straddle', sec: 60 },
      { stretchId: 'pigeon', sec: 45 },
      { stretchId: 'frog', sec: 60 },
      { stretchId: 'horse-stance', sec: 30 },
      { stretchId: 'butterfly', sec: 60 },
    ],
  },
];

export const ROUTINE_BY_ID: Record<string, Routine> = Object.fromEntries(ROUTINES.map((r) => [r.id, r]));
