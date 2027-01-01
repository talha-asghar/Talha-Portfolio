/**
 * Measures a song for the showcase reel and prints the values for src/components/reel/reelConfig.ts.
 * Needs Node 22.18+ and ffmpeg.
 *
 *   node scripts/reel-beats.mjs                       beats of the reel's song
 *   node scripts/reel-beats.mjs <reference video>     also finds where that video's excerpt starts in the song
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { REEL_AUDIO } from '../src/components/reel/reelConfig.ts';

const SONG = `public${REEL_AUDIO.src}`;
const RATE = 22050, HOP = 220, SIZE = 1024, STEP = HOP / RATE;

function onsets(file) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vn', '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  const x = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  const out = [];
  let before = null;
  for (let i = 0; i + SIZE < x.length; i += HOP) {
    const re = new Float64Array(SIZE), im = new Float64Array(SIZE);
    for (let k = 0; k < SIZE; k++) re[k] = x[i + k] * (0.5 - 0.5 * Math.cos((2 * Math.PI * k) / SIZE));
    fft(re, im);
    const mag = Array.from({ length: SIZE / 2 }, (_, k) => Math.log1p(50 * Math.hypot(re[k], im[k])));
    out.push(before ? mag.reduce((s, m, k) => s + Math.max(0, m - before[k]), 0) : 0);
    before = mag;
  }
  const mean = out.reduce((a, b) => a + b, 0) / out.length;
  return out.map((v) => v - mean);
}

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
    const a = (-2 * Math.PI * k) / len, p = i + k, q = p + len / 2;
    const tr = re[q] * Math.cos(a) - im[q] * Math.sin(a), ti = re[q] * Math.sin(a) + im[q] * Math.cos(a);
    re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
  }
}

/** Best tempo near 105, and the time of the first beat on that grid. */
function grid(env) {
  let best = { score: -Infinity };
  for (let bpm = 95; bpm <= 115; bpm += 0.1) for (let phase = 0; phase < 60 / bpm; phase += 0.01) {
    let score = 0, n = 0;
    for (let t = phase; t < env.length * STEP; t += 30 / bpm) {
      const i = Math.round(t / STEP), whole = n % 2 === 0 ? 1.3 : 0.7;
      score += whole * Math.max(env[i] ?? 0, env[i - 1] ?? 0, env[i + 1] ?? 0);
      n++;
    }
    if (score / n > best.score) best = { score: score / n, bpm, phase };
  }
  return { bpm: +best.bpm.toFixed(1), firstBeat: +(best.phase + SIZE / 2 / RATE).toFixed(2) };
}

if (!existsSync(SONG)) { console.error(`Missing: ${SONG}\nPlace "${REEL_AUDIO.title}" there first.`); process.exit(1); }
const song = onsets(SONG);
const reference = process.argv[2];
let startAt = 0;
if (reference) {
  const part = onsets(reference);
  let best = -Infinity, sure = 0;
  const power = Math.hypot(...part);
  for (let o = 0; o + part.length * 0.9 < song.length; o++) {
    let dot = 0, p = 0;
    for (let i = 0; i < part.length && o + i < song.length; i++) { dot += part[i] * song[o + i]; p += song[o + i] ** 2; }
    const r = dot / (power * Math.sqrt(p) || 1);
    if (r > best) { best = r; startAt = +(o * STEP).toFixed(2); sure = r; }
  }
  console.log(`match ${(sure * 100).toFixed(0)}%${sure < 0.5 ? '  (low: this may not be the same recording)' : ''}`);
}
const from = Math.round(startAt / STEP);
console.log({ startAt, ...grid(song.slice(from, from + Math.round(11 / STEP))) });
