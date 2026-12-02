/**
 * Assemble une vidéo : images + bande son synthétisée (claquements des dés aux instants réels des
 * chocs, petite fanfare sur le titre final).  node scripts/video/encode.mjs <scenario> <dossier>
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SCENARIOS } from './scenarios.mjs';

const [, , name, dir] = process.argv;
const sc = SCENARIOS[name];
const RATE = 44100, N = Math.ceil(sc.duration * RATE);
const out = new Float32Array(N);
let seed = 12345;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;

function clack(t, s, k) {
  const start = Math.floor(t * RATE);
  const amp = Math.min(1, 0.12 + s * 0.08) * (k === 'die' ? 0.8 : 0.55);
  const f = k === 'die' ? 2600 : 1400 + Math.random() * 500;
  const len = Math.floor(0.06 * RATE);
  let lp = 0;
  for (let i = 0; i < len && start + i < N; i++) {
    const e = Math.exp(-i / (0.008 * RATE));
    lp += (rnd() - lp) * 0.5;
    out[start + i] += amp * e * (0.6 * lp + 0.4 * Math.sin((2 * Math.PI * f * i) / RATE));
  }
}
function chime(t) {
  const start = Math.floor(t * RATE);
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((f, j) => {
    const off = Math.floor(j * 0.09 * RATE), len = Math.floor(1.4 * RATE);
    for (let i = 0; i < len && start + off + i < N; i++) {
      const e = Math.exp(-i / (0.45 * RATE));
      out[start + off + i] += 0.16 * e * (Math.sin((2 * Math.PI * f * i) / RATE) + 0.3 * Math.sin((4 * Math.PI * f * i) / RATE));
    }
  });
}
const impacts = JSON.parse(readFileSync(join(dir, `${name}.impacts.json`), 'utf8'));
for (const x of impacts) if (x.t >= 0 && x.t < sc.duration) clack(x.t, x.s, x.k);
for (const a of sc.timeline) if (a.do === 'text' && a.args[0] === 'mid' && a.args[1]) chime(a.at);
// WAV 16 bits mono, limité doucement.
const pcm = Buffer.alloc(44 + N * 2);
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + N * 2, 4); pcm.write('WAVE', 8); pcm.write('fmt ', 12);
pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22); pcm.writeUInt32LE(RATE, 24);
pcm.writeUInt32LE(RATE * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(N * 2, 40);
for (let i = 0; i < N; i++) pcm.writeInt16LE(Math.round(Math.tanh(out[i] * 1.2) * 30000), 44 + i * 2);
const wav = join(dir, `${name}.wav`);
writeFileSync(wav, pcm);
const mp4 = join(dir, `421online-${name}.mp4`);
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', '30', '-i', join(dir, `frames-${name}`, '%05d.jpg'), '-i', wav,
  '-vf', 'scale=1080:1920:flags=lanczos', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', mp4]);
console.log(mp4);
