/**
 * Draw one illustration per technique (Learn, combos, training) with OpenAI's image model, in the same style as
 * the stretch pictures, written to public/techniques/<technique id>.webp. Techniques that already have an image
 * are skipped. Everything is drawn orthodox (left foot forward); the app mirrors the pictures for southpaws.
 *
 *   $env:OPENAI_API_KEY = "...";  npm run technique-images
 *
 * Options: see scripts/imageGen.ts (IMAGE_FORCE, IMAGE_ONLY, IMAGE_MODEL, IMAGE_QUALITY, IMAGE_OUT).
 *
 * Check every picture before keeping it: image models often throw a rear-hand strike with the lead hand. Drawing a
 * few tries into a scratch folder (IMAGE_OUT) and keeping the right one works. The current rear hook, uppercuts and
 * elbows were made by editing the cross picture (OpenAI's images/edits endpoint, "change only the punching arm"),
 * which keeps the right arm doing the work.
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TECHNIQUES } from '../src/data/techniques';
import { drawSet } from './imageGen';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'techniques');

/** The same fighter and clothes in every picture (left to itself, the model gives the shorts a new design each time). */
const OUTFIT =
  'Outfit, identical in every picture, traditional Thai style: bare-chested; a Mongkhon on the head (a traditional ' +
  'Muay Thai headband: a thick round rope ring wound in red and white cloth, sitting around the forehead, with a short ' +
  'tail at the back of the head); a Pra Jiad (red cloth armband) tied around each upper arm; shiny satin Thai boxing ' +
  'shorts in solid red with a wide plain white waistband, with NO pattern, NO flames, NO stripes and NO text or lettering; ' +
  'red boxing gloves; barefoot; no hand wraps, no ankle supports, no jewellery.';

/**
 * The look every image shares: a Thai fighter in traditional kit. Image models mix up the
 * fighter's left and right, so the layout is pinned down in picture terms too (front side = nearer the right edge).
 */
const STYLE =
  'Flat vector illustration in a clean, modern fitness-app style. One lean, athletic young Thai man (Southeast Asian ' +
  'features, warm tan skin, short black hair, a calm focused face), the same man in every picture, training Muay Thai on his own (no opponent drawn). Smooth flat colours with soft subtle shading, clean ' +
  'rounded shapes, no outlines.\n' +
  OUTFIT +
  '\n' +
  'Camera and layout (the same in every picture): he faces the RIGHT edge of the image, the imaginary opponent is ' +
  'off-picture to the right. Seen from a three-quarter front angle from his left-front, so we see his face and chest. ' +
  'He fights orthodox: his LEFT arm and LEFT leg are the LEAD (front) side, nearer the right edge; his RIGHT arm and ' +
  'RIGHT leg are the REAR (back) side, nearer the left edge. Every strike travels towards the right edge.\n' +
  'Full body visible, centred, filling most of the frame, with a little empty space around the body. Show the key ' +
  'moment of the technique exactly as described, anatomically correct, no extra limbs. Fully transparent background: ' +
  'no floor, no mat, no shadow, no opponent, no props, no motion lines, no text, no labels, no arrows, no border.';

/** What each technique looks like at its key moment, with what tells it apart from the similar ones. */
const POSES: Record<string, string> = {
  stance:
    'Fighting stance, no strike. Lead (left) foot in front nearer the right edge, rear (right) foot behind nearer the left edge, feet a little wider than the shoulders, rear heel slightly raised, knees soft. Both gloves held high by the cheeks and forehead, elbows tucked in, chin down. Neither arm is extended.',
  step: 'Stepping forward, NO punch: both gloves stay up by the face in guard, neither arm extended. Mid-step: the lead (front) foot has just stepped forward towards the right edge and is landing, the rear foot is sliding up behind on its toes. Body upright and balanced, chin down.',
  switch:
    'Switching stance with a small hop, NO punch: both gloves stay up in guard by the face, neither arm extended. Both feet are a few centimetres off the ground at the same moment, legs scissoring as they swap places: the left foot moving back and the right foot moving forward, passing each other under the body. Knees bent.',
  jab: 'Jab (lead straight punch): the LEAD arm, the left arm on the front side nearer the right edge, punches perfectly straight towards the right edge at eye height, fully extended, glove palm-down, lead shoulder raised to the chin. The REAR (right) glove stays tight against the right cheek. The body stays side-on (bladed), hips NOT turned, both feet flat on the floor.',
  cross:
    'Cross (rear straight punch), described as it appears in the picture: his torso has twisted to face the viewer almost square-on. The arm whose shoulder is on the LEFT side of his chest in the picture (his right, rear arm) is the one that punches: it reaches fully straight out across the front of his chest towards the right edge at head height. The OTHER arm, whose shoulder is on the RIGHT side of his chest in the picture (his left, lead arm), is bent with its glove tucked against his face. His back foot, on the left of the picture, is up on its toes with the heel lifted and turned out; his front foot, on the right, is flat. The punching arm visibly crosses in front of his body, so this can never be mistaken for a jab.',
  'lead-hook':
    'Lead hook: the LEAD (left) arm, on the front side, is bent at a 90-degree angle and swung round horizontally at head height, the elbow raised level with the glove, the forearm parallel to the floor and pointing across in front of the face, knuckles forward. The lead foot pivots, hips and shoulders turned. The rear glove stays tight at the right cheek. The punching arm is clearly BENT in an L shape, NOT straight.',
  'rear-hook':
    'Rear hook: the REAR (right) arm, from the back shoulder, is bent at a 90-degree angle and swung round horizontally at head height towards the right edge, the elbow raised level with the glove, the forearm parallel to the floor. Hips and shoulders strongly rotated so the chest faces the right edge, the rear heel lifted and pivoted. The lead glove stays tight at the left cheek. The punching arm is clearly BENT in an L shape, NOT straight.',
  'lead-uppercut':
    "Lead uppercut: knees bent, body dipped slightly to the side of the lead arm. The LEAD arm (shoulder on the right side of his chest in the picture) has dropped its elbow down by the hip and drives the glove UPWARD in front of his stomach and chest, the forearm vertical, the glove about a forearm's length in front of his body at the height of his own chin, palm facing his own face. It is clearly an upward punch, clearly away from his face, not a guard. The rear glove stays against the rear cheek.",
  'rear-uppercut':
    "Rear uppercut: knees bent, hips turned forward, rear heel lifted. The REAR arm (shoulder on the left side of his chest in the picture) has dropped its elbow down by the hip and drives the glove UPWARD across the front of his stomach and chest, the forearm vertical, the glove about a forearm's length in front of his body at the height of his own chin, palm facing his own face. It is clearly an upward punch, clearly away from his face, not a guard. The lead glove stays against the lead cheek.",
  teep: 'Lead teep (push kick): standing on the rear (right) leg. The LEAD (left) leg is lifted and pushed straight out towards the right edge at stomach height, the leg fully extended, the sole of the foot facing the right edge, toes pulled back, striking with the ball of the foot. Upper body leaning slightly back, both gloves up by the face.',
  'rear-teep':
    'Rear teep (push kick): standing on the lead (left) leg. The REAR (right) leg has come forward and pushes straight out towards the right edge at stomach height, the leg fully extended, the sole of the foot facing the right edge, toes pulled back. Hips pushed forward, both gloves up by the face.',
  'rear-kick':
    'Rear roundhouse kick to the body: standing on the lead (left) leg, up on the ball of the foot, pivoted so the heel turns towards the right edge. The REAR (right) leg swings round horizontally towards the right edge, the leg almost straight, striking with the SHIN at rib height. Hips turned over. The right arm swings down and back for balance; the left glove guards the face.',
  'head-kick':
    'Rear roundhouse kick to the head: standing on the lead (left) leg, up on the ball of the foot, pivoted so the heel turns towards the right edge. The REAR (right) leg swings high towards the right edge, the leg almost straight, striking with the SHIN at head height. Hips fully turned over. The right arm swings down and back; the left glove guards the face.',
  'low-kick':
    "Low kick: standing on the lead (left) leg, pivoted, up on the ball of the foot. The REAR (right) leg swings round and FORWARD towards the right edge, the leg almost straight, the SHIN striking at the height of an opponent's thigh (between knee and hip height), angled slightly downward. Hips turned over. The right arm swings down and back; the left glove guards the face. The kicking leg is in FRONT of the body, towards the right edge, not behind it.",
  'switch-kick':
    'Switch kick (lead-leg roundhouse after switching feet): standing on the right leg, now in front, up on the ball of the foot. The LEFT leg swings round towards the right edge, the leg almost straight, striking with the SHIN at rib height. Hips turned over. The left arm swings down and back; the right glove guards the face.',
  knee: 'Straight knee: standing on the lead (left) leg, up on the toes. The REAR (right) knee drives straight up and forward towards the right edge to chest height, the shin pointing down, hips thrust forward, upper body leaning slightly back. Both gloves reach forward at head height as if pulling an opponent down onto the knee.',
  'diagonal-knee':
    'Diagonal knee: standing on the lead (left) leg, up on the toes. The REAR (right) knee drives up and across at an angle to rib height, the hips turned, the knee pointing towards the right edge. Both gloves up, reaching forward.',
  elbow:
    'Horizontal elbow: the REAR (right) arm is folded tightly, the glove next to the left ear, and the POINT OF THE RIGHT ELBOW swings across at head height towards the right edge, the forearm parallel to the floor. The elbow, not the glove, is the part furthest forward. Hips and shoulders rotated, rear heel lifted. The left glove guards the face.',
  'up-elbow':
    'Uppercut elbow: the REAR arm (shoulder on the left side of his chest in the picture) is folded tightly and lifted so the POINT OF THE ELBOW is high ABOVE his head, the upper arm pointing straight up at the sky in front of his face, the forearm folded down with the glove behind his head. Hips rotated, rear heel lifted. The lead glove guards the face. The raised elbow above the head must be obvious.',
  'spin-elbow':
    'Spinning back elbow, mid-spin: the fighter has spun round so his BACK is turned towards the right edge and partly towards the viewer, standing on the left foot. He looks over his RIGHT shoulder towards the right edge. The RIGHT arm is folded with the glove against the chest, and the POINT OF THE RIGHT ELBOW whips backwards at head height towards the right edge. The left glove guards the face.',
  check:
    'Check (shin block): standing on the rear (right) leg. The LEAD (left) knee is lifted high and turned slightly outwards, the shin angled forward to block a kick, the foot flexed. Both gloves high, guarding the head.',
  parry:
    'Parry (defence, NOT a punch): in stance, both elbows bent and close to the body. The REAR (right) glove is open and has moved only a short way forward and across in front of the face, tapping an imaginary incoming jab sideways. Neither arm is extended. The lead glove stays up by the face.',
  block:
    'High block: in stance, both gloves pressed against the head, the forearms vertical and the elbows tight. The left arm is raised a little higher, covering the side of the head to absorb a kick. Chin tucked, nothing extended.',
  'lean-back':
    'Lean back (defence): the upper body leans back over the rear (right) leg, the head pulled away from an imaginary punch coming from the right edge, eyes still looking towards the right edge. Both gloves up by the face, the front foot still planted, nothing extended.',
  clinch:
    "Plum clinch with knee: both forearms raised in front of the face at head height, the two gloves together, one over the other, as if holding the back of an (undrawn) opponent's head and pulling it down; the elbows squeezed together in front of the chest. At the same moment the REAR (right) knee drives up to chest height. Standing on the left leg, up on the toes.",
};

void drawSet(
  'techniques',
  OUT,
  STYLE,
  POSES,
  TECHNIQUES.map((t) => t.id),
);
