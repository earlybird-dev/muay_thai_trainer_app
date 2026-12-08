import { LIMB, solve, type Point, type Pose, type Skeleton } from "../lib/pose";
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
  // Roundhouse pivot: the standing foot turns out on the ball, heel toward the target. Seen from the side it
  // foreshortens, then points backward.
  const turn = current.turn ?? 0;
  const pivot = (ankle: Point, toe: Point, on: boolean): [Point, Point] => {
    const a = (Math.min(1, Math.abs(turn)) * (110 * Math.PI)) / 180;
    if (!on || a < 0.01) return [ankle, toe];
    const k = Math.cos(a);
    return [ankle, { x: ankle.x + (toe.x - ankle.x) * k, y: toe.y }];
  };
  const [leadAnkle, leadToe] = pivot(s.lead.ankle, s.lead.toe, turn > 0);
  const [rearAnkle, rearToe] = pivot(s.rear.ankle, s.rear.toe, turn < 0);
  const limb = (a: Point, b: Point, c: Point) =>
    `M${a.x},${a.y} L${b.x},${b.y} L${c.x},${c.y}`;
  const f = current.facing;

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

  // Shorts: a waistband over the hip and a leg on each thigh.
  const along = (a: Point, b: Point, t: number): Point => ({
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  });
  const waist = along(s.hip, s.shoulder, 0.16);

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
  const bandY = head.y - HEAD_R * 0.38;
  const bandW = HEAD_R * 0.93;

  // Eyes show which way the head faces. Side on, only the near eye shows, near the front of the head. As the
  // hips turn over on a rear-leg kick the chest and face open toward the viewer (both eyes, moving to the
  // middle of the head); on a lead-leg kick they turn away. With the back turned (spins) there are none.
  const yaw =
    Math.max(-0.55, Math.min(1.2, current.turn ?? 0)) * 45 +
    (current.heel ?? 0) * 12;
  // The headband's knot sits at the back of the head: side on it is at the back edge with the tails flying
  // out; as the face turns toward the viewer the knot swings round behind the head, so the tails come from
  // behind it.
  const yawRad = (yaw * Math.PI) / 180;
  const knotX = head.x - bandW * Math.cos(yawRad);
  const knotBehind = Math.sin(yawRad) > 0.12;
  // Where the visible band starts: the back edge side on, moving toward the middle of the head as it turns.
  const bandStart =
    head.x - bandW * Math.max(0.2, Math.cos(Math.max(0, yawRad) * 1.6));
  const tails = (
    <path
      d={
        knotBehind
          ? `M${knotX},${bandY} q-11,-9 -22,-6 M${knotX},${bandY} q-10,1 -19,7`
          : `M${knotX},${bandY} q-6,-3 -12,2 M${knotX},${bandY} q-5,5 -9,11`
      }
      className="fig-band-tail"
    />
  );
  const eyes = [35, -35].flatMap((spread, i) => {
    const a = ((yaw + spread) * Math.PI) / 180; // 0 = straight ahead, 90 = toward the viewer
    const depth = Math.sin(a);
    if (depth < -0.05 || f < 0.2) return [];
    return [
      <ellipse
        key={i}
        cx={head.x + HEAD_R * 0.62 * Math.cos(a)}
        cy={head.y + HEAD_R * 0.08}
        rx={2.4 * (0.35 + 0.65 * Math.max(0, depth))}
        ry={2.8}
        className="fig-eye"
        style={{ opacity: Math.min(1, (f - 0.2) * 3) }}
      />,
    ];
  });

  return (
    <svg
      className={`figure ${className ?? ""}`}
      viewBox="-110 -186 240 196"
      role="img"
      aria-label={label ?? "Animated fighter demonstrating the technique"}
    >
      <line x1={-110} y1={0} x2={130} y2={0} className="fig-ground" />
      {/* The skeleton is solved facing right with the lead side drawn nearest the viewer. A figure
          facing right shows its RIGHT side, so unflipped = southpaw. Orthodox (lead = left) faces left. */}
      <g
        transform={
          mirror ? undefined : "translate(20,0) scale(-1,1) translate(-20,0)"
        }
      >
        <g transform={`translate(0,${-lift})`}>
          <g
            transform={`translate(${s.hip.x},0) scale(${Math.abs(f) < 0.15 ? 0.15 * Math.sign(f || 1) : f},1) translate(${-s.hip.x},0)`}
          >
            {/* rear side (far from viewer) */}
            <path
              d={limb(s.hip, s.rear.knee, s.rear.ankle)}
              className="fig-limb fig-rear fig-leg"
            />
            <path
              d={line(rearAnkle, rearToe)}
              className="fig-limb fig-rear fig-foot"
            />
            <path
              d={line(s.hip, along(s.hip, s.rear.knee, 0.5))}
              className="fig-shorts-leg fig-shorts-rear"
            />
            <path
              d={limb(s.shoulder, s.rear.elbow, s.rear.hand)}
              className="fig-limb fig-rear fig-arm"
            />
            {glove(s.rear.hand, s.rear.elbow, true)}

            {/* body */}
            <path d={line(s.hip, s.shoulder)} className="fig-limb fig-torso" />
            <path d={line(s.shoulder, head)} className="fig-limb fig-neck" />
            <path d={line(s.hip, waist)} className="fig-shorts-waist" />
            {knotBehind && (
              <g
                transform={`rotate(${tilt} ${head.x} ${head.y})`}
                className="fig-band"
              >
                {tails}
              </g>
            )}
            <circle cx={head.x} cy={head.y} r={HEAD_R} className="fig-head" />
            <g transform={`rotate(${tilt} ${head.x} ${head.y})`}>{eyes}</g>
            <g
              transform={`rotate(${tilt} ${head.x} ${head.y})`}
              className="fig-band"
            >
              <path d={`M${bandStart},${bandY} L${head.x + bandW},${bandY}`} />
              {!knotBehind && tails}
              {!knotBehind && (
                <circle
                  cx={knotX}
                  cy={bandY}
                  r={2.6}
                  className="fig-band-knot"
                />
              )}
            </g>

            {/* lead side (near viewer) */}
            <path
              d={limb(s.hip, s.lead.knee, s.lead.ankle)}
              className="fig-limb fig-lead fig-leg"
            />
            <path
              d={line(leadAnkle, leadToe)}
              className="fig-limb fig-lead fig-foot"
            />
            <path
              d={line(s.hip, along(s.hip, s.lead.knee, 0.5))}
              className="fig-shorts-leg"
            />
            <path
              d={limb(s.shoulder, s.lead.elbow, s.lead.hand)}
              className="fig-limb fig-lead fig-arm"
            />
            {glove(s.lead.hand, s.lead.elbow, false)}

            {/* On top: a straight punch's path runs along the arm, so behind it the swoosh would be hidden. */}
            {swoosh && <Swoosh pts={swoosh.pts} alpha={swoosh.alpha} />}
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
    const cx = s.shoulder.x + (end.x - s.shoulder.x) * 0.15;
    const rx = Math.max(22, end.x - cx);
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
function Swoosh({ pts, alpha }: { pts: Point[]; alpha: number }) {
  const n = pts.length;
  const normals = pts.map((_, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const l = dist(a, b) || 1;
    return { x: -(b.y - a.y) / l, y: (b.x - a.x) / l };
  });
  const width = (i: number) => 1 + 6.5 * Math.pow(i / (n - 1), 1.3);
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
    const off = side(sign, (i) => width(i) + 7).slice(from);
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
