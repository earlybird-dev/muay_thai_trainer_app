import type { Routine } from '../data/mobility';
import type { EnduranceSession } from '../data/endurance';

/**
 * Your own times for the preset Mobility routines and Endurance sessions. They're stored as one number of
 * seconds per item/block (in the routine's order); 0 skips it.
 */

/** One tap of + or −: 5 s steps up to a minute, 15 s up to 5 minutes, then whole minutes. Never below 0. */
export function stepSeconds(sec: number, dir: 1 | -1): number {
  const step = dir > 0 ? (sec < 60 ? 5 : sec < 300 ? 15 : 60) : sec <= 60 ? 5 : sec <= 300 ? 15 : 60;
  const next = dir > 0 ? Math.floor(sec / step) * step + step : Math.ceil(sec / step) * step - step;
  return Math.max(0, next);
}

/** "45s", "3 min", "2:30". */
export const fmtSec = (sec: number) =>
  sec < 60 ? `${sec}s` : sec % 60 === 0 ? `${sec / 60} min` : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

/** The default times of a routine / session. */
export const routineDefaults = (r: Routine) => r.items.map((it) => it.sec);
export const sessionDefaults = (s: EnduranceSession) => s.blocks.map((b) => b.sec);

/** Saved times, if they still fit (the routine may have changed since). */
const fit = (times: number[] | undefined, n: number) => (times && times.length === n ? times : undefined);

/** The routine as you've set it: your times, and stretches set to 0 left out. */
export function withRoutineTimes(r: Routine, times?: number[]): Routine {
  const t = fit(times, r.items.length);
  if (!t) return r;
  return { ...r, items: r.items.map((it, i) => ({ ...it, sec: t[i] })).filter((it) => it.sec > 0) };
}

/**
 * The session as you've set it: your times (pace changes move with the block's length), blocks set to 0
 * left out, and no rest left at the start, at the end or next to another rest.
 */
export function withSessionTimes(s: EnduranceSession, times?: number[]): EnduranceSession {
  const t = fit(times, s.blocks.length);
  if (!t) return s;
  const blocks = s.blocks
    .map((b, i) => {
      const sec = t[i];
      if (b.kind === 'rest') return { ...b, sec };
      const k = b.sec > 0 ? sec / b.sec : 1;
      return { ...b, sec, pace: b.pace.map((p) => ({ ...p, at: Math.round(p.at * k) })) };
    })
    .filter((b) => b.sec > 0);
  const out: typeof blocks = [];
  for (const b of blocks) {
    if (b.kind === 'rest' && (!out.length || out[out.length - 1].kind === 'rest')) continue;
    out.push(b);
  }
  while (out.length && out[out.length - 1].kind === 'rest') out.pop();
  return { ...s, blocks: out };
}

/** Whether your times differ from the defaults. */
export const isCustom = (times: number[] | undefined, defaults: number[]) => !!fit(times, defaults.length) && times!.some((x, i) => x !== defaults[i]);
