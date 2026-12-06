import type { ActivityId, EnduranceSession, Pace } from '../data/endurance';
import { ACTIVITIES } from '../data/endurance';
import { mulberry32 } from './sessionEngine';

/**
 * An endurance session as a timeline (pure, like sessionEngine): get ready, then work and rest blocks,
 * with pace changes, check-ins and (shadowboxing) combo calls as timed events.
 */
export interface EnduranceSegment {
  kind: 'prep' | 'work' | 'rest';
  start: number; // ms
  end: number; // ms
  /** Work blocks: 1-based number among the work blocks; prep/rest: the work block coming up. */
  round: number;
  activity?: ActivityId;
  /** Work blocks: pace changes, at absolute ms. */
  pace?: { at: number; pace: Pace }[];
}

export type EnduranceEvent =
  | { type: 'pace'; at: number; pace: Pace }
  | { type: 'checkin'; at: number; minutes: number }
  | { type: 'last-minute'; at: number }
  | { type: 'call'; at: number; comboId: string };

export interface EndurancePlan {
  total: number;
  segments: EnduranceSegment[];
  events: EnduranceEvent[];
  /** Work blocks in the session. */
  workCount: number;
  /** Total work time, ms. */
  workMs: number;
}

export const ENDURANCE_PREP_SEC = 10;
/** Seconds between combo calls while shadowboxing, by pace. */
const CALL_GAP: Record<Pace, [number, number]> = { easy: [10, 14], moderate: [7, 10], hard: [4, 6] };

export function buildEndurancePlan(session: EnduranceSession, poolIds: string[], seed = 1, prepSec = ENDURANCE_PREP_SEC): EndurancePlan {
  const rand = mulberry32(seed);
  const segments: EnduranceSegment[] = [];
  const events: EnduranceEvent[] = [];
  let t = 0;
  let round = 0;
  const firstWork = session.blocks.find((b) => b.kind === 'work');
  if (prepSec > 0) {
    segments.push({ kind: 'prep', start: 0, end: prepSec * 1000, round: 1, ...(firstWork?.kind === 'work' ? { activity: firstWork.activity } : {}) });
    t = prepSec * 1000;
  }
  for (const b of session.blocks) {
    const start = t;
    const end = t + b.sec * 1000;
    t = end;
    if (b.kind === 'rest') {
      segments.push({ kind: 'rest', start, end, round: round + 1 });
      continue;
    }
    round++;
    const pace = b.pace.map((p) => ({ at: start + p.at * 1000, pace: p.pace }));
    segments.push({ kind: 'work', start, end, round, activity: b.activity, pace });
    for (const p of pace) if (p.at > start) events.push({ type: 'pace', at: p.at, pace: p.pace });
    // Check-ins every 5 minutes (not right at the end, nor on top of a pace change).
    for (let m = 5; start + m * 60_000 < end - 30_000; m += 5) {
      const at = start + m * 60_000;
      if (!pace.some((p) => Math.abs(p.at - at) < 10_000)) events.push({ type: 'checkin', at, minutes: m });
    }
    if (b.sec >= 180) events.push({ type: 'last-minute', at: end - 60_000 });
    // Combo calls while shadowboxing, closer together the harder the pace.
    if (ACTIVITIES[b.activity].calls && poolIds.length) {
      const paceAt = (ms: number) => [...pace].reverse().find((p) => p.at <= ms)?.pace ?? 'moderate';
      for (let c = start + 5000; c < end - 4000; ) {
        events.push({ type: 'call', at: c, comboId: poolIds[Math.floor(rand() * poolIds.length)] });
        const [lo, hi] = CALL_GAP[paceAt(c)];
        c += (lo + rand() * (hi - lo)) * 1000;
      }
    }
  }
  events.sort((a, b) => a.at - b.at);
  const work = segments.filter((s) => s.kind === 'work');
  return { total: t, segments, events, workCount: work.length, workMs: work.reduce((a, s) => a + s.end - s.start, 0) };
}

/** Where the session is at `t` ms: the segment's index (-1 once finished) and the time left in it. */
export function enduranceAt(plan: EndurancePlan, t: number): { index: number; segment: EnduranceSegment | null; remaining: number } {
  const index = plan.segments.findIndex((s) => t < s.end);
  if (index < 0) return { index: -1, segment: null, remaining: 0 };
  const segment = plan.segments[index];
  return { index, segment, remaining: segment.end - Math.max(t, segment.start) };
}

/** The pace at `t` within a work segment. */
export const paceAt = (seg: EnduranceSegment, t: number): Pace => [...(seg.pace ?? [])].reverse().find((p) => p.at <= t)?.pace ?? 'moderate';

/** Events in (from, to]. */
export const enduranceEventsBetween = (plan: EndurancePlan, from: number, to: number) => plan.events.filter((e) => e.at > from && e.at <= to);

/** Work blocks finished by `t`. */
export const blocksDone = (plan: EndurancePlan, t: number) => plan.segments.filter((s) => s.kind === 'work' && s.end <= t).length;

/** Work time done by `t`, ms. */
export const workDone = (plan: EndurancePlan, t: number) =>
  plan.segments.filter((s) => s.kind === 'work').reduce((a, s) => a + Math.min(s.end - s.start, Math.max(0, t - s.start)), 0);

/** Progress in work blocks, counting the part of the current one done (e.g. 2.4). */
export function enduranceProgress(plan: EndurancePlan, t: number): number {
  const done = blocksDone(plan, t);
  const cur = plan.segments.find((s) => s.kind === 'work' && s.round === done + 1);
  if (!cur) return done;
  return done + Math.min(1, Math.max(0, (t - cur.start) / (cur.end - cur.start)));
}

/** Total length in seconds. */
export const enduranceSeconds = (s: EnduranceSession) => s.blocks.reduce((a, b) => a + b.sec, 0) + ENDURANCE_PREP_SEC;
