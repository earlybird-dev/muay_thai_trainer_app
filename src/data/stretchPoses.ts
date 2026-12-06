/**
 * Key poses for each stretch's animation (2D side view, see lib/pose.ts for the angles). Each list loops:
 * the poses flow one into the next and the last back into the first. Holds breathe gently between a
 * lighter and a deeper version of the stretch; dynamic moves cycle through the movement.
 */
import type { PartialPose, Pose } from '../lib/pose';

/** Standing relaxed: upright, arms hanging. */
export const STAND: Pose = {
  x: 0,
  torso: 0,
  leadShoulder: 0,
  leadElbow: 10,
  rearShoulder: 0,
  rearElbow: 10,
  leadHip: 0,
  leadKnee: 0,
  rearHip: 0,
  rearKnee: 0,
  facing: 1,
  rearPush: 0,
  turn: 0,
  neck: 0,
};

export interface StretchKeyPose {
  pose: PartialPose;
  /** Time to flow into this pose, ms. */
  ms: number;
}

/** Hands on hips. */
const HANDS_ON_HIPS: PartialPose = { leadShoulder: -25, leadElbow: 115, rearShoulder: -30, rearElbow: 115 };
/** On hands and knees (table top): arms straight down, thighs down, shins flat behind. */
const TABLE: PartialPose = { torso: 75, leadShoulder: -37, leadElbow: 0, rearShoulder: -37, rearElbow: 0, leadHip: 0, leadKnee: -90, rearHip: 0, rearKnee: -90 };

export const STRETCH_POSES = {
  // ---- Dynamic ----
  'neck-rolls': [
    { pose: { neck: -28 }, ms: 1300 },
    { pose: { neck: 10, facing: 0.8 }, ms: 1300 },
    { pose: { neck: 38 }, ms: 1300 },
    { pose: { neck: 10, facing: 0.8 }, ms: 1300 },
  ],
  'arm-circles': [
    { pose: { leadShoulder: 10, rearShoulder: -10, leadElbow: 0, rearElbow: 0 }, ms: 520 },
    { pose: { leadShoulder: 100, rearShoulder: 80, leadElbow: 0, rearElbow: 0 }, ms: 520 },
    { pose: { leadShoulder: 190, rearShoulder: 170, leadElbow: 0, rearElbow: 0 }, ms: 520 },
    { pose: { leadShoulder: 280, rearShoulder: 260, leadElbow: 0, rearElbow: 0 }, ms: 520 },
  ],
  'torso-twists': [
    { pose: { facing: 1, leadShoulder: 70, leadElbow: 50, rearShoulder: -45, rearElbow: 50, leadHip: 6, rearHip: -6 }, ms: 520 },
    { pose: { facing: 0.6, leadShoulder: 20, leadElbow: 40, rearShoulder: 20, rearElbow: 40, leadHip: 6, rearHip: -6 }, ms: 520 },
    { pose: { facing: 1, leadShoulder: -45, leadElbow: 50, rearShoulder: 70, rearElbow: 50, leadHip: 6, rearHip: -6 }, ms: 520 },
    { pose: { facing: 0.6, leadShoulder: 20, leadElbow: 40, rearShoulder: 20, rearElbow: 40, leadHip: 6, rearHip: -6 }, ms: 520 },
  ],
  'hip-circles': [
    { pose: { ...HANDS_ON_HIPS, x: 7, torso: -7, leadHip: -6, rearHip: -14 }, ms: 650 },
    { pose: { ...HANDS_ON_HIPS, facing: 0.6, leadHip: 6, rearHip: -6 }, ms: 650 },
    { pose: { ...HANDS_ON_HIPS, x: -7, torso: 7, leadHip: 14, rearHip: 6 }, ms: 650 },
    { pose: { ...HANDS_ON_HIPS, facing: 0.6, leadHip: 6, rearHip: -6 }, ms: 650 },
  ],
  'leg-swings-front': [
    { pose: { rearShoulder: 80, rearElbow: 10, leadHip: -38, leadKnee: -6, torso: 6 }, ms: 700 },
    { pose: { rearShoulder: 80, rearElbow: 10, leadHip: 78, leadKnee: 0, torso: -6 }, ms: 700 },
  ],
  'leg-swings-side': [
    { pose: { facing: 0.75, leadShoulder: 70, rearShoulder: 70, leadElbow: 30, rearElbow: 30, leadHip: -45 }, ms: 700 },
    { pose: { facing: 0.75, leadShoulder: 70, rearShoulder: 70, leadElbow: 30, rearElbow: 30, leadHip: 50 }, ms: 700 },
  ],
  'ankle-rolls': [
    { pose: { ...HANDS_ON_HIPS, leadHip: 12, leadKnee: -22 }, ms: 600 },
    { pose: { ...HANDS_ON_HIPS, leadHip: 22, leadKnee: -44 }, ms: 600 },
  ],
  cossack: [
    { pose: { torso: 15, leadShoulder: 70, rearShoulder: 70, leadElbow: 30, rearElbow: 30, leadHip: 72, leadKnee: -105, rearHip: -52, rearKnee: 0 }, ms: 1200 },
    { pose: { torso: 10, leadShoulder: 60, rearShoulder: 60, leadElbow: 30, rearElbow: 30, leadHip: 40, leadKnee: 0, rearHip: -40, rearKnee: 0 }, ms: 1000 },
    { pose: { torso: 15, leadShoulder: 70, rearShoulder: 70, leadElbow: 30, rearElbow: 30, leadHip: 52, leadKnee: 0, rearHip: -72, rearKnee: 105 }, ms: 1200 },
    { pose: { torso: 10, leadShoulder: 60, rearShoulder: 60, leadElbow: 30, rearElbow: 30, leadHip: 40, leadKnee: 0, rearHip: -40, rearKnee: 0 }, ms: 1000 },
  ],
  'slow-squats': [
    { pose: { leadHip: 4, rearHip: -4 }, ms: 1000 },
    { pose: { torso: 30, leadShoulder: 72, rearShoulder: 68, leadElbow: 0, rearElbow: 0, leadHip: 88, leadKnee: -118, rearHip: 84, rearKnee: -114 }, ms: 3000 },
  ],
  'cat-cow': [
    { pose: { ...TABLE, torso: 71, leadShoulder: -35, rearShoulder: -35, neck: 50 }, ms: 1700 },
    { pose: { ...TABLE, torso: 80, leadShoulder: -40, rearShoulder: -40, neck: -45 }, ms: 1700 },
  ],

  'fire-hydrants': [
    { pose: { ...TABLE, neck: 10 }, ms: 900 },
    { pose: { ...TABLE, facing: 0.7, neck: 10, leadHip: -35, leadKnee: -95 }, ms: 900 },
  ],
  'front-leg-raises': [
    { pose: { ...HANDS_ON_HIPS }, ms: 1000 },
    { pose: { ...HANDS_ON_HIPS, torso: -4, leadHip: 82, leadKnee: 0 }, ms: 1800 },
    { pose: { ...HANDS_ON_HIPS, torso: -4, leadHip: 84, leadKnee: 0 }, ms: 1600 },
  ],
  'side-leg-raises': [
    { pose: { facing: 0.6, rearShoulder: 75, rearElbow: 20, leadShoulder: 0, leadHip: 0 }, ms: 1000 },
    { pose: { facing: 0.6, rearShoulder: 75, rearElbow: 20, leadShoulder: 0, torso: -6, leadHip: 75, leadKnee: 0 }, ms: 1800 },
    { pose: { facing: 0.6, rearShoulder: 75, rearElbow: 20, leadShoulder: 0, torso: -6, leadHip: 77, leadKnee: 0 }, ms: 1600 },
  ],
  'kick-hold': [
    { pose: { rearShoulder: 75, rearElbow: 15, leadShoulder: 30, leadElbow: 110 }, ms: 900 },
    { pose: { rearShoulder: 75, rearElbow: 15, leadShoulder: 30, leadElbow: 110, torso: -10, leadHip: 85, leadKnee: -120 }, ms: 900 },
    { pose: { rearShoulder: 75, rearElbow: 15, leadShoulder: 30, leadElbow: 110, torso: -25, leadHip: 100, leadKnee: 0 }, ms: 900 },
    { pose: { rearShoulder: 75, rearElbow: 15, leadShoulder: 30, leadElbow: 110, torso: -26, leadHip: 102, leadKnee: 0 }, ms: 1600 },
    { pose: { rearShoulder: 75, rearElbow: 15, leadShoulder: 30, leadElbow: 110, torso: -10, leadHip: 85, leadKnee: -120 }, ms: 900 },
  ],
  // ---- Holds ----
  'hip-flexor': [
    { pose: { torso: 0, leadShoulder: 40, leadElbow: 25, rearShoulder: 35, rearElbow: 25, leadHip: 90, leadKnee: -90, rearHip: -5, rearKnee: -85 }, ms: 2300 },
    { pose: { x: 6, torso: -5, leadShoulder: 45, leadElbow: 20, rearShoulder: 40, rearElbow: 20, leadHip: 98, leadKnee: -98, rearHip: -16, rearKnee: -74 }, ms: 2300 },
  ],
  pigeon: [
    { pose: { torso: 78, neck: 15, leadShoulder: 52, rearShoulder: 48, leadElbow: 15, rearElbow: 15, leadHip: 90, leadKnee: -175, rearHip: -88, rearKnee: 0 }, ms: 2600 },
    { pose: { torso: 96, neck: 20, leadShoulder: 48, rearShoulder: 44, leadElbow: 0, rearElbow: 0, leadHip: 90, leadKnee: -175, rearHip: -88, rearKnee: 0 }, ms: 2600 },
  ],
  butterfly: [
    { pose: { torso: 15, neck: 5, leadShoulder: 25, rearShoulder: 20, leadElbow: 25, rearElbow: 25, leadHip: 110, leadKnee: -170, rearHip: 105, rearKnee: -165 }, ms: 2400 },
    { pose: { torso: 45, neck: 15, leadShoulder: 5, rearShoulder: 0, leadElbow: 30, rearElbow: 30, leadHip: 110, leadKnee: -170, rearHip: 105, rearKnee: -165 }, ms: 2400 },
  ],
  frog: [
    { pose: { torso: 100, neck: 10, leadShoulder: -50, leadElbow: 90, rearShoulder: -50, rearElbow: 90, leadHip: 0, leadKnee: -90, rearHip: 0, rearKnee: -90 }, ms: 2400 },
    { pose: { x: -8, torso: 108, neck: 10, leadShoulder: -54, leadElbow: 90, rearShoulder: -54, rearElbow: 90, leadHip: -12, leadKnee: -80, rearHip: -12, rearKnee: -80 }, ms: 2400 },
  ],
  'hamstring-fold': [
    { pose: { torso: 108, neck: 15, leadShoulder: -54, leadElbow: 10, rearShoulder: -50, rearElbow: 10, leadHip: 4, leadKnee: -4, rearHip: 4, rearKnee: -4 }, ms: 2300 },
    { pose: { torso: 122, neck: 20, leadShoulder: -51, leadElbow: 30, rearShoulder: -48, rearElbow: 30, leadHip: 4, leadKnee: -6, rearHip: 4, rearKnee: -6 }, ms: 2300 },
  ],
  'deep-squat': [
    { pose: { torso: 28, leadShoulder: 40, leadElbow: 55, rearShoulder: 35, rearElbow: 55, leadHip: 100, leadKnee: -160, rearHip: 96, rearKnee: -156 }, ms: 2300 },
    { pose: { torso: 36, leadShoulder: 45, leadElbow: 60, rearShoulder: 40, rearElbow: 60, leadHip: 104, leadKnee: -164, rearHip: 100, rearKnee: -160 }, ms: 2300 },
  ],
  quad: [
    { pose: { leadShoulder: -10, leadElbow: 0, rearShoulder: 80, rearElbow: 10, leadHip: -5, leadKnee: -165 }, ms: 2300 },
    { pose: { leadShoulder: -18, leadElbow: 0, rearShoulder: 80, rearElbow: 10, leadHip: -14, leadKnee: -160, x: 3 }, ms: 2300 },
  ],
  calf: [
    { pose: { torso: 20, leadShoulder: 65, leadElbow: 20, rearShoulder: 60, rearElbow: 20, leadHip: 30, leadKnee: -35, rearHip: -25, rearKnee: 0 }, ms: 2300 },
    { pose: { x: 4, torso: 28, leadShoulder: 62, leadElbow: 25, rearShoulder: 57, rearElbow: 25, leadHip: 34, leadKnee: -40, rearHip: -32, rearKnee: 0 }, ms: 2300 },
  ],
  'childs-pose': [
    { pose: { torso: 92, neck: 5, leadShoulder: 50, leadElbow: 0, rearShoulder: 46, rearElbow: 0, leadHip: 80, leadKnee: -170, rearHip: 80, rearKnee: -170 }, ms: 2600 },
    { pose: { x: -3, torso: 98, neck: 5, leadShoulder: 47, leadElbow: 0, rearShoulder: 43, rearElbow: 0, leadHip: 82, leadKnee: -172, rearHip: 82, rearKnee: -172 }, ms: 2600 },
  ],
  'open-book': [
    { pose: { ...TABLE, neck: 20 }, ms: 1800 },
    { pose: { ...TABLE, facing: 0.55, leadShoulder: 142, leadElbow: 0, neck: -35 }, ms: 1800 },
  ],
  'cross-body': [
    { pose: { leadShoulder: 88, leadElbow: 0, rearShoulder: 58, rearElbow: 75 }, ms: 2300 },
    { pose: { leadShoulder: 96, leadElbow: 0, rearShoulder: 62, rearElbow: 80 }, ms: 2300 },
  ],
  'neck-side': [
    { pose: { neck: 30, rearShoulder: -12, leadShoulder: 5 }, ms: 2300 },
    { pose: { neck: 40, rearShoulder: -16, leadShoulder: 5 }, ms: 2300 },
  ],
  'horse-stance': [
    { pose: { facing: 0.3, torso: 4, leadShoulder: 70, leadElbow: 60, rearShoulder: 70, rearElbow: 60, leadHip: 72, leadKnee: -78, rearHip: 68, rearKnee: -74 }, ms: 2300 },
    { pose: { facing: 0.3, torso: 6, leadShoulder: 70, leadElbow: 60, rearShoulder: 70, rearElbow: 60, leadHip: 80, leadKnee: -88, rearHip: 76, rearKnee: -84 }, ms: 2300 },
  ],
  lizard: [
    { pose: { torso: 62, neck: 10, leadShoulder: -28, leadElbow: 0, rearShoulder: -32, rearElbow: 0, leadHip: 100, leadKnee: -100, rearHip: -62, rearKnee: -12 }, ms: 2400 },
    { pose: { x: 4, torso: 68, neck: 10, leadShoulder: -30, leadElbow: 10, rearShoulder: -34, rearElbow: 10, leadHip: 108, leadKnee: -108, rearHip: -70, rearKnee: -8 }, ms: 2400 },
  ],
  'half-split': [
    { pose: { torso: 45, neck: 10, leadShoulder: -2, leadElbow: 0, rearShoulder: -6, rearElbow: 0, leadHip: 60, leadKnee: 0, rearHip: 0, rearKnee: -90 }, ms: 2400 },
    { pose: { x: -4, torso: 70, neck: 15, leadShoulder: -8, leadElbow: 0, rearShoulder: -12, rearElbow: 0, leadHip: 62, leadKnee: 0, rearHip: -4, rearKnee: -86 }, ms: 2400 },
  ],
  straddle: [
    { pose: { facing: 0.7, torso: 25, neck: 5, leadShoulder: 45, leadElbow: 10, rearShoulder: 40, rearElbow: 10, leadHip: 92, leadKnee: 0, rearHip: 88, rearKnee: 0 }, ms: 2600 },
    { pose: { facing: 0.7, torso: 60, neck: 15, leadShoulder: 40, leadElbow: 0, rearShoulder: 35, rearElbow: 0, leadHip: 92, leadKnee: 0, rearHip: 88, rearKnee: 0 }, ms: 2600 },
  ],
} satisfies Record<string, StretchKeyPose[]>;

export type StretchKey = keyof typeof STRETCH_POSES;
