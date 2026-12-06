/**
 * Draw one illustration per stretch (Mobility) with OpenAI's image model, all in one shared style, written to
 * public/stretches/<stretch id>.webp. Stretches that already have an image are skipped.
 *
 *   $env:OPENAI_API_KEY = "...";  npm run stretch-images
 *
 * Options: see scripts/imageGen.ts (IMAGE_FORCE, IMAGE_ONLY, IMAGE_MODEL).
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STRETCHES } from '../src/data/mobility';
import { drawSet } from './imageGen';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'stretches');

/** The look every image shares. */
const STYLE =
  'Flat vector illustration in a clean, modern fitness-app style. One athletic man with short dark hair and a simple ' +
  'face, wearing a red t-shirt and black Muay Thai shorts, barefoot. Smooth flat colours with soft subtle shading, ' +
  'clean rounded shapes, no outlines. Full body visible, centred, filling most of the frame, seen from the side unless ' +
  'stated, with a little empty space around the body. Fully transparent background: no floor, no mat, no shadow, no props ' +
  'unless stated, no text, no labels, no arrows, no border.';

/** What each stretch looks like: the moment that best shows it. */
const POSES: Record<string, string> = {
  'neck-rolls': 'Standing tall, shoulders relaxed, head tilted to one side, ear dropping towards the shoulder, doing slow neck rolls. Front view.',
  'arm-circles': 'Standing tall, both arms straight out to the sides at shoulder height, making big arm circles (show slight motion with the arms). Front view.',
  'torso-twists': 'Standing with feet shoulder-width apart, twisting the upper body to one side, arms loose and swinging around the body. Three-quarter front view.',
  'hip-circles': 'Standing with feet hip-width apart, hands on hips, hips pushed out to one side as if drawing a big circle with them. Front view.',
  'leg-swings-front': 'Standing on one leg, one hand on a wall for balance, the other leg swinging straight forward and up to hip height. Side view, a plain wall at the edge.',
  'leg-swings-side': 'Side-to-side leg swing, seen straight from behind: he faces a plain light-grey wall panel with both palms flat on it at shoulder height, arms straight. One leg stays straight and planted; the other leg is kept straight and swung out wide to the side, foot at hip height, clearly away from the standing leg. Torso upright. The wall panel is visible in front of him.',
  'ankle-rolls': 'Standing, hands on hips, the toes of one foot on the floor with the heel raised, rolling the ankle in a circle. Side view.',
  cossack: 'Cossack squat: very wide stance, sitting deep into one bent leg while the other leg is straight out to the side with the toes pointing up, arms forward for balance. Front view.',
  'slow-squats': 'Bodyweight squat at the bottom: hips back and down below the knees, chest up, heels flat, arms straight out in front. Side view.',
  'cat-cow': 'On hands and knees (table-top), back rounded up towards the ceiling like a cat, head dropped down. Side view.',
  'hip-flexor': 'Kneeling hip flexor lunge: back knee on the floor, front foot flat with the knee at 90 degrees, hips pushed forward, torso upright, hands on the front knee. Side view.',
  pigeon: 'Pigeon stretch on the floor: front shin folded across in front of the body, back leg stretched straight out behind, hips square, torso upright with hands on the floor. Side view.',
  butterfly: 'Seated butterfly stretch: sitting on the floor, soles of the feet together, knees falling out to the sides, hands holding the feet, back straight. Front view.',
  frog: 'Frog stretch: on the forearms and knees, knees spread very wide apart, shins parallel, hips sinking back towards the floor. Three-quarter view from behind and above.',
  'hamstring-fold': 'Standing forward fold: feet together, folding from the hips, chest towards the thighs, knees soft, head and arms hanging down towards the toes. Side view.',
  'deep-squat': 'Deep squat hold: sitting as low as possible with heels flat on the floor, chest up, palms pressed together with the elbows pushing the knees apart. Front view.',
  quad: 'Standing quad stretch: standing on one leg, the other knee bent with the heel pulled to the glute by the hand, knees together, other hand on a wall for balance. Side view, a plain wall.',
  calf: 'Calf stretch against a wall: both hands on the wall, front knee bent, back leg straight with the heel pressed to the floor, leaning into the wall. Side view, a plain wall.',
  'childs-pose': "Child's pose: kneeling, sitting back on the heels, torso folded forward over the thighs, forehead resting on the floor, arms stretched long in front. Side view.",
  'open-book': 'Open book on hands and knees: one hand on the floor, the other arm reaching straight up to the ceiling, chest rotated open, eyes following the raised hand. Three-quarter view.',
  'cross-body': 'Standing cross-body shoulder stretch: one straight arm pulled across the chest, the other hand pulling it in at the elbow, shoulders down. Front view.',
  'neck-side': 'Standing side neck stretch: head tilted, ear towards one shoulder, the opposite arm reaching down by the side. Front view.',
  'fire-hydrants': 'Fire hydrant on hands and knees (table-top): one bent knee lifted out to the side to hip height, hips level, back flat. Three-quarter view from behind.',
  'front-leg-raises': 'Standing tall, hands on hips, one straight leg raised slowly in front of the body to hip height, toes pointed up, standing leg straight. Side view.',
  'side-leg-raises': 'Standing side leg raise: one hand on a wall for balance, the other leg kept straight and raised out to the side, high, toes facing forward. Front view, a plain wall at the edge.',
  'kick-hold': 'Holding a Muay Thai roundhouse kick at full extension, balancing with one hand flat on a plain wall that is behind the fighter (the wall is on the side away from the kick). The hip is turned over, the kicking leg straight and high at head height pointing away from the wall into empty space, the foot touching nothing, standing on the ball of the other foot. Side view.',
  'horse-stance': 'Horse stance hold: feet very wide, sitting low with the thighs nearly parallel to the floor, knees pushed out over the toes, back straight, fists at the hips. Front view.',
  lizard: 'Lizard lunge: very deep lunge with the front foot flat, both hands on the floor inside the front foot, hips sinking low, back leg long with the knee just off the floor. Side view.',
  'half-split': 'Half split: back knee on the floor under the hip, front leg straight out in front with the heel on the floor and toes up, torso folded forward over the straight leg, hands on the floor either side. Side view.',
  straddle: 'Seated wide-leg straddle: sitting on the floor with the legs straight and spread very wide, toes pointing up, folding forward with a long back, hands walked forward on the floor. Front view.',
};

void drawSet('stretches', OUT, STYLE, POSES, STRETCHES.map((s) => s.id));
