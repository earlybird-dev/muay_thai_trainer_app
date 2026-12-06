import { STRETCH_BY_ID, type Routine } from '../data/mobility';

/**
 * A mobility session as a timeline (pure, like sessionEngine): get ready, then each stretch, with a short
 * "switch sides" between the two sides of a one-sided stretch and a short "next up" between stretches.
 */
export type MobilitySegmentKind = 'prep' | 'stretch' | 'switch' | 'next';

export interface MobilitySegment {
  kind: MobilitySegmentKind;
  start: number; // ms
  end: number; // ms
  /** Index into the routine's items: the stretch being done, or the one coming up (prep/next/switch). */
  item: number;
  stretchId: string;
  /** One-sided stretches: which side (stretch), or the side coming up (switch). */
  side?: 'left' | 'right';
}

export interface MobilityPlan {
  total: number;
  segments: MobilitySegment[];
  /** Stretches in the routine. */
  count: number;
}

export const MOBILITY_PREP_SEC = 10;
/** Time to change sides on a one-sided stretch. */
export const SWITCH_SEC = 5;
/** Time to get into the next stretch. */
export const NEXT_SEC = 8;

export function buildMobilityPlan(routine: Routine, prepSec = MOBILITY_PREP_SEC): MobilityPlan {
  const segments: MobilitySegment[] = [];
  let t = 0;
  const add = (kind: MobilitySegmentKind, sec: number, item: number, stretchId: string, side?: 'left' | 'right') => {
    if (sec <= 0) return;
    segments.push({ kind, start: t, end: t + sec * 1000, item, stretchId, ...(side ? { side } : {}) });
    t += sec * 1000;
  };
  routine.items.forEach((it, i) => {
    const s = STRETCH_BY_ID[it.stretchId];
    if (!s) return;
    if (i === 0) add('prep', prepSec, i, s.id, s.perSide ? 'left' : undefined);
    else add('next', NEXT_SEC, i, s.id, s.perSide ? 'left' : undefined);
    if (s.perSide) {
      add('stretch', it.sec, i, s.id, 'left');
      add('switch', SWITCH_SEC, i, s.id, 'right');
      add('stretch', it.sec, i, s.id, 'right');
    } else add('stretch', it.sec, i, s.id);
  });
  return { total: t, segments, count: routine.items.filter((it) => STRETCH_BY_ID[it.stretchId]).length };
}

/** Where the session is at `t` ms: the segment's index (-1 once finished) and the time left in it. */
export function mobilityAt(plan: MobilityPlan, t: number): { index: number; segment: MobilitySegment | null; remaining: number } {
  const index = plan.segments.findIndex((s) => t < s.end);
  if (index < 0) return { index: -1, segment: null, remaining: 0 };
  const segment = plan.segments[index];
  return { index, segment, remaining: segment.end - Math.max(t, segment.start) };
}

/** Stretches fully finished by `t` (a one-sided stretch counts once both sides are done). */
export function stretchesDone(plan: MobilityPlan, t: number): number {
  let done = 0;
  for (let i = 0; i < plan.count; i++) {
    const last = plan.segments.filter((s) => s.kind === 'stretch' && s.item === i).pop();
    if (last && last.end <= t) done++;
  }
  return done;
}

/** Progress through the routine in stretches, counting the part of the current stretch done (e.g. 3.4). */
export function mobilityProgress(plan: MobilityPlan, t: number): number {
  const done = stretchesDone(plan, t);
  const work = plan.segments.filter((s) => s.kind === 'stretch' && s.item === done);
  const total = work.reduce((a, s) => a + (s.end - s.start), 0);
  if (!total) return done;
  const spent = work.reduce((a, s) => a + Math.min(s.end - s.start, Math.max(0, t - s.start)), 0);
  return done + spent / total;
}

/** Total length of a routine in seconds, as it will run. */
export const routineSeconds = (routine: Routine) => Math.round(buildMobilityPlan(routine).total / 1000);

/** "8 min" (rounded to the nearest minute, at least 1). */
export const fmtRoutineLength = (sec: number) => `${Math.max(1, Math.round(sec / 60))} min`;
