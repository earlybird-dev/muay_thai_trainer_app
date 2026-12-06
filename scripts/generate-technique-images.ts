/**
 * Draw one illustration per technique (Learn, combos, training) with OpenAI's image model, in the same style as
 * the stretch pictures, written to public/techniques/<technique id>.webp. Techniques that already have an image
 * are skipped. Everything is drawn orthodox (left foot forward); the app mirrors the pictures for southpaws.
 *
 *   $env:OPENAI_API_KEY = "...";  npm run technique-images
 *
 * Options: see scripts/imageGen.ts (IMAGE_FORCE, IMAGE_ONLY, IMAGE_MODEL).
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TECHNIQUES } from '../src/data/techniques';
import { drawSet } from './imageGen';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'techniques');

/** The look every image shares: the same fighter as the stretch pictures, now in gloves. */
const STYLE =
  'Flat vector illustration in a clean, modern fitness-app style. One athletic man with short dark hair and a simple ' +
  'face, wearing a red t-shirt, black Muay Thai shorts and red boxing gloves, barefoot, training Muay Thai on his own ' +
  '(no opponent). Smooth flat colours with soft subtle shading, clean rounded shapes, no outlines. He fights orthodox: ' +
  'LEFT foot and LEFT hand forward (lead), RIGHT side back (rear). He ALWAYS faces the RIGHT edge of the image: his ' +
  'eyes, chest and every punch, kick, knee and elbow point towards the right edge (the opponent is off-picture to the ' +
  'right). Seen from a three-quarter front angle so the strike is clearly visible. Full body visible, centred, filling most of the frame, ' +
  'with a little empty space around the body. Capture the moment the strike lands, fully extended. Fully transparent ' +
  'background: no floor, no mat, no shadow, no opponent, no props, no motion lines, no text, no labels, no arrows, no border.';

/** What each technique looks like at its key moment. */
const POSES: Record<string, string> = {
  stance:
    'Muay Thai fighting stance: left foot forward, feet a little wider than the shoulders, weight balanced, standing tall, both gloves held high by the forehead in a long, tight guard, elbows in, chin down.',
  step: 'Stepping forward in stance: the left foot steps forward and the right foot slides after it, staying on the balls of the feet, guard high, no crossing of the feet.',
  switch:
    'Switching stance with a small hop: both feet in the air just above the floor as they swap places, the left foot moving back and the right foot coming forward, guard high.',
  jab: 'Jab: the LEFT (lead) arm punches fully straight out at head height, glove turned palm-down, shoulder up to the chin; the right glove stays at the chin.',
  cross:
    'Cross: the RIGHT (rear) arm punches fully straight out at head height, hips and shoulders turned forward, right heel lifted and pivoted; the left glove guards the face.',
  'lead-hook':
    'Lead hook: the LEFT arm swings round in a horizontal hook at head height, elbow bent at 90 degrees and lifted level with the fist, left foot pivoted; the right glove at the chin.',
  'rear-hook':
    'Rear hook: the RIGHT arm swings round in a horizontal hook at head height, elbow bent at 90 degrees, hips turned, right heel pivoted; the left glove guards the face.',
  'lead-uppercut':
    'Lead uppercut: knees slightly dipped, the LEFT fist drives straight up under an imaginary chin, palm facing the fighter, elbow bent; the right glove at the chin.',
  'rear-uppercut':
    'Rear uppercut: the RIGHT fist drives straight up under an imaginary chin, palm facing the fighter, hips turned, right heel lifted; the left glove guards the face.',
  teep: 'Lead teep (push kick): standing on the right leg, the LEFT leg pushes straight forward at stomach height, striking with the ball of the foot, leaning slightly back, gloves up.',
  'rear-teep':
    'Rear teep (push kick): standing on the left leg, the RIGHT leg pushes straight forward at stomach height, striking with the ball of the foot, hips pushed forward, gloves up.',
  'rear-kick':
    'Rear roundhouse kick to the body: the RIGHT leg swings round horizontally, striking with the shin at rib height, hips turned over, up on the ball of the pivoted left foot, the right arm swinging down behind for balance, the left glove guarding the face.',
  'head-kick':
    'Rear roundhouse kick to the head: the RIGHT leg swings high, striking with the shin at head height, hips fully turned over, up on the ball of the pivoted left foot, the right arm swinging down behind, the left glove guarding the face.',
  'low-kick':
    "Low kick: the RIGHT shin chops down and across at an imaginary opponent's thigh height, slightly downward angle, hips turned, up on the ball of the pivoted left foot, gloves up.",
  'switch-kick':
    'Switch kick: having switched feet, standing on the right leg, the LEFT leg swings round in a roundhouse kick striking with the shin at body height, hips turned over, the left arm swinging down behind, the right glove guarding the face.',
  knee: 'Straight knee: the RIGHT knee drives straight up and forward to chest height, hips thrust forward, up on the toes of the left foot, both gloves reaching forward and pulling down as if holding an opponent.',
  'diagonal-knee':
    'Diagonal knee: the RIGHT knee drives up and in at an angle across the body to rib height, hips turned, up on the toes of the left foot, gloves reaching forward.',
  elbow:
    'Horizontal elbow: the RIGHT forearm swings across at head height, parallel to the floor, striking with the point of the elbow, glove near the opposite ear, hips turned; the left glove guards the face.',
  'up-elbow':
    'Uppercut elbow: the RIGHT elbow drives straight up in front of the face, forearm vertical, striking upward with the point of the elbow; the left glove guards the face.',
  'spin-elbow':
    'Spinning back elbow: the body has turned so the back is half to the viewer, looking over the right shoulder, the RIGHT elbow whipping round backwards at head height.',
  check:
    'Check (shin block): standing on the right leg, the LEFT knee is lifted high and turned slightly out, shin angled forward to block a kick, toes pointed up, gloves high guarding the head.',
  parry:
    'Parry: in stance, the RIGHT open glove taps an imaginary incoming jab aside in front of the face with a small sideways motion; the left glove stays up.',
  block:
    'High block: in stance, both gloves pressed against the head with the forearms vertical and elbows tight, the left arm raised a little higher to absorb a kick to the head, chin tucked.',
  'lean-back':
    'Lean back: the upper body leans back over the rear right leg, chin pulled away from an imaginary punch, eyes forward, both gloves up, front foot still planted.',
  clinch:
    "Plum clinch and knee: both gloves clasped together high in front at head height as if pulling an opponent's head down, elbows squeezed in, while the RIGHT knee drives up to chest height.",
};

void drawSet(
  'techniques',
  OUT,
  STYLE,
  POSES,
  TECHNIQUES.map((t) => t.id),
);
