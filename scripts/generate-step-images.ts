/**
 * Draw the 2D stick man with OpenAI: one picture per technique step, written to public/steps/<id>.webp
 * (<technique id>-<step number>, plus guard.webp for the guard every technique starts and ends in).
 *
 * For each step OpenAI gets two images: the stick-man design (scripts/references/stick-man.png) for the look,
 * and a plain render of the app's skeleton in that step's pose, so the pose matches the animation exactly.
 *
 *   npm run step-images
 *
 * Options (environment variables): IMAGE_ONLY=jab-1,guard   IMAGE_FORCE=1   IMAGE_QUALITY=high|medium|low
 * Needs Microsoft Edge (to render the pose guides) and OPENAI_API_KEY in the environment — never in a file.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TECHNIQUES } from '../src/data/techniques';
import { solve, withGuard, type PartialPose, type Point } from '../src/lib/pose';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'steps');
const STYLE_REF = join(ROOT, 'scripts', 'references', 'stick-man.png');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const W = 1536;
const H = 1024;

/** Extra words for steps the pose guide can't show (it has no body turn). */
const NOTES: Record<string, string> = {
  'spin-elbow-1': 'He steps the lead foot across in front of the rear foot, starting to spin; no strike yet, no motion lines.',
  'spin-elbow-2':
    'Mid-spin: his back is turned to the left (towards the target), so we see his back; he looks over his rear shoulder towards the left, rear elbow raised and folded at shoulder height. Curved motion lines show the spin.',
  'spin-elbow-3':
    'End of the spin, facing left again: the rear elbow is folded and whips horizontally at head height towards the left, the forearm across his face. Motion lines behind the elbow.',
};

export interface Step {
  id: string;
  pose: PartialPose;
  what: string;
  strike: boolean;
}

/** Every picture to draw: the guard, then each technique step that is not the return to guard. */
export function steps(): Step[] {
  const list: Step[] = [{ id: 'guard', pose: {}, what: 'Muay Thai fighting stance (guard)', strike: false }];
  for (const t of TECHNIQUES) {
    t.phases.forEach((ph, i) => {
      if (Object.keys(ph.pose).length === 0) return;
      list.push({ id: `${t.id}-${i + 1}`, pose: ph.pose, what: `${t.name}, step "${ph.label}"`, strike: !!t.strike });
    });
  }
  return list;
}

/** The skeleton in one pose, as a plain SVG (orthodox, facing left, like the app). */
function guideSvg(pose: PartialPose): string {
  const s = solve(withGuard(pose));
  const m = (p: Point) => `${40 - p.x},${p.y}`; // mirror to face left, as the app draws orthodox
  const seg = (pts: Point[], c: string, w: number) =>
    `<polyline points="${pts.map(m).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const dot = (p: Point, r: number, c: string) => `<circle cx="${40 - p.x}" cy="${p.y}" r="${r}" fill="${c}"/>`;
  const far = '#8d8a93';
  const near = '#f2f0ec';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="-137 -186 294 196">
<rect x="-137" y="-186" width="294" height="196" fill="#121216"/>
${seg([s.hip, s.rear.knee, s.rear.ankle, s.rear.toe], far, 12)}
${seg([s.shoulder, s.rear.elbow, s.rear.hand], far, 10)}${dot(s.rear.hand, 10, '#9b2730')}
${seg([s.hip, s.shoulder, s.head], near, 14)}${dot(s.head, 16, near)}
${seg([s.hip, s.lead.knee, s.lead.ankle, s.lead.toe], near, 12)}
${seg([s.shoulder, s.lead.elbow, s.lead.hand], near, 10)}${dot(s.lead.hand, 10, '#e63946')}
</svg>`;
}

function renderGuide(id: string, pose: PartialPose): Buffer {
  const dir = join(tmpdir(), 'mt-step-guides');
  mkdirSync(dir, { recursive: true });
  const svg = join(dir, `${id}.svg`);
  const png = join(dir, `${id}.png`);
  writeFileSync(svg, guideSvg(pose));
  execFileSync(EDGE, ['--headless', '--disable-gpu', '--hide-scrollbars', `--window-size=${W},${H}`, `--screenshot=${png}`, svg], {
    stdio: 'ignore',
  });
  return readFileSync(png);
}

const PROMPT = (st: Step) =>
  `Image 1 is the character design: a bold, playful STICK MAN Muay Thai fighter — plain white round head with no face, a red mongkol headband with two short tails flying back, very thick white limbs with rounded ends, limbs on the far side of the body in grey, big red boxing gloves (far glove darker red), blue Muay Thai shorts. Flat 2D vector, no gradients, no texture.
Image 2 is a pose guide: white = the limbs nearest the viewer, grey = the far limbs, red dots = the gloves.

Draw that same stick man, one single figure, in EXACTLY the pose of image 2: same angle of every limb, same bend at every elbow and knee, same lean, same foot placement. Strict side view, facing left. ${st.what}.${NOTES[st.id] ? `\n${NOTES[st.id]}` : ''}
${st.strike ? 'Add three short white motion lines behind the striking glove, elbow, knee or foot only.' : 'No motion lines.'}
Keep the whole body inside the frame with a little space around it, at the same size and position as the figure in image 2.
Fully transparent background: no glow, no smoke, no haze, no shadow, no ground line, no floor, no text, no labels, no arrows, no border.`;

async function draw(st: Step): Promise<Buffer> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('Set OPENAI_API_KEY first.');
  const form = new FormData();
  form.append('model', process.env.IMAGE_MODEL ?? 'gpt-image-2.6-sunburst');
  form.append('prompt', PROMPT(st));
  form.append('image[]', new Blob([readFileSync(STYLE_REF)], { type: 'image/png' }), 'style.png');
  form.append('image[]', new Blob([renderGuide(st.id, st.pose)], { type: 'image/png' }), 'pose.png');
  form.append('size', `${W}x${H}`);
  form.append('quality', process.env.IMAGE_QUALITY ?? 'high');
  form.append('background', 'transparent');
  form.append('output_format', 'webp');
  form.append('output_compression', '80');
  const res = await fetch('https://api.openai.com/v1/images/edits', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}` },
    body: form,
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${await res.text()}`);
  const json = (await res.json()) as { data: { b64_json: string }[] };
  return Buffer.from(json.data[0].b64_json, 'base64');
}

async function main() {
  const out = process.env.IMAGE_OUT ?? OUT;
  mkdirSync(out, { recursive: true });
  const only = process.env.IMAGE_ONLY?.split(',').map((s) => s.trim()).filter(Boolean);
  const all = steps();
  const todo = all.filter((st) =>
    only ? only.includes(st.id) : process.env.IMAGE_FORCE === '1' || !existsSync(join(out, `${st.id}.webp`)),
  );
  console.log(`${all.length} steps, ${todo.length} to draw.`);
  let failed = 0;
  const worker = async () => {
    for (let st = todo.shift(); st; st = todo.shift()) {
      try {
        writeFileSync(join(out, `${st.id}.webp`), await draw(st));
        console.log(`  ✓ ${st.id}`);
      } catch (e) {
        failed++;
        console.error(`  ✗ ${st.id}: ${(e as Error).message}`);
      }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  console.log(`Done${failed ? `, ${failed} failed` : ''}.`);
  if (failed) process.exitCode = 1;
}

main();
