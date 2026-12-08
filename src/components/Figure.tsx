import { useEffect, useRef, useState } from 'react';
import { LIMB, solve, type Point } from '../lib/pose';
import { useAnimatedPose, type AnimationProps } from '../lib/useAnimatedPose';
import type { Phase } from '../data/techniques';

export interface FigureProps extends AnimationProps {
  mirror?: boolean;
  className?: string;
  label?: string;
  /** Rest the body's lowest point on the ground, not just the feet (floor stretches). */
  groundAll?: boolean;
}

/** Drawn head radius: bigger than the skeleton's, for the bold cartoon look. */
const HEAD_R = 16;
type Ends = Record<'lh' | 'rh' | 'lf' | 'rf', Point>;

/**
 * 2D fighter: OpenAI's picture of each technique step (public/steps), swapped as the steps play. Phases without
 * a picture fall back to the drawn stick man.
 */
export default function Figure(props: FigureProps) {
  const { phases, playing = true, step, onPhase, mirror = false, className, label } = props;
  const [index, setIndex] = useState(-1);
  const animated = !!phases && playing;
  useEffect(() => setIndex(-1), [phases, playing]);
  const handlePhase = (i: number) => {
    setIndex(i);
    onPhase?.(i);
  };
  // Load every picture of the sequence up front, so steps swap without a blank frame.
  useEffect(() => {
    phases?.forEach((ph) => ph.img && (new Image().src = stepSrc(ph.img)));
    new Image().src = stepSrc('guard');
  }, [phases]);

  const at = animated ? phases[index] : phases && step !== undefined ? phases[step] : undefined;
  const img = animated && index < 0 ? 'guard' : at ? at.img : props.pose ? undefined : 'guard';
  const usesImages = !phases || phases.every((ph) => ph.img);
  if (!img || !usesImages) return <StickFigure {...props} />;
  return (
    <>
      {animated && <PhaseClock {...props} onPhase={handlePhase} />}
      <img
        src={stepSrc(img)}
        alt={label ?? 'Fighter demonstrating the technique'}
        className={`figure figure-step ${mirror ? 'is-mirrored' : ''} ${className ?? ''}`}
        draggable={false}
      />
    </>
  );
}

const stepSrc = (id: string) => `${import.meta.env.BASE_URL}steps/${id}.webp`;

/** Runs the phase timing (and calls onPhase) without drawing anything. */
function PhaseClock(props: AnimationProps) {
  useAnimatedPose(props);
  return null;
}

/** 2D side-view stick fighter (SVG): thick rounded limbs, big gloves, speed lines on fast strikes. */
function StickFigure({ mirror = false, className, label, groundAll, ...anim }: FigureProps) {
  const current = useAnimatedPose(anim);
  const s = solve(current, groundAll);
  const line = (a: Point, b: Point) => `M${a.x},${a.y} L${b.x},${b.y}`;
  // Roundhouse pivot: the standing foot turns out on the ball, heel toward the target. Seen from the side it
  // foreshortens, then points backward.
  const turn = current.turn ?? 0;
  const pivot = (ankle: Point, toe: Point, on: boolean): [Point, Point] => {
    const a = Math.min(1, Math.abs(turn)) * (110 * Math.PI) / 180;
    if (!on || a < 0.01) return [ankle, toe];
    const k = Math.cos(a);
    return [ankle, { x: ankle.x + (toe.x - ankle.x) * k, y: toe.y }];
  };
  const [leadAnkle, leadToe] = pivot(s.lead.ankle, s.lead.toe, turn > 0);
  const [rearAnkle, rearToe] = pivot(s.rear.ankle, s.rear.toe, turn < 0);
  const limb = (a: Point, b: Point, c: Point) => `M${a.x},${a.y} L${b.x},${b.y} L${c.x},${c.y}`;
  const f = current.facing;

  // The head is drawn bigger than the skeleton's, so push it out along the neck to keep the neck showing.
  const nx = s.head.x - s.shoulder.x;
  const ny = s.head.y - s.shoulder.y;
  const nl = Math.hypot(nx, ny) || 1;
  const reach = nl + HEAD_R - LIMB.head;
  const head = { x: s.shoulder.x + (nx / nl) * reach, y: s.shoulder.y + (ny / nl) * reach };
  // Floor stretches rest the lowest point on the ground; the bigger head must not sink below it.
  const lift = groundAll ? Math.max(0, head.y + HEAD_R) : 0;

  // Shorts: a waistband over the hip and a leg on each thigh.
  const along = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  const waist = along(s.hip, s.shoulder, 0.16);

  // Speed lines: how far each glove and foot moved since the last frame.
  const ends: Ends = { lh: s.lead.hand, rh: s.rear.hand, lf: leadAnkle, rf: rearAnkle };
  const prev = useRef<Ends | null>(null);
  const [, redraw] = useState(0);
  let streaking = false;
  useEffect(() => {
    prev.current = ends;
    // Paused or holding a pose: no new frame comes, so redraw once to clear the lines.
    if (!streaking) return;
    const t = setTimeout(() => redraw((n) => n + 1), 80);
    return () => clearTimeout(t);
  });
  const speedLines = (key: keyof Ends) => {
    const was = prev.current?.[key];
    if (!was) return null;
    const p = ends[key];
    const vx = p.x - was.x;
    const vy = p.y - was.y;
    const v = Math.hypot(vx, vy);
    // Slow moves get none; a huge jump is a loop restart, not a strike.
    if (v < 2.6 || v > 30) return null;
    // Only strikes going out, not the glove or foot coming back to guard.
    const root = key[1] === 'h' ? s.shoulder : s.hip;
    if (vx * (p.x - root.x) + vy * (p.y - root.y) <= 0) return null;
    const ux = -vx / v;
    const uy = -vy / v;
    const len = Math.min(26, 6 + v * 3);
    const o = Math.min(0.85, (v - 2.6) / 4 + 0.3);
    streaking = true;
    return [-8, 0, 8].map((off, i) => {
      const gap = 13 + (i === 1 ? 0 : 4);
      const sx = p.x + ux * gap - uy * off;
      const sy = p.y + uy * gap + ux * off;
      const l = i === 1 ? len : len * 0.7;
      return (
        <path key={`${key}${i}`} d={`M${sx},${sy} l${ux * l},${uy * l}`} className="fig-speed" style={{ opacity: o }} />
      );
    });
  };

  const glove = (hand: Point, elbow: Point, rear: boolean) => {
    const a = (Math.atan2(hand.y - elbow.y, hand.x - elbow.x) * 180) / Math.PI;
    return (
      <g transform={`translate(${hand.x},${hand.y}) rotate(${a})`} className={rear ? 'fig-glove fig-glove-rear' : 'fig-glove'}>
        <rect x={-7} y={-6.5} width={8} height={13} rx={3} />
        <ellipse cx={5} cy={0} rx={10.5} ry={9.5} />
        <ellipse cx={1.5} cy={-7.5} rx={5.5} ry={3.6} className="fig-thumb" />
      </g>
    );
  };

  const tilt = current.torso * 0.5 + (current.neck ?? 0);
  const bandY = head.y - HEAD_R * 0.38;
  const bandW = HEAD_R * 0.93;

  return (
    <svg
      className={`figure ${className ?? ''}`}
      viewBox="-110 -186 240 196"
      role="img"
      aria-label={label ?? 'Animated fighter demonstrating the technique'}
    >
      <line x1={-110} y1={0} x2={130} y2={0} className="fig-ground" />
      {/* The skeleton is solved facing right with the lead side drawn nearest the viewer. A figure
          facing right shows its RIGHT side, so unflipped = southpaw. Orthodox (lead = left) faces left. */}
      <g transform={mirror ? undefined : 'translate(20,0) scale(-1,1) translate(-20,0)'}>
        <g transform={`translate(0,${-lift})`}>
          <g transform={`translate(${s.hip.x},0) scale(${Math.abs(f) < 0.15 ? 0.15 * Math.sign(f || 1) : f},1) translate(${-s.hip.x},0)`}>
            {speedLines('lh')}
            {speedLines('rh')}
            {speedLines('lf')}
            {speedLines('rf')}

            {/* rear side (far from viewer) */}
            <path d={limb(s.hip, s.rear.knee, s.rear.ankle)} className="fig-limb fig-rear fig-leg" />
            <path d={line(rearAnkle, rearToe)} className="fig-limb fig-rear fig-foot" />
            <path d={line(s.hip, along(s.hip, s.rear.knee, 0.5))} className="fig-shorts-leg fig-shorts-rear" />
            <path d={limb(s.shoulder, s.rear.elbow, s.rear.hand)} className="fig-limb fig-rear fig-arm" />
            {glove(s.rear.hand, s.rear.elbow, true)}

            {/* body */}
            <path d={line(s.hip, s.shoulder)} className="fig-limb fig-torso" />
            <path d={line(s.shoulder, head)} className="fig-limb fig-neck" />
            <path d={line(s.hip, waist)} className="fig-shorts-waist" />
            <circle cx={head.x} cy={head.y} r={HEAD_R} className="fig-head" />
            <g transform={`rotate(${tilt} ${head.x} ${head.y})`} className="fig-band">
              <path d={`M${head.x - bandW},${bandY} L${head.x + bandW},${bandY}`} />
              <path
                d={`M${head.x - bandW},${bandY} q-6,-3 -12,2 M${head.x - bandW},${bandY} q-5,5 -9,11`}
                className="fig-band-tail"
              />
            </g>

            {/* lead side (near viewer) */}
            <path d={limb(s.hip, s.lead.knee, s.lead.ankle)} className="fig-limb fig-lead fig-leg" />
            <path d={line(leadAnkle, leadToe)} className="fig-limb fig-lead fig-foot" />
            <path d={line(s.hip, along(s.hip, s.lead.knee, 0.5))} className="fig-shorts-leg" />
            <path d={limb(s.shoulder, s.lead.elbow, s.lead.hand)} className="fig-limb fig-lead fig-arm" />
            {glove(s.lead.hand, s.lead.elbow, false)}
          </g>
        </g>
      </g>
    </svg>
  );
}

/** Concatenate several techniques' phases into one sequence (for combo previews). */
export function chainPhases(list: Phase[][]): Phase[] {
  const out: Phase[] = [];
  list.forEach((phases, i) => {
    const last = i === list.length - 1;
    phases.forEach((ph, j) => {
      const isReturn = j === phases.length - 1 && Object.keys(ph.pose).length === 0;
      // Between strikes, shorten the return-to-guard so combos flow.
      out.push(isReturn && !last ? { ...ph, ms: ph.ms * 0.55 } : ph);
    });
  });
  return out;
}
