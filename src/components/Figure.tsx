import {
  GUARD,
  LIMB,
  solve,
  withGuard,
  type Point,
  type Pose,
  type Skeleton,
} from "../lib/pose";
import { pathPose } from "../lib/motion";
import { useAnimation, type AnimationProps } from "../lib/useAnimatedPose";
import type { Phase, TrailPoint } from "../data/techniques";

export interface FigureProps extends AnimationProps {
  mirror?: boolean;
  className?: string;
  label?: string;
  /** Rest the body's lowest point on the ground, not just the feet (floor stretches). */
  groundAll?: boolean;
}

/** Drawn head radius: bigger than the skeleton's, for the bold cartoon look. */
const HEAD_R = 16;

/** 2D side-view stick fighter (SVG): thick rounded limbs, big gloves, a swoosh behind every strike. */
export default function Figure({
  mirror = false,
  className,
  label,
  groundAll,
  ...anim
}: FigureProps) {
  const frame = useAnimation(anim);
  const current = frame.pose;
  const s = solve(current, groundAll);
  const line = (a: Point, b: Point) => `M${a.x},${a.y} L${b.x},${b.y}`;
  // The standing foot's pivot is part of the solved pose (see solve).
  const f = current.facing;
  // Halfway through a spin (back turned, then facing the other way) the rear side is the one nearest the
  // viewer, so it is drawn in front, in the near side's colours.
  const turned = f < 0;
  const near = turned ? s.rear : s.lead;
  const far = turned ? s.lead : s.rear;
  const limb = (a: Point, b: Point, c: Point) =>
    `M${a.x},${a.y} L${b.x},${b.y} L${c.x},${c.y}`;

  // The head is drawn bigger than the skeleton's, so push it out along the neck to keep the neck showing.
  const nx = s.head.x - s.shoulder.x;
  const ny = s.head.y - s.shoulder.y;
  const nl = Math.hypot(nx, ny) || 1;
  const reach = nl + HEAD_R - LIMB.head;
  const head = {
    x: s.shoulder.x + (nx / nl) * reach,
    y: s.shoulder.y + (ny / nl) * reach,
  };
  // Floor stretches rest the lowest point on the ground; the bigger head must not sink below it.
  const lift = groundAll ? Math.max(0, head.y + HEAD_R) : 0;

  // The shorts: the body is red from the waist down, and a leg of the shorts covers each thigh to mid-thigh.
  const along = (a: Point, b: Point, t: number): Point => ({
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  });
  const waist = along(s.hip, s.shoulder, 0.3);
  // As the hips turn over on a roundhouse the chest opens toward (or away from) the viewer, so the torso
  // looks wider.
  // A rear-hand strike (cross, rear hook, rear uppercut) pivots on the rear heel and turns the hips and
  // chest the same way, a little less.
  const open = Math.min(
    1,
    Math.max(
      Math.abs(current.turn ?? 0),
      0.7 * Math.max(0, current.heel ?? 0),
      Math.abs(current.twist ?? 0),
    ),
  );
  const torsoW = 17 + 10 * open;

  const pivot = pivotTrail(
    anim.phases,
    frame.index,
    frame.t,
    s,
    anim.playing !== false,
  );
  const swoosh = strikeTrail(
    anim.phases,
    frame.index,
    frame.t,
    groundAll,
    anim.playing !== false,
  );

  const glove = (hand: Point, elbow: Point, rear: boolean) => {
    const a = (Math.atan2(hand.y - elbow.y, hand.x - elbow.x) * 180) / Math.PI;
    return (
      <g
        transform={`translate(${hand.x},${hand.y}) rotate(${a})`}
        className={rear ? "fig-glove fig-glove-rear" : "fig-glove"}
      >
        <rect x={-7} y={-6.5} width={8} height={13} rx={3} />
        <ellipse cx={5} cy={0} rx={10.5} ry={9.5} />
        <ellipse cx={1.5} cy={-7.5} rx={5.5} ry={3.6} className="fig-thumb" />
      </g>
    );
  };

  const tilt = current.torso * 0.5 + (current.neck ?? 0);

  // Eyes show which way the head turns with the body. Side on, and on a small pivot (cross, rear hook,
  // knee, lead uppercut), one eye. Only a wide pivot changes that: when the hips turn over on a rear-leg kick
  // the face opens toward the viewer and both eyes show; on a wide inward pivot (lead hook, switch kick) it
  // turns away and none show. With the back turned (spins) there are none.
  const turnNow = current.turn ?? 0;
  const yaw =
    Math.max(-0.8, Math.min(1.2, turnNow)) * 45 +
    (turnNow < 0 ? 0 : Math.max(0, current.heel ?? 0) * 18) +
    (current.twist ?? 0) * 45;
  // Half the angle between the eyes: a turn wider than this (about 30 degrees) either way brings the far eye
  // into view or hides the near one.
  const EYE_SPREAD = 33;
  // The near eye's shape narrows as it turns away; the far eye (only seen with both showing) has the same
  // shape, very slightly smaller.
  const nearDepth = Math.max(0, Math.sin(((yaw + EYE_SPREAD) * Math.PI) / 180));
  const eyeRx = 2.4 * (0.35 + 0.65 * nearDepth);
  const eyes = [EYE_SPREAD, -EYE_SPREAD].flatMap((spread, i) => {
    const a = ((yaw + spread) * Math.PI) / 180; // 0 = straight ahead, 90 = toward the viewer
    const depth = Math.sin(a);
    if (depth < -0.05 || f < 0.2) return [];
    const k = i === 1 ? 0.9 : 1;
    return [
      <ellipse
        key={i}
        cx={head.x + HEAD_R * 0.62 * Math.cos(a)}
        cy={head.y + HEAD_R * 0.08}
        rx={eyeRx * k}
        ry={2.8 * k}
        className="fig-eye"
        style={{ opacity: Math.min(1, (f - 0.2) * 3) }}
      />,
    ];
  });

  return (
    <svg
      className={`figure ${className ?? ""}`}
      viewBox="-118 -186 266 196"
      role="img"
      aria-label={label ?? "Animated fighter demonstrating the technique"}
    >
      <line x1={-118} y1={0} x2={148} y2={0} className="fig-ground" />
      {/* The skeleton is solved facing right with the lead side drawn nearest the viewer. A figure
          facing right shows its RIGHT side, so unflipped = southpaw. Orthodox (lead = left) faces left. */}
      <g
        transform={
          mirror ? undefined : "translate(15,0) scale(-1,1) translate(-15,0)"
        }
      >
        <g transform={`translate(0,${-lift})`}>
          <g
            transform={`translate(${s.hip.x},0) scale(${Math.abs(f) < 0.15 ? 0.15 * Math.sign(f || 1) : f},1) translate(${-s.hip.x},0)`}
          >
            {/* rear side (far from viewer) */}
            <path
              d={limb(s.hip, far.knee, far.ankle)}
              className="fig-limb fig-rear fig-leg"
            />
            <path
              d={line(far.ankle, far.toe)}
              className="fig-limb fig-rear fig-foot"
            />
            <path
              d={line(s.hip, along(s.hip, far.knee, 0.6))}
              className="fig-shorts-leg"
            />
            <path
              d={limb(s.shoulder, far.elbow, far.hand)}
              className="fig-limb fig-rear fig-arm"
            />
            {glove(far.hand, far.elbow, true)}

            {/* A pivot to the outside sweeps round the back of the hips, behind the body. */}
            {pivot && pivot.behind && (
              <Swoosh pts={pivot.pts} alpha={pivot.alpha} size={0.6} />
            )}
            {/* body */}
            <path
              d={line(s.hip, s.shoulder)}
              className="fig-limb fig-torso"
              style={{ strokeWidth: torsoW }}
            />
            <path d={line(s.shoulder, head)} className="fig-limb fig-neck" />
            {/* The shorts: the body is red from the waist down, including the rounded end at the hip. */}
            <path
              d={line(s.hip, waist)}
              className="fig-waist"
              style={{ strokeWidth: torsoW }}
            />
            <circle cx={head.x} cy={head.y} r={HEAD_R} className="fig-head" />
            <g transform={`rotate(${tilt} ${head.x} ${head.y})`}>{eyes}</g>

            {/* lead side (near viewer) */}
            <path
              d={limb(s.hip, near.knee, near.ankle)}
              className="fig-limb fig-lead fig-leg"
            />
            <path
              d={line(near.ankle, near.toe)}
              className="fig-limb fig-lead fig-foot"
            />
            <path
              d={line(s.hip, along(s.hip, near.knee, 0.6))}
              className="fig-shorts-leg"
            />
            {/* Round the shorts over the hip joint (the legs' rounded tops stay hidden under it). */}
            <circle
              cx={s.hip.x}
              cy={s.hip.y}
              r={Math.max(torsoW, 19) / 2}
              className="fig-hips"
            />
            <path
              d={limb(s.shoulder, near.elbow, near.hand)}
              className="fig-limb fig-lead fig-arm"
            />
            {glove(near.hand, near.elbow, false)}

            {/* On top: a straight punch's path runs along the arm, so behind it the swoosh would be hidden. */}
            {swoosh && <Swoosh pts={swoosh.pts} alpha={swoosh.alpha} />}
            {pivot && !pivot.behind && (
              <Swoosh pts={pivot.pts} alpha={pivot.alpha} size={0.6} />
            )}
          </g>
        </g>
      </g>
    </svg>
  );
}

const pointOf = (s: Skeleton, k: TrailPoint): Point => {
  const side = k[0] === "l" ? s.lead : s.rear;
  return k[1] === "h"
    ? side.hand
    : k[1] === "e"
      ? side.elbow
      : k[1] === "k"
        ? side.knee
        : side.ankle;
};

/** How far a pose turns the hips and chest (0 side on .. 1 a full roundhouse turn). */
const pivotOf = (p: Pose) =>
  Math.min(
    1,
    Math.max(
      Math.abs(p.turn ?? 0),
      0.7 * Math.max(0, p.heel ?? 0),
      Math.abs(p.twist ?? 0),
    ),
  );

/** Which way a pose turns the body: 1 outward (chest toward the viewer), -1 inward (away), 0 side on. */
const pivotSide = (p: Pose): number => {
  if (Math.abs(p.turn ?? 0) > 0.01) return Math.sign(p.turn);
  if (Math.abs(p.twist ?? 0) > 0.01) return Math.sign(p.twist);
  return (p.heel ?? 0) > 0 ? 1 : 0;
};

/**
 * The body's pivot, drawn like a strike's swoosh: a flat arc around the waist sweeping from the back of the
 * hips toward the target while a phase turns the body. It fades in the phase after, like a strike's
 * swoosh; small weight shifts don't count. Two kinds: a pivot to the outside (the chest opens toward the
 * viewer: cross, rear hook, rear kicks, knees) sweeps round the back of the hips, behind the body; a pivot
 * to the inside (the chest turns away: lead hook, lead uppercut, switch kick) sweeps across the front of the
 * hips, in front of the body.
 */
function pivotTrail(
  phases: Phase[] | undefined,
  index: number,
  t: number,
  s: Skeleton,
  playing: boolean,
): { pts: Point[]; alpha: number; behind: boolean } | null {
  if (!phases || index < 0 || index >= phases.length) return null;
  const pose = (j: number): Pose => (j < 0 ? GUARD : withGuard(phases[j].pose));
  const pivots = (j: number) =>
    j >= 0 &&
    pivotOf(pose(j)) >= 0.5 &&
    pivotOf(pose(j)) - pivotOf(pose(j - 1)) >= 0.15;
  let upTo: number;
  let alpha = 1;
  let at = index;
  if (pivots(index)) {
    // A pivot carried on from the phase before (a kick's hip turn, then the swing) keeps the whole arc.
    upTo = pivots(index - 1) ? 1 : t;
  } else if (playing && pivots(index - 1)) {
    upTo = 1;
    alpha = 1 - t;
    at = index - 1;
    if (alpha <= 0.02) return null;
  } else return null;
  const inside = pivotSide(pose(at)) < 0;
  // As the hips turn out (rear hip driving forward) the far side of the waist travels toward the target,
  // so that pivot's swoosh runs round the back; turning in, the near side does, so it runs across the front.
  // A roundhouse kick turns the whole hip over: its ring sits lower, at the hips, and is a little bigger.
  const kick = Math.abs(pose(at).turn ?? 0) > 0.01;
  // Kicks keep their ring across the front of the hips, where it shows clearly: a switch kick sweeps it from
  // the back of the hips to the front, a rear-leg kick the other way round, from the front to the back.
  const behind = !inside && !kick;
  const reversed = kick && !inside;
  // The ring wraps the waist square to the torso, so it tilts as the body leans (kicks lean back a lot).
  // Facing right in the solved frame: 180 degrees is the back of the hips, 0 the front; 90 the near side
  // (lower on screen) and 270 the far side (higher, behind the body).
  const up = { x: s.shoulder.x - s.hip.x, y: s.shoulder.y - s.hip.y };
  const len = Math.hypot(up.x, up.y) || 1;
  const along = { x: up.x / len, y: up.y / len }; // toward the shoulders
  const across = { x: -along.y, y: along.x }; // toward the front, square to the torso
  const k = kick ? 0.1 : 0.22;
  const c = { x: s.hip.x + up.x * k, y: s.hip.y + up.y * k };
  // Smaller than a strike's swoosh: the hips are a supporting move, the strike is the star.
  const rx = kick ? 22 : 19;
  const ry = kick ? 7 : 6;
  const sweep = 150 * Math.min(1, upTo * 1.15);
  const start = reversed ? -10 : 190;
  const dir = behind || reversed ? 1 : -1;
  const at2 = (deg: number): Point => {
    const r = (deg * Math.PI) / 180;
    const u = rx * Math.cos(r);
    const v = ry * Math.sin(r); // + is the near side, below the waist line
    return {
      x: c.x + across.x * u - along.x * v,
      y: c.y + across.y * u - along.y * v,
    };
  };
  const pts: Point[] = [];
  for (let d = 0; d <= sweep; d += 7.5) pts.push(at2(start + dir * d));
  pts.push(at2(start + dir * sweep));
  return pts.length > 1 ? { pts, alpha, behind } : null;
}

/**
 * The path of the striking point for the phase being shown: sampled along the same eased poses the animation
 * moves through, up to how far the strike has got. It fades out while the fighter returns to guard.
 */
function strikeTrail(
  phases: Phase[] | undefined,
  index: number,
  t: number,
  groundAll: boolean | undefined,
  playing: boolean,
): { pts: Point[]; alpha: number } | null {
  if (!phases || index < 0) return null;
  let i = index;
  let upTo = t;
  let alpha = 1;
  if (!phases[i]?.trail) {
    // The step after a strike: the swoosh fades while the strike comes back.
    if (!playing || i === 0 || !phases[i - 1].trail) return null;
    i -= 1;
    upTo = 1;
    alpha = 1 - t;
    if (alpha <= 0.02) return null;
  }
  const ph = phases[i];
  const key = ph.trail!;
  const first = Math.max(0, i - (ph.trailFrom ?? 1) + 1);
  const at = (p: Pose) => pointOf(solve(p, groundAll), key);
  let pts: Point[] = [];
  if (ph.arc) {
    // A hook or horizontal elbow swings across: seen from the side, a flat arc that sweeps up from beside
    // the chest and curls in onto the target.
    const p = pathPose(phases, i, upTo);
    const s = solve(p, groundAll);
    const end = pointOf(s, key);
    // An elbow thrown backward (a spinning elbow, seen with the back turned) sweeps the other way.
    const dir = end.x < s.shoulder.x ? -1 : 1;
    const cx = s.shoulder.x + (end.x - s.shoulder.x) * 0.15;
    const rx = Math.max(22, (end.x - cx) * dir) * dir;
    const ry = 16;
    const from = 125;
    const to = from * (1 - Math.min(1, upTo * 1.15));
    for (let a = from; a >= to; a -= 7.5) {
      const r = (a * Math.PI) / 180;
      pts.push({ x: cx + rx * Math.cos(r), y: end.y + ry * Math.sin(r) });
    }
    pts.push({
      x: cx + rx * Math.cos((to * Math.PI) / 180),
      y: end.y + ry * Math.sin((to * Math.PI) / 180),
    });
  } else {
    for (let j = first; j <= i; j++) {
      const last = j === i ? upTo : 1;
      for (let n = 0; n <= 10; n++) {
        const u = (n / 10) * last;
        pts.push(at(pathPose(phases, j, u)));
      }
    }
  }
  // Stop short of the glove or foot so the swoosh trails behind it, and keep only the last stretch.
  pts = trimEnd(pts, 12);
  pts = keepLast(pts, 78);
  return pts.length > 1 ? { pts, alpha } : null;
}

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function trimEnd(pts: Point[], by: number): Point[] {
  const out = [...pts];
  let left = by;
  while (out.length > 1 && left > 0) {
    const b = out[out.length - 1];
    const a = out[out.length - 2];
    const d = dist(a, b);
    if (d <= left) {
      out.pop();
      left -= d;
    } else {
      const k = left / d;
      out[out.length - 1] = {
        x: b.x + (a.x - b.x) * k,
        y: b.y + (a.y - b.y) * k,
      };
      left = 0;
    }
  }
  return out;
}

function keepLast(pts: Point[], len: number): Point[] {
  let total = 0;
  for (let i = pts.length - 1; i > 0; i--) {
    total += dist(pts[i], pts[i - 1]);
    if (total >= len) return pts.slice(i - 1);
  }
  return pts;
}

/** A tapered swoosh along the path (thin at the tail, wide at the strike) with two thin speed lines beside it. */
function Swoosh({ pts, alpha, size = 1 }: { pts: Point[]; alpha: number; size?: number }) {
  const n = pts.length;
  const normals = pts.map((_, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const l = dist(a, b) || 1;
    return { x: -(b.y - a.y) / l, y: (b.x - a.x) / l };
  });
  const width = (i: number) => (1 + 6.5 * Math.pow(i / (n - 1), 1.3)) * size;
  const side = (sign: number, w: (i: number) => number) =>
    pts.map((p, i) => ({
      x: p.x + normals[i].x * w(i) * sign,
      y: p.y + normals[i].y * w(i) * sign,
    }));
  const left = side(1, width);
  const right = side(-1, width).reverse();
  const shape =
    [...left, ...right]
      .map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(" ") + " Z";
  const line = (sign: number) => {
    const from = Math.floor(n * 0.35);
    const off = side(sign, (i) => width(i) + 7 * size).slice(from);
    return off
      .map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(" ");
  };
  return (
    <g className="fig-swoosh" style={{ opacity: alpha }}>
      <path d={shape} className="fig-swoosh-body" />
      <path d={line(1)} className="fig-speed" />
      <path d={line(-1)} className="fig-speed" />
    </g>
  );
}

/** Concatenate several techniques' phases into one sequence (for combo previews). */
export function chainPhases(list: Phase[][]): Phase[] {
  const out: Phase[] = [];
  list.forEach((phases, i) => {
    const last = i === list.length - 1;
    phases.forEach((ph, j) => {
      const isReturn =
        j === phases.length - 1 && Object.keys(ph.pose).length === 0;
      // Between strikes, shorten the return-to-guard so combos flow.
      out.push(isReturn && !last ? { ...ph, ms: ph.ms * 0.55 } : ph);
    });
  });
  return out;
}
