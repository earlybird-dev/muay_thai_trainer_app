import { useEffect, useMemo, useState } from 'react';
import Figure from './Figure';
import { STRETCH_POSES, STAND, type StretchKey } from '../data/stretchPoses';
import { ease, type Pose } from '../lib/pose';
import { useStore } from '../lib/store';
import { fighterById } from '../data/fighters';

/** Shortest way round between two angles, so 270° → 0° turns +90° (arm circles keep going the same way). */
const ANGLE_KEYS = new Set<keyof Pose>(['torso', 'leadShoulder', 'leadElbow', 'rearShoulder', 'rearElbow', 'leadHip', 'leadKnee', 'rearHip', 'rearKnee', 'neck']);
function blend(a: Pose, b: Pose, t: number): Pose {
  const k = ease(t);
  const out = {} as Pose;
  (Object.keys(a) as (keyof Pose)[]).forEach((key) => {
    let d = b[key] - a[key];
    if (ANGLE_KEYS.has(key)) d = ((((d + 180) % 360) + 360) % 360) - 180;
    out[key] = a[key] + d * k;
  });
  return out;
}

/**
 * A stretch, animated on a loop: each key pose flows into the next and the last back into the first
 * (a hold breathes gently in and out of the stretch). 2D side view; the body rests on whatever touches
 * the floor.
 */
export default function StretchFigure({
  id,
  playing = true,
  flip = false,
  className,
}: {
  id: string;
  playing?: boolean;
  /** Show the other side (right-side half of a one-sided stretch). */
  flip?: boolean;
  className?: string;
}) {
  const { data } = useStore();
  const keys = useMemo(() => (STRETCH_POSES[id as StretchKey] ?? [{ pose: {}, ms: 1000 }]).map((k) => ({ pose: { ...STAND, ...k.pose } as Pose, ms: k.ms })), [id]);
  const total = keys.reduce((a, k) => a + k.ms, 0);
  const [pose, setPose] = useState<Pose>(keys[0].pose);

  useEffect(() => {
    setPose(keys[0].pose);
    if (!playing || keys.length < 2) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      let t = (now - t0) % total;
      let i = 0;
      while (t > keys[i].ms && i < keys.length - 1) t -= keys[i++].ms;
      const from = keys[(i - 1 + keys.length) % keys.length].pose;
      setPose(blend(from, keys[i].pose, Math.min(1, t / keys[i].ms)));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [keys, total, playing]);

  return (
    <Figure
      pose={pose}
      playing={false}
      groundAll
      mirror={(data.settings.stance === 'southpaw') !== flip}
      look={fighterById(data.settings.fighter)}
      className={className}
      label="Animated figure demonstrating the stretch"
    />
  );
}
