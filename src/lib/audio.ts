/** Voice callouts (recorded coach clips, else the Web Speech API) and generated sounds (Web Audio API). */
import { clipKey, strikeCalls } from '../data/phrases';
import { TECH_BY_ID } from '../data/techniques';
import { audibleRange, pauseCuts, spliceRanges, wsola } from './timeStretch';

let ctx: AudioContext | null = null;

/** The shared audio context, if a user gesture has created it. */
export const getAudioContext = () => ctx;

/** Create/resume the audio context. Must run from a user gesture (tap, click, key). */
export function ensureAudioContext(): AudioContext | null {
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Notified when a voice callout starts/stops, so background music can duck under it. */
let speechListener: ((speaking: boolean) => void) | null = null;
export const setSpeechListener = (fn: ((speaking: boolean) => void) | null) => {
  speechListener = fn;
};

/** Must be called from a user gesture (e.g. the Start button) so browsers allow audio. */
export function unlockAudio() {
  ensureAudioContext();
  void loadVoiceManifest();
  // Prime speech synthesis on iOS/Safari.
  try {
    if ('speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance('');
      u.volume = 0;
      speechSynthesis.speak(u);
    }
  } catch {
    /* ignore */
  }
}

/** How long one bell strike rings, in seconds. */
const BELL_RING = 2.6;

function strike(at: number, volume: number, pitch = 1, length = BELL_RING) {
  if (!ctx) return;
  const out = voiceOutput(ctx); // shared limiter: loud but never distorted
  // Inharmonic partials give a metallic boxing-bell ring; higher ones fade faster, like a real bell.
  const partials: [freq: number, gain: number, ring: number][] = [
    [260, 0.35, 1], // low body
    [520, 1, 1],
    [1370, 0.55, 0.75],
    [2120, 0.32, 0.55],
    [2900, 0.18, 0.4],
  ];
  for (const [freq, gain, ring] of partials) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq * pitch;
    const end = at + length * ring;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.6 * gain * volume, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(end + 0.05);
  }
}

export function bell(times = 1, volume = 1) {
  if (!ctx) return;
  const now = ctx.currentTime + 0.02;
  for (let i = 0; i < times; i++) strike(now + i * 0.32, volume);
  // Dip the music while the bell rings out, so it cuts through.
  if (speechListener) {
    const listener = speechListener;
    listener(true);
    window.setTimeout(() => listener(false), (0.32 * (times - 1) + 1.2) * 1000);
  }
}

/** A short, high bell strike for the 3-2-1 countdown at the end of a combo: about half as loud as the round bell. */
export function ding(volume = 0.45) {
  if (!ctx) return;
  strike(ctx.currentTime + 0.02, volume, 1.5, 0.9);
  if (speechListener) {
    const listener = speechListener;
    listener(true);
    window.setTimeout(() => listener(false), 700);
  }
}

/** Two sharp claps — the classic "10 seconds left" signal. */
export function clap(volume = 1) {
  if (!ctx) return;
  const c = ctx;
  for (let i = 0; i < 2; i++) {
    const at = c.currentTime + 0.02 + i * 0.18;
    const len = Math.floor(c.sampleRate * 0.08);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let j = 0; j < len; j++) d[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / len, 3);
    const src = c.createBufferSource();
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1500;
    const g = c.createGain();
    g.gain.value = 0.9 * volume;
    src.buffer = buf;
    src.connect(filter).connect(g).connect(c.destination);
    src.start(at);
  }
}

/** Short countdown pip. */
export function beep(volume = 1, freq = 880) {
  if (!ctx) return;
  const at = ctx.currentTime + 0.01;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'square';
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(0.25 * volume, at + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
  o.connect(g).connect(ctx.destination);
  o.start(at);
  o.stop(at + 0.2);
}

export function getVoices(): SpeechSynthesisVoice[] {
  if (!('speechSynthesis' in window)) return [];
  return speechSynthesis.getVoices();
}

// ---------- picking the most natural device voice ----------

/** Old, robotic or novelty voices that browsers often list first. */
const ROBOTIC = /\b(david|zira|mark|hazel|george|susan|fred|albert|bad news|bahh|bells|boing|bubbles|cellos|jester|organ|trinoids|whisper|wobble|zarvox|superstar|good news|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley|junior|ralph|kathy|princess|espeak)\b/i;

/** Higher = more natural sounding. English voices only score above zero. */
export function voiceScore(v: SpeechSynthesisVoice): number {
  if (!v.lang.toLowerCase().startsWith('en')) return -100;
  const name = v.name;
  let s = 0;
  if (/natural|neural|premium|enhanced/i.test(name)) s += 60; // Edge "Online (Natural)", Apple Premium/Enhanced
  if (/microsoft/i.test(name) && /online/i.test(name)) s += 20;
  if (/^google/i.test(name)) s += 40; // Chrome's cloud voices
  if (/siri/i.test(name)) s += 45;
  if (/^(samantha|daniel|karen|moira|tessa|serena|alex|ava|evan|nathan|zoe|allison|tom)\b/i.test(name)) s += 15; // decent Apple voices
  if (/en[-_](us|gb|au|ie|nz)/i.test(v.lang)) s += 5;
  if (ROBOTIC.test(name)) s -= 40;
  return s;
}

/** Natural enough to recommend in the voice picker. */
export const isNaturalVoice = (v: SpeechSynthesisVoice) => voiceScore(v) >= 40;

/** The most natural English voice on this device, if any. */
export function bestVoice(voices = getVoices()): SpeechSynthesisVoice | undefined {
  let best: SpeechSynthesisVoice | undefined;
  for (const v of voices) if (voiceScore(v) > 0 && (!best || voiceScore(v) > voiceScore(best))) best = v;
  return best;
}

// ---------- recorded coach clips (public/voice, made by scripts/generate-voice.ts) ----------

let clipFiles: Record<string, string> | null = null;
let manifestLoad: Promise<void> | null = null;
const clipBuffers = new Map<string, AudioBuffer>();
const clipLoads = new Map<string, Promise<void>>();
let clipSources: AudioBufferSourceNode[] = [];
let clipRelease: (() => void) | null = null;

/** Fetch the list of recorded clips (once). Missing list = no clips; the device voice is used. */
export function loadVoiceManifest(): Promise<void> {
  manifestLoad ??= fetch(`${import.meta.env.BASE_URL}voice/manifest.json`)
    .then((r) => (r.ok ? r.json() : null))
    .then((m: { clips?: Record<string, string> } | null) => {
      clipFiles = m?.clips ?? {};
    })
    .catch(() => {
      clipFiles = {};
    });
  return manifestLoad;
}

/** Clips that turned out to contain no sound. */
const silentClips = new Set<string>();
const isSilent = (b: AudioBuffer) => {
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i += 8) if (Math.abs(d[i]) > 0.01) return false;
  return true;
};

/** Whether a recorded clip exists for this text (once the manifest has loaded). */
export const hasClip = (text: string) => !!clipFiles?.[clipKey(text)] && !silentClips.has(clipKey(text));

/**
 * How to say a combo: its name when the coach voice has it recorded (starter combos), otherwise its strikes
 * one by one ("Jab · Teep · Rear teep") so your own combos still get the coach voice. With no recordings at
 * all, the device voice reads the name.
 */
export function comboSpeech(name: string, items: string[]): string[] {
  const label = name.trim();
  if (label && hasClip(label)) return [label];
  const strikes = items.map((i) => TECH_BY_ID[i]?.call).filter((x): x is string => !!x);
  if (strikes.length && strikes.every(hasClip)) return strikes;
  return [label || strikes.join(', ')];
}

/** Download + decode the clips for these phrases so they can play instantly. */
export async function preloadVoice(texts: string[]) {
  await loadVoiceManifest();
  const c = ctx;
  if (!c || !clipFiles) return;
  await Promise.all(
    texts.map((t) => {
      const key = clipKey(t);
      const file = clipFiles![key];
      if (!file || clipBuffers.has(key)) return undefined;
      let p = clipLoads.get(key);
      if (!p) {
        p = fetch(`${import.meta.env.BASE_URL}voice/${file}`)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
          .then((buf) => c.decodeAudioData(buf))
          .then((b) => {
            // A broken (silent) recording counts as missing, so the line falls back to the device voice.
            if (isSilent(b)) silentClips.add(key);
            else clipBuffers.set(key, normalize(tighten(c, key, trim(c, b))));
          })
          .catch(() => void clipLoads.delete(key));
        clipLoads.set(key, p);
      }
      return p;
    }),
  );
}

/** Cut the silence before and after the words, so callouts land straight away. */
function trim(c: BaseAudioContext, b: AudioBuffer): AudioBuffer {
  const [start, end] = audibleRange(b.getChannelData(0), b.sampleRate);
  if (start === 0 && end === b.length) return b;
  const t = c.createBuffer(b.numberOfChannels, end - start, b.sampleRate);
  for (let ch = 0; ch < b.numberOfChannels; ch++) t.copyToChannel(b.getChannelData(ch).subarray(start, end), ch);
  return t;
}

/** Strike callouts are said as one word: shorten long pauses inside them ("Rear … teep" → "Rear teep"). */
function tighten(c: BaseAudioContext, key: string, b: AudioBuffer): AudioBuffer {
  if (!STRIKE_KEYS.has(key)) return b;
  const ranges = pauseCuts(b.getChannelData(0), b.sampleRate);
  if (ranges.length < 2) return b;
  const first = spliceRanges(b.getChannelData(0), ranges, b.sampleRate);
  const out = c.createBuffer(b.numberOfChannels, first.length, b.sampleRate);
  out.copyToChannel(first, 0);
  for (let ch = 1; ch < b.numberOfChannels; ch++) out.copyToChannel(spliceRanges(b.getChannelData(ch), ranges, b.sampleRate), ch);
  return out;
}

/** Clips sped up/slowed down to the speech-rate setting (pitch unchanged), cached per rate. */
const stretchedClips = new Map<string, AudioBuffer>();
function atRate(c: BaseAudioContext, key: string, b: AudioBuffer, rate: number): AudioBuffer {
  const r = Math.min(1.6, Math.max(0.7, Math.round(rate * 100) / 100));
  if (Math.abs(r - 1) < 0.02) return b;
  const id = `${key}@${r}`;
  const hit = stretchedClips.get(id);
  if (hit) return hit;
  const first = wsola(b.getChannelData(0), r, b.sampleRate);
  const out = c.createBuffer(b.numberOfChannels, first.out.length, b.sampleRate);
  out.copyToChannel(first.out, 0);
  for (let ch = 1; ch < b.numberOfChannels; ch++) out.copyToChannel(wsola(b.getChannelData(ch), r, b.sampleRate, first.positions).out, ch);
  stretchedClips.set(id, out);
  return out;
}

/** Make every clip loud and even: speech level to about -13 dB RMS, peaks kept under -0.5 dB. */
function normalize(b: AudioBuffer): AudioBuffer {
  let peak = 0;
  let sum = 0;
  let n = 0;
  for (let ch = 0; ch < b.numberOfChannels; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < d.length; i++) {
      const a = Math.abs(d[i]);
      if (a > peak) peak = a;
      if (a > 0.01) {
        sum += d[i] * d[i];
        n++;
      }
    }
  }
  if (!peak || !n) return b;
  const rmsDb = 10 * Math.log10(sum / n);
  const gain = Math.min(Math.pow(10, (-13 - rmsDb) / 20), 0.94 / peak);
  if (gain <= 1.01) return b;
  for (let ch = 0; ch < b.numberOfChannels; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < d.length; i++) d[i] *= gain;
  }
  return b;
}

/** Voice output: a fast limiter so a loud clip at full volume can't distort. */
let voiceOut: AudioNode | null = null;
function voiceOutput(c: AudioContext): AudioNode {
  if (voiceOut && voiceOut.context === c) return voiceOut;
  const lim = c.createDynamicsCompressor();
  lim.threshold.value = -2;
  lim.knee.value = 0;
  lim.ratio.value = 20;
  lim.attack.value = 0.002;
  lim.release.value = 0.08;
  lim.connect(c.destination);
  voiceOut = lim;
  return lim;
}

/** Strike callouts ("Jab", "Rear teep", …): said with a beat between them, like a coach calling pads. */
const STRIKE_KEYS = new Set(strikeCalls().map(clipKey));
const STRIKE_GAP = 0.32; // seconds at 1x; scaled with the speech rate

function stopClips() {
  for (const s of clipSources) {
    try {
      s.stop();
    } catch {
      /* already stopped */
    }
  }
  clipSources = [];
  clipRelease?.();
}

/** Play recorded clips back to back. Returns false (playing nothing) unless every part has a clip ready. */
function playClips(parts: string[], volume: number, rate = 1): boolean {
  const c = ctx;
  if (!c || c.state !== 'running') return false;
  const raw = parts.map((p) => clipBuffers.get(clipKey(p)));
  if (!raw.length || raw.some((b) => !b)) return false;
  const bufs = raw.map((b, i) => atRate(c, clipKey(parts[i]), b!, rate));
  stopSpeech();
  const gain = c.createGain();
  gain.gain.value = volume;
  gain.connect(voiceOutput(c));
  let t = c.currentTime + 0.02;
  bufs.forEach((b, i) => {
    const src = c.createBufferSource();
    src.buffer = b;
    src.connect(gain);
    src.start(t);
    clipSources.push(src);
    // A clear beat between strikes ("Jab" … "Cross" … "Teep"); a shorter one elsewhere ("First up" … name).
    const next = parts[i + 1];
    const gap = next === undefined ? 0 : STRIKE_KEYS.has(clipKey(parts[i])) && STRIKE_KEYS.has(clipKey(next)) ? STRIKE_GAP : 0.14;
    t += b.duration + gap / Math.max(0.7, rate);
  });
  if (speechListener) {
    const listener = speechListener;
    let open = true;
    const release = () => {
      if (open) listener(false);
      open = false;
      if (clipRelease === release) clipRelease = null;
    };
    listener(true);
    clipRelease = release;
    window.setTimeout(release, (t - c.currentTime) * 1000 + 50);
  }
  return true;
}

// ---------- speaking ----------

/**
 * Say a phrase. Pass parts (e.g. ["First up", "Jab Cross"]) so recorded clips can be joined.
 * voiceURI null = automatic: the recorded coach voice when every part has a clip, otherwise the most
 * natural voice on this device. A chosen voiceURI always uses that device voice.
 */
export function speak(text: string | string[], opts: { voiceURI?: string | null; rate?: number; volume?: number } = {}) {
  const parts = (Array.isArray(text) ? text : [text]).filter(Boolean);
  if (!parts.length) return;
  const ticket = ++speakTicket;
  if (!opts.voiceURI) {
    if (playClips(parts, opts.volume ?? 1, opts.rate ?? 1)) return;
    // Recorded but still downloading (or the list of recordings hasn't arrived yet): wait rather than switch
    // voices. The first session on a phone downloads its clips as it starts, which can take a few seconds.
    if (ctx && (clipFiles === null || parts.every(hasClip))) {
      const timeout = new Promise<void>((r) => window.setTimeout(r, CLIP_WAIT_MS));
      const ready = loadVoiceManifest().then(() => (parts.every(hasClip) ? preloadVoice(parts) : undefined));
      void Promise.race([ready, timeout]).then(() => {
        if (ticket !== speakTicket) return; // something newer was said meanwhile
        if (!playClips(parts, opts.volume ?? 1, opts.rate ?? 1)) speakDevice(parts, opts);
      });
      return;
    }
  }
  speakDevice(parts, opts);
}

/** How long a line waits for its recorded clips before the device voice says it instead. */
const CLIP_WAIT_MS = 4000;

/** Incremented on every speak() so a delayed clip doesn't talk over something newer. */
let speakTicket = 0;

function speakDevice(parts: string[], opts: { voiceURI?: string | null; rate?: number; volume?: number }) {
  if (!('speechSynthesis' in window)) return;
  const line = parts.join('. ');
  try {
    stopSpeech();
    const u = new SpeechSynthesisUtterance(line);
    const v = opts.voiceURI ? getVoices().find((x) => x.voiceURI === opts.voiceURI) : bestVoice();
    if (v) u.voice = v;
    u.rate = opts.rate ?? 1;
    u.volume = opts.volume ?? 1;
    u.lang = v?.lang ?? 'en-US';
    if (speechListener) {
      const listener = speechListener;
      let open = true;
      const release = () => {
        if (open) listener(false);
        open = false;
      };
      listener(true);
      u.onend = release;
      u.onerror = release;
      // Some browsers never fire onend; don't leave the music ducked.
      window.setTimeout(release, 1500 + line.length * 90);
    }
    speechSynthesis.speak(u);
  } catch {
    /* ignore */
  }
}

export function stopSpeech() {
  speakTicket++;
  if (clipSources.length) stopClips();
  try {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  } catch {
    /* ignore */
  }
}

interface ScreenLock {
  released: boolean;
  release: () => Promise<void>;
}

/**
 * Keep the screen awake during a session where supported; call the result to stop. The browser drops the lock
 * whenever the app goes to the background and may refuse it (battery saver), so it is asked for again on
 * coming back and on any tap.
 */
export function keepAwake(): () => void {
  const wakeLock = (navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<ScreenLock> } }).wakeLock;
  if (!wakeLock) return () => {};
  let lock: ScreenLock | null = null;
  let asking = false;
  let stopped = false;
  const ask = async () => {
    if (stopped || asking || document.visibilityState !== 'visible' || (lock && !lock.released)) return;
    asking = true;
    try {
      const got = await wakeLock.request('screen');
      if (stopped) void got.release().catch(() => {});
      else lock = got;
    } catch {
      // Refused for now: the next tap or return to the app asks again.
    } finally {
      asking = false;
    }
  };
  const again = () => void ask();
  document.addEventListener('visibilitychange', again);
  document.addEventListener('click', again);
  again();
  return () => {
    stopped = true;
    document.removeEventListener('visibilitychange', again);
    document.removeEventListener('click', again);
    void lock?.release().catch(() => {});
  };
}
