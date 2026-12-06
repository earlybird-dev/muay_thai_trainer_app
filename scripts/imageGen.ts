/**
 * Shared by the illustration scripts: draws a set of pictures with OpenAI's image model, one shared style
 * plus one pose description each, as transparent WebP files named <id>.webp.
 *
 * Options (environment variables):
 *   IMAGE_FORCE=1      redraw every image
 *   IMAGE_ONLY=a,b     only these ids (redraws them)
 *   IMAGE_MODEL        OpenAI image model (default "gpt-image-2.6-flare", which can draw on a transparent background)
 *   IMAGE_QUALITY      low | medium | high (default medium)
 *   IMAGE_OUT=dir      write somewhere else (e.g. a scratch folder, to compare before replacing)
 *
 * The API key (OPENAI_API_KEY) is only read from the environment — never put it in a file in this repo.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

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
      quality: process.env.IMAGE_QUALITY ?? 'medium',
      background: 'transparent',
      output_format: 'webp',
      output_compression: 70,
    }),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${await res.text()}`);
  const json = (await res.json()) as { data: { b64_json: string }[] };
  return Buffer.from(json.data[0].b64_json, 'base64');
}

/** Draw every id in `poses` that has no picture in `outDir` yet (see the options above). */
export async function drawSet(label: string, outDir: string, style: string, poses: Record<string, string>, ids: string[]) {
  const force = process.env.IMAGE_FORCE === '1';
  const only = process.env.IMAGE_ONLY?.split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  outDir = process.env.IMAGE_OUT ?? outDir;
  mkdirSync(outDir, { recursive: true });
  const missing = ids.filter((id) => !poses[id]);
  if (missing.length) throw new Error(`No pose description for: ${missing.join(', ')}`);
  const todo = ids.filter((id) => (only ? only.includes(id) : force || !existsSync(join(outDir, `${id}.webp`))));
  console.log(`${ids.length} ${label}, ${todo.length} to draw.`);
  let failed = 0;
  const worker = async () => {
    for (let id = todo.shift(); id; id = todo.shift()) {
      try {
        writeFileSync(join(outDir, `${id}.webp`), await draw(`${style}\n\nPose: ${poses[id]}`));
        console.log(`  ✓ ${id}`);
      } catch (e) {
        failed++;
        console.error(`  ✗ ${id}: ${(e as Error).message}`);
      }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  console.log(`Done${failed ? `, ${failed} failed` : ''}.`);
  if (failed) process.exitCode = 1;
}
