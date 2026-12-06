/**
 * Draw one illustration per stretch (Mobility) with OpenAI's image model, all in one shared style, written to
 * public/stretches/<stretch id>.webp. Stretches that already have an image are skipped.
 *
 *   $env:OPENAI_API_KEY = "...";  npm run stretch-images
 *
 * Options (environment variables):
 *   IMAGE_FORCE=1      redraw every image
 *   IMAGE_ONLY=a,b     only these stretch ids (redraws them)
 *   IMAGE_MODEL        OpenAI image model (default "gpt-image-2.6-flare", which can draw on a transparent background)
 *
 * The API key is only read from the environment — never put it in a file in this repo.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STRETCHES } from '../src/data/mobility';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'stretches');
const force = process.env.IMAGE_FORCE === '1';
const only = process.env.IMAGE_ONLY?.split(',').map((s) => s.trim()).filter(Boolean);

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
  'leg-swings-side': 'Facing a wall with both hands on it, one leg swinging across in front of the body, side to side. View from behind at an angle, a plain wall.',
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
};

async function draw(prompt: string): Promise<Buffer> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('Set OPENAI_API_KEY first.');
  const res = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.IMAGE_MODEL ?? 'gpt-image-2.6-flare',
      prompt,
      size: '1024x1024',
      quality: 'medium',
      background: 'transparent',
      output_format: 'webp',
      output_compression: 70,
    }),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${await res.text()}`);
  const json = (await res.json()) as { data: { b64_json: string }[] };
  return Buffer.from(json.data[0].b64_json, 'base64');
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const missing = STRETCHES.filter((s) => !POSES[s.id]);
  if (missing.length) throw new Error(`No pose description for: ${missing.map((s) => s.id).join(', ')}`);
  const todo = STRETCHES.filter((s) => (only ? only.includes(s.id) : force || !existsSync(join(OUT, `${s.id}.webp`))));
  console.log(`${STRETCHES.length} stretches, ${todo.length} to draw.`);
  let failed = 0;
  const worker = async () => {
    for (let s = todo.shift(); s; s = todo.shift()) {
      try {
        writeFileSync(join(OUT, `${s.id}.webp`), await draw(`${STYLE}\n\nPose: ${POSES[s.id]}`));
        console.log(`  ✓ ${s.id}`);
      } catch (e) {
        failed++;
        console.error(`  ✗ ${s.id}: ${(e as Error).message}`);
      }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  console.log(`Done${failed ? `, ${failed} failed` : ''}.`);
  if (failed) process.exitCode = 1;
}

void main();
