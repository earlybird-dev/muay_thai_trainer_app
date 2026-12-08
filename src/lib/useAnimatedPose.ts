import { useEffect, useMemo, useRef, useState } from 'react';
import { withGuard, type PartialPose, type Pose } from './pose';
import { pathPose } from './motion';
import type { Phase } from '../data/techniques';

export interface AnimationProps {
  /** Animated sequence. Each phase is a pose reached from the previous one. */
  phases?: Phase[];
  /** Static pose (used when no phases, or when paused at a step). */
  pose?: PartialPose;
  playing?: boolean;
  speed?: number;
  /** When paused, show the end pose of this phase index. */
  step?: number;
  /** Hold time at the end of each loop, ms. */
  hold?: number;
  loop?: boolean;
  onPhase?: (index: number) => void;
}

interface Key {
  pose: Pose;
  start: number;
  end: number;
}

function buildTimeline(phases: Phase[], speed: number, hold: number) {
  const keys: Key[] = [];
  let t = 0;
  for (const ph of phases) {
    const d = ph.ms / speed;
    keys.push({ pose: withGuard(ph.pose), start: t, end: t + d });
    t += d;
  }
  return { keys, phases, total: t + hold / speed };
}

/** Where the animation is: the pose, the phase it is moving into, and how far into that phase (0..1). */
export interface AnimationFrame {
  pose: Pose;
  /** -1 = a static pose that is not part of the phases. */
  index: number;
  t: number;
}

function poseAt(keys: Key[], phases: Phase[], t: number): AnimationFrame {
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (t <= k.end) {
      const local = Math.min(1, Math.max(0, (t - k.start) / Math.max(1, k.end - k.start)));
      return { pose: pathPose(phases, i, local), index: i, t: local };
    }
  }
  return { pose: keys[keys.length - 1].pose, index: keys.length - 1, t: 1 };
}

/** Drives a pose over time from a list of phases (or returns a static pose). */
export function useAnimatedPose(props: AnimationProps): Pose {
  return useAnimation(props).pose;
}

/** Like useAnimatedPose, but also says which phase is playing and how far into it. */
export function useAnimation({
  phases,
  pose,
  playing = true,
  speed = 1,
  step,
  hold = 600,
  loop = true,
  onPhase,
}: AnimationProps): AnimationFrame {
  const timeline = useMemo(() => (phases ? buildTimeline(phases, speed, hold) : null), [phases, speed, hold]);
  const [current, setCurrent] = useState<AnimationFrame>(() =>
    phases && step !== undefined && step >= 0 && phases[step]
      ? { pose: withGuard(phases[step].pose), index: step, t: 1 }
      : { pose: withGuard(pose ?? {}), index: -1, t: 1 },
  );
  const phaseRef = useRef(-1);
  const onPhaseRef = useRef(onPhase);
  onPhaseRef.current = onPhase;

  // Paused / static
  useEffect(() => {
    if (playing && timeline) return;
    if (phases && step !== undefined && step >= 0 && phases[step]) setCurrent({ pose: withGuard(phases[step].pose), index: step, t: 1 });
    else setCurrent({ pose: withGuard(pose ?? {}), index: -1, t: 1 });
  }, [playing, timeline, phases, step, pose]);

  // Animation loop
  useEffect(() => {
    if (!playing || !timeline || timeline.keys.length === 0) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      let t = now - t0;
      t = loop ? t % timeline.total : Math.min(t, timeline.total);
      const frame = poseAt(timeline.keys, timeline.phases, t);
      const { index } = frame;
      setCurrent(frame);
      if (index !== phaseRef.current) {
        phaseRef.current = index;
        onPhaseRef.current?.(index);
      }
      if (loop || t < timeline.total) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, timeline, loop]);

  return current;
}
