import { GUARD, withGuard, type PartialPose, type Pose } from './pose';

export interface MotionKey {
  pose: PartialPose;
  /** Time to reach this pose from the previous one, ms. */
  ms: number;
}

/**
 * The pose a fraction `u` (0..1) of the way into step `i` of a sequence that starts from the guard.
 *
 * Poses are joined by a smooth curve (monotone cubic Hermite) instead of stopping at every step: the body flows
 * through in-between steps (a load, a chamber) and only comes to rest where a joint turns back (the strike landing,
 * the return to guard). Never overshoots a step's pose, and always passes exactly through it.
 */
export function pathPose(keys: MotionKey[], i: number, u: number): Pose {
  const n = keys.length;
  const P = (j: number): Pose => (j < 0 ? GUARD : withGuard(keys[Math.min(j, n - 1)].pose));
  // Time each pose is reached (the guard at -1 is at 0).
  const T = (j: number): number => {
    let t = 0;
    for (let k = 0; k <= Math.min(j, n - 1); k++) t += Math.max(1, keys[k].ms);
    return t;
  };
  const a = P(i - 1);
  const b = P(i);
  const d = Math.max(1, keys[i].ms);
  const ta = tangents(P, T, i - 1, n);
  const tb = tangents(P, T, i, n);
  const s = Math.min(1, Math.max(0, u));
  const s2 = s * s;
  const s3 = s2 * s;
  const h00 = 2 * s3 - 3 * s2 + 1;
  const h10 = s3 - 2 * s2 + s;
  const h01 = -2 * s3 + 3 * s2;
  const h11 = s3 - s2;
  const out = {} as Pose;
  (Object.keys(a) as (keyof Pose)[]).forEach((k) => {
    out[k] = h00 * a[k] + h10 * d * ta[k] + h01 * b[k] + h11 * d * tb[k];
  });
  return out;
}

/** Rate of change of every joint as the body passes pose j (per ms). Zero at the start, the end and turning points. */
function tangents(P: (j: number) => Pose, T: (j: number) => number, j: number, n: number): Pose {
  const p = P(j);
  const out = {} as Pose;
  const keys = Object.keys(p) as (keyof Pose)[];
  if (j < 0 || j >= n - 1) {
    keys.forEach((k) => (out[k] = 0));
    return out;
  }
  const prev = P(j - 1);
  const next = P(j + 1);
  const dt0 = Math.max(1, T(j) - T(j - 1));
  const dt1 = Math.max(1, T(j + 1) - T(j));
  keys.forEach((k) => {
    const s0 = (p[k] - prev[k]) / dt0;
    const s1 = (next[k] - p[k]) / dt1;
    if (s0 * s1 <= 0) {
      out[k] = 0; // the joint turns back here (or holds): come to rest on the pose
      return;
    }
    // Average slope, limited so the curve can't overshoot either neighbouring pose (Fritsch–Carlson).
    const m = (s0 * dt1 + s1 * dt0) / (dt0 + dt1);
    const lim = 3 * Math.min(Math.abs(s0), Math.abs(s1));
    out[k] = Math.sign(m) * Math.min(Math.abs(m), lim);
  });
  return out;
}
