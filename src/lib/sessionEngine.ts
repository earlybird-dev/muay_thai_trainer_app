/**
 * Pure training-session planner. A session is fully planned up front (deterministic for a seed),
 * then the UI asks "what is the state at elapsed time t?" and "what happened between t0 and t1?".
 * This keeps timing correct even when the browser throttles timers.
 */

export type TrainMode = 'drill' | 'rounds';

export interface SessionConfig {
  /**
   * drill:  one combo at a time — announced once, then drilled for `drillSec`, then `drillRestSec` rest,
   *         then the next combo, for `drillCount` combos.
   * rounds: classic rounds with random callouts from the pool.
   */
  mode: TrainMode;
  drillSec: number;
  drillRestSec: number;
  drillCount: number;
  rounds: number;
  roundSec: number;
  restSec: number;
  prepSec: number;
  /** Seconds of breathing room after a combo finishes, before the next callout. */
  minGap: number;
  maxGap: number;
  order: 'random' | 'sequential';
  /** Final seconds of each round with no callouts ("freestyle"). 0 = off. */
  freestyleSec: number;
  /** Drill: say each combo out loud as it comes up (default). false = shown on screen only. */
  voiceCallouts?: boolean;
  /** An all-out block of one combo at the very end (see FINISHERS and finisherSpec). */
  finisher?: FinisherConfig;
  comboIds: string[];
  /** Combos unticked from a level/all/mine pool (remembered for the next session). */
  excludedIds?: string[];
  /** Which pool the Train screen used last (see PoolKind in plans.ts). */
  poolKind?: 'all' | 'beginner' | 'intermediate' | 'advanced' | 'mine' | 'essentials' | 'essentials2' | 'favorites' | 'due' | 'pick';
}

/** How long the strike drill on a technique's page lasts. */
export const PRACTICE_SEC = 180;
/** Every length it has had (it used to be one minute), so older ones are still recognised in history. */
export const PRACTICE_LENGTHS: readonly number[] = [PRACTICE_SEC, 60];

export const DEFAULT_CONFIG: SessionConfig = {
  mode: 'drill',
  drillSec: 30,
  drillRestSec: 15,
  drillCount: 10,
  rounds: 3,
  roundSec: 180,
  restSec: 60,
  prepSec: 10,
  minGap: 2.5,
  maxGap: 4.5,
  order: 'random',
  freestyleSec: 0,
  comboIds: [],
};

/**
 * Finisher: one combo thrown non-stop, all-out, in short sets at the end of a session — cardio on top of the
 * technique work. A short rest announces it first.
 */
export type FinisherPreset = 'tabata' | 'burnout';
export type FinisherFormat = FinisherPreset | 'custom';
export interface FinisherConfig {
  format: FinisherFormat;
  comboId: string;
  /** Seconds all-out per set, rest between sets, and how many sets (older configs have none: the preset's). */
  workSec?: number;
  restSec?: number;
  sets?: number;
}
export const FINISHERS: Record<FinisherPreset, { label: string; workSec: number; restSec: number; sets: number }> = {
  tabata: { label: 'Tabata', workSec: 20, restSec: 10, sets: 8 },
  burnout: { label: 'Burnout', workSec: 30, restSec: 15, sets: 4 },
};
/** What a custom finisher can be set to. */
export const FINISHER_LIMITS = {
  workSec: { min: 5, max: 180, step: 5 },
  restSec: { min: 0, max: 120, step: 5 },
  sets: { min: 1, max: 20 },
} as const;
export interface FinisherSpec {
  /** 'Tabata', 'Burnout', or for a custom one e.g. '6 × 40s'. */
  label: string;
  workSec: number;
  restSec: number;
  sets: number;
}
const clampTo = (v: number | undefined, fallback: number, lim: { min: number; max: number }) =>
  Math.min(lim.max, Math.max(lim.min, Math.round(Number.isFinite(v) ? (v as number) : fallback)));
/** A finisher's timings: its own, else its preset's (Tabata when unknown). */
export function finisherSpec(fin: FinisherConfig | undefined): FinisherSpec | null {
  if (!fin) return null;
  const base = fin.format === 'custom' ? FINISHERS.tabata : (FINISHERS[fin.format] ?? FINISHERS.tabata);
  const workSec = clampTo(fin.workSec, base.workSec, FINISHER_LIMITS.workSec);
  const restSec = clampTo(fin.restSec, base.restSec, FINISHER_LIMITS.restSec);
  const sets = clampTo(fin.sets, base.sets, FINISHER_LIMITS.sets);
  const preset = fin.format !== 'custom' && FINISHERS[fin.format];
  return { label: preset ? preset.label : `${sets} × ${workSec}s`, workSec, restSec, sets };
}
/** '20s all-out, 10s rest, 8 sets'. */
export function finisherBlurb(f: FinisherSpec): string {
  return `${f.workSec}s all-out, ${f.restSec ? `${f.restSec}s rest` : 'no rest'}, ${f.sets} ${f.sets === 1 ? 'set' : 'sets'}`;
}
/** Rest between the session and its finisher, while the finisher combo is announced. */
export const FINISHER_LEAD_SEC = 20;
/** Seconds a config's finisher adds (0 without one). */
export function finisherSeconds(c: Pick<SessionConfig, 'finisher'>): number {
  const f = finisherSpec(c.finisher);
  return f ? FINISHER_LEAD_SEC + f.sets * f.workSec + (f.sets - 1) * f.restSec : 0;
}

export interface PlanCombo {
  id: string;
  items: string[];
}

export type SegmentKind = 'prep' | 'round' | 'rest' | 'finisher';

export interface Segment {
  kind: SegmentKind;
  round: number; // 1-based; for rest = the round just finished
  start: number; // ms
  end: number; // ms
  /** Drill mode: the combo drilled in this block (round), or coming up next (prep/rest). */
  comboId?: string;
  /**
   * Part of the finisher: its sets (kind 'finisher', round = set number) and the rests before and between
   * them (kind 'rest'; round 0 is the rest that announces it).
   */
  finisher?: boolean;
}

export type SessionEvent =
  | { type: 'round-start'; at: number; round: number }
  | { type: 'round-end'; at: number; round: number }
  | { type: 'warning'; at: number; round: number }
  | { type: 'freestyle'; at: number; round: number }
  | { type: 'callout'; at: number; round: number; comboId: string; index: number; rep?: number }
  /** Drill mode: announce the upcoming combo during the rest. */
  | { type: 'next'; at: number; round: number; comboId: string }
  /** Drill mode: "3, 2, 1" before each combo block, then n = 0: "Go!" as it starts. */
  | { type: 'count'; at: number; round: number; n: number; finisher?: boolean }
  /** Finisher: announce it (in the rest before it), and each set starting and ending. */
  | { type: 'finisher-next'; at: number; comboId: string }
  | { type: 'finisher-start'; at: number; set: number }
  | { type: 'finisher-end'; at: number; set: number; last: boolean }
  /** Drill mode: a beep (no voice) 3, 2 and 1 seconds before each combo block ends. */
  | { type: 'ending'; at: number; round: number; n: number }
  | { type: 'done'; at: number };

export interface Plan {
  total: number;
  segments: Segment[];
  events: SessionEvent[];
}

export const MS_PER_STRIKE = 700;
/** Shortest get-ready countdown the app allows, in seconds. */
export const MIN_PREP_SEC = 10;
/** Apply app-wide limits to a saved/edited config (older saves may have a shorter get-ready). */
/** Shortest time per combo in a drill, in seconds. */
export const MIN_COMBO_SEC = 15;
export const withLimits = (c: SessionConfig): SessionConfig => ({
  ...c,
  prepSec: Math.max(MIN_PREP_SEC, c.prepSec ?? MIN_PREP_SEC),
  drillSec: Math.max(MIN_COMBO_SEC, c.drillSec ?? MIN_COMBO_SEC),
});
/** Leave this long after a pause starts for the "Next: …" announcement before counting down. */
export const COUNT_CLEAR_MS = 2600;
const WARNING_SEC = 10;

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seconds between the end of one rep and the next call, within [minGap, maxGap]. */
const gapMs = (config: SessionConfig, rand: () => number) => {
  const min = Math.max(0.5, Math.min(config.minGap, config.maxGap)) * 1000;
  const max = Math.max(min, config.maxGap * 1000);
  return min + rand() * (max - min);
};

/** The combos to drill, in order. Random order uses every combo once before repeating any. */
export function drillOrder(config: SessionConfig, pool: PlanCombo[], rand: () => number): PlanCombo[] {
  const n = Math.max(1, Math.floor(config.drillCount));
  if (pool.length === 0) return [];
  if (config.order === 'sequential') return Array.from({ length: n }, (_, i) => pool[i % pool.length]);
  const out: PlanCombo[] = [];
  let bag: PlanCombo[] = [];
  while (out.length < n) {
    if (bag.length === 0) {
      bag = [...pool];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      // never the same combo twice in a row across a reshuffle
      if (bag.length > 1 && out.length && bag[0].id === out[out.length - 1].id) [bag[0], bag[1]] = [bag[1], bag[0]];
    }
    out.push(bag.shift()!);
  }
  return out;
}

function buildDrillPlan(config: SessionConfig, pool: PlanCombo[], rand: () => number): Plan {
  const segments: Segment[] = [];
  const events: SessionEvent[] = [];
  const blocks = drillOrder(config, pool, rand);
  const workMs = Math.max(MIN_COMBO_SEC, config.drillSec) * 1000;
  const restMs = Math.max(0, config.drillRestSec) * 1000;

  let t = 0;
  if (config.prepSec > 0 && blocks.length) {
    segments.push({ kind: 'prep', round: 1, start: 0, end: config.prepSec * 1000, comboId: blocks[0].id });
    // Announce the first combo during the get-ready countdown.
    events.push({ type: 'next', at: Math.min(600, config.prepSec * 500), round: 1, comboId: blocks[0].id });
    t = config.prepSec * 1000;
  }
  let index = 0;
  blocks.forEach((combo, i) => {
    const r = i + 1;
    const start = t;
    const end = t + workMs;
    segments.push({ kind: 'round', round: r, start, end, comboId: combo.id });
    events.push({ type: 'round-start', at: start, round: r });
    // No countdown/rest before this block to announce it in, so announce it as it starts.
    const announced = r === 1 ? config.prepSec > 0 : restMs > 0;
    if (!announced) events.push({ type: 'next', at: start, round: r, comboId: combo.id });
    else {
      // "3, 2, 1, Go!" into the block, in the last seconds of the get-ready / rest — but never over the
      // "Next: …" announcement at the start of that pause.
      const pauseStart = start - (r === 1 ? config.prepSec * 1000 : restMs);
      for (let n = 3; n >= 1; n--) {
        const at = start - n * 1000;
        if (at >= pauseStart + COUNT_CLEAR_MS) events.push({ type: 'count', at, round: r, n });
      }
      events.push({ type: 'count', at: start, round: r, n: 0 });
    }
    // Call the same combo on every rep until there isn't time for another one.
    const repMs = combo.items.length * MS_PER_STRIKE;
    let c = start + 1200;
    let rep = 1;
    while (c + Math.min(repMs, 1500) < end) {
      events.push({ type: 'callout', at: c, round: r, comboId: combo.id, index: index++, rep: rep++ });
      c += repMs + gapMs(config, rand);
    }
    for (let n = 3; n >= 1; n--) if (workMs > n * 1000 + 1000) events.push({ type: 'ending', at: end - n * 1000, round: r, n });
    events.push({ type: 'round-end', at: end, round: r });
    t = end;
    const next = blocks[i + 1];
    if (next && restMs > 0) {
      segments.push({ kind: 'rest', round: r, start: t, end: t + restMs, comboId: next.id });
      events.push({ type: 'next', at: t + Math.min(1500, restMs / 2), round: r + 1, comboId: next.id });
      t += restMs;
    }
  });
  t = addFinisher(config, segments, events, t);
  events.push({ type: 'done', at: t });
  events.sort((a, b) => a.at - b.at);
  return { total: t, segments, events };
}

/** Add the config's finisher from time t: a rest announcing it, then its sets. Returns the new end time. */
function addFinisher(config: SessionConfig, segments: Segment[], events: SessionEvent[], t: number): number {
  const fin = config.finisher;
  const f = finisherSpec(fin);
  if (!fin || !f) return t;
  const { comboId } = fin;
  const leadMs = FINISHER_LEAD_SEC * 1000;
  const workMs = f.workSec * 1000;
  const restMs = f.restSec * 1000;
  segments.push({ kind: 'rest', round: 0, start: t, end: t + leadMs, comboId, finisher: true });
  events.push({ type: 'finisher-next', at: t + 1500, comboId });
  t += leadMs;
  for (let set = 1; set <= f.sets; set++) {
    const start = t;
    const end = t + workMs;
    // "3, 2, 1, Go!" into every set, clear of what's said as the rest starts.
    const pauseMs = set === 1 ? leadMs : restMs;
    for (let n = 3; n >= 1; n--) {
      const at = start - n * 1000;
      if (at >= start - pauseMs + COUNT_CLEAR_MS) events.push({ type: 'count', at, round: set, n, finisher: true });
    }
    events.push({ type: 'count', at: start, round: set, n: 0, finisher: true });
    segments.push({ kind: 'finisher', round: set, start, end, comboId, finisher: true });
    events.push({ type: 'finisher-start', at: start, set });
    for (let n = 3; n >= 1; n--) if (workMs > n * 1000 + 1000) events.push({ type: 'ending', at: end - n * 1000, round: set, n });
    events.push({ type: 'finisher-end', at: end, set, last: set === f.sets });
    t = end;
    if (set < f.sets && restMs > 0) {
      segments.push({ kind: 'rest', round: set, start: t, end: t + restMs, comboId, finisher: true });
      t += restMs;
    }
  }
  return t;
}

export function buildPlan(config: SessionConfig, pool: PlanCombo[], seed = Date.now()): Plan {
  const rand = mulberry32(seed);
  if (config.mode === 'drill') return buildDrillPlan(config, pool, rand);
  const segments: Segment[] = [];
  const events: SessionEvent[] = [];
  const roundMs = Math.max(5, config.roundSec) * 1000;
  const restMs = Math.max(0, config.restSec) * 1000;
  const freeMs = Math.min(Math.max(0, config.freestyleSec) * 1000, roundMs);
  const minGap = Math.max(0.5, Math.min(config.minGap, config.maxGap)) * 1000;
  const maxGap = Math.max(minGap, config.maxGap * 1000);

  let t = 0;
  if (config.prepSec > 0) {
    segments.push({ kind: 'prep', round: 1, start: 0, end: config.prepSec * 1000 });
    t = config.prepSec * 1000;
  }

  let seq = 0;
  let lastPick = -1;
  const pick = () => {
    if (config.order === 'sequential') return seq++ % pool.length;
    if (pool.length === 1) return 0;
    let i = Math.floor(rand() * pool.length);
    if (i === lastPick) i = (i + 1 + Math.floor(rand() * (pool.length - 1))) % pool.length; // avoid repeats
    lastPick = i;
    return i;
  };

  let index = 0;
  for (let r = 1; r <= Math.max(1, config.rounds); r++) {
    const start = t;
    const end = t + roundMs;
    segments.push({ kind: 'round', round: r, start, end });
    events.push({ type: 'round-start', at: start, round: r });
    // As in a drill: "3, 2, 1" into the round in the last seconds of the get-ready / rest (clear of what's
    // said as it starts), then the round is called as it begins.
    const pauseMs = r === 1 ? config.prepSec * 1000 : restMs;
    if (pauseMs > 0) {
      for (let n = 3; n >= 1; n--) {
        const at = start - n * 1000;
        if (at >= start - pauseMs + COUNT_CLEAR_MS) events.push({ type: 'count', at, round: r, n });
      }
      events.push({ type: 'count', at: start, round: r, n: 0 });
    }

    const calloutEnd = end - freeMs - 1500;
    let c = start + 1500;
    while (pool.length > 0 && c < calloutEnd) {
      const combo = pool[pick()];
      events.push({ type: 'callout', at: c, round: r, comboId: combo.id, index: index++ });
      c += combo.items.length * MS_PER_STRIKE + minGap + rand() * (maxGap - minGap);
    }
    if (freeMs > 0 && freeMs < roundMs) events.push({ type: 'freestyle', at: end - freeMs, round: r });
    if (roundMs >= 20000) events.push({ type: 'warning', at: end - WARNING_SEC * 1000, round: r });
    // Last 3 seconds: a short ding each second, as in a drill.
    for (let n = 3; n >= 1; n--) if (roundMs > n * 1000 + 1000) events.push({ type: 'ending', at: end - n * 1000, round: r, n });
    events.push({ type: 'round-end', at: end, round: r });
    t = end;

    if (r < config.rounds && restMs > 0) {
      segments.push({ kind: 'rest', round: r, start: t, end: t + restMs });
      t += restMs;
    }
  }
  t = addFinisher(config, segments, events, t);
  events.push({ type: 'done', at: t });
  events.sort((a, b) => a.at - b.at);
  return { total: t, segments, events };
}

export interface SessionState {
  done: boolean;
  segment: Segment | null;
  remaining: number; // ms left in segment
  elapsed: number; // ms into segment
}

export function stateAt(plan: Plan, t: number): SessionState {
  if (t >= plan.total) return { done: true, segment: null, remaining: 0, elapsed: 0 };
  const seg = plan.segments.find((s) => t >= s.start && t < s.end) ?? plan.segments[plan.segments.length - 1];
  return { done: false, segment: seg, remaining: seg.end - t, elapsed: t - seg.start };
}

/** How far through a drill's combos we are: how many are done, and that plus the share of the current one. */
export function drillProgress(plan: Plan, t: number): { total: number; completed: number; progress: number; label: string } {
  const work = plan.segments.filter((s) => s.kind === 'round');
  const total = work.length;
  const completed = work.filter((s) => s.end <= t).length;
  const now = work.find((s) => t >= s.start && t < s.end);
  const progress = completed + (now ? (t - now.start) / (now.end - now.start) : 0);
  // While drilling: how many come after this one. Otherwise: how many are still to do.
  const left = total - completed - (now ? 1 : 0);
  const label = total <= 1 || completed === total ? '' : now ? (left ? `${left} left` : 'Last combo') : `${left} to go`;
  return { total, completed, progress, label };
}

/** Events with t0 < at <= t1. */
export const eventsBetween = (plan: Plan, t0: number, t1: number) => plan.events.filter((e) => e.at > t0 && e.at <= t1);

export const formatClock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
