import type { Routine } from '../data/mobility';
import { expandParts, type EndurancePart, type EnduranceSession, type Pace } from '../data/endurance';

/**
 * Your own times for the preset Mobility routines and Endurance sessions; 0 skips it.
 *  - Mobility: per routine, seconds by stretch id, so a time stays with its stretch if the routine is reordered.
 *    Only times that differ from the routine's own are kept.
 *  - Endurance: the numbers of the session's parts, in order: a block's seconds, or for repeated rounds the
 *    number of rounds, then the seconds of each round and of the rest between (see sessionDefaults).
 */

/** Your times for one routine: stretch id -> seconds. */
export type RoutineTimes = Record<string, number>;

const okSec = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;

/**
 * Read saved routine times. Also takes the old format (one number per stretch in the routine's order), which
 * still fits only if the routine has the same number of stretches.
 */
export function readRoutineTimes(r: Routine, v: unknown): RoutineTimes {
  if (Array.isArray(v)) {
    if (v.length !== r.items.length || !v.every(okSec)) return {};
    return toRoutineTimes(r, v.map((n) => Math.round(n)));
  }
  if (!v || typeof v !== 'object') return {};
  const ids = new Set(r.items.map((it) => it.stretchId));
  return Object.fromEntries(
    Object.entries(v as Record<string, unknown>)
      .filter((e): e is [string, number] => ids.has(e[0]) && okSec(e[1]))
      .map(([k, n]) => [k, Math.round(n)]),
  );
}

/** Times in the routine's order (for the editor): yours where set, otherwise the routine's own. */
export const routineTimesList = (r: Routine, saved: RoutineTimes) => r.items.map((it) => saved[it.stretchId] ?? it.sec);

/** The editor's list back to saved times: only the ones that differ from the routine's own. */
export const toRoutineTimes = (r: Routine, times: number[]): RoutineTimes =>
  Object.fromEntries(r.items.flatMap((it, i) => (times[i] !== undefined && times[i] !== it.sec ? [[it.stretchId, times[i]]] : [])));

/** One tap of + or −: 5 s steps up to a minute, 15 s up to 5 minutes, then whole minutes. Never below 0. */
export function stepSeconds(sec: number, dir: 1 | -1): number {
  const step = dir > 0 ? (sec < 60 ? 5 : sec < 300 ? 15 : 60) : sec <= 60 ? 5 : sec <= 300 ? 15 : 60;
  const next = dir > 0 ? Math.floor(sec / step) * step + step : Math.ceil(sec / step) * step - step;
  return Math.max(0, next);
}

/** Always m:ss: "0:45", "2:30", "5:00". */
export const fmtSec = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

/** The default times of a routine / session. */
export const routineDefaults = (r: Routine) => r.items.map((it) => it.sec);
export const sessionDefaults = (s: EnduranceSession) =>
  (s.parts ?? s.blocks).flatMap((p) => (p.kind === 'rounds' ? [p.rounds, p.work, p.rest] : [p.sec]));

/** Saved times, if they still fit (the routine may have changed since). */
const fit = (times: number[] | undefined, n: number) => (times && times.length === n ? times : undefined);

/** The routine as you've set it: your times, and stretches set to 0 left out. */
export function withRoutineTimes(r: Routine, saved?: unknown): Routine {
  const t = readRoutineTimes(r, saved);
  if (!Object.keys(t).length) return r;
  return { ...r, items: r.items.map((it) => ({ ...it, sec: t[it.stretchId] ?? it.sec })).filter((it) => it.sec > 0) };
}

/**
 * The session as you've set it: your times (pace changes move with the block's length), blocks set to 0
 * left out, and no rest left at the start, at the end or next to another rest.
 */
export function withSessionTimes(s: EnduranceSession, times?: number[]): EnduranceSession {
  const t = fit(times, sessionDefaults(s).length);
  if (!t) return s;
  const scale = (pace: { at: number; pace: Pace }[], from: number, to: number) => {
    const k = from > 0 ? to / from : 1;
    return pace.map((p) => ({ ...p, at: Math.round(p.at * k) }));
  };
  let i = 0;
  const parts: EndurancePart[] = (s.parts ?? s.blocks).map((p) => {
    if (p.kind === 'rounds') {
      const [rounds, work, rest] = [t[i++], t[i++], t[i++]];
      return { ...p, rounds, work, rest, pace: scale(p.pace, p.work, work) };
    }
    const sec = t[i++];
    return p.kind === 'rest' ? { ...p, sec } : { ...p, sec, pace: scale(p.pace, p.sec, sec) };
  });
  const blocks = expandParts(parts).filter((b) => b.sec > 0);
  const out: typeof blocks = [];
  for (const b of blocks) {
    if (b.kind === 'rest' && (!out.length || out[out.length - 1].kind === 'rest')) continue;
    out.push(b);
  }
  while (out.length && out[out.length - 1].kind === 'rest') out.pop();
  return { ...s, parts, blocks: out };
}

/** Whether your times differ from the defaults. */
export const isCustom = (times: number[] | undefined, defaults: number[]) => !!fit(times, defaults.length) && times!.some((x, i) => x !== defaults[i]);
