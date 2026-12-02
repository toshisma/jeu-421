/**
 * Images et carrousels des réseaux (TikTok, Instagram, X) aux couleurs du jeu : tapis vert, dés crème, titres dorés.
 *   node scripts/social/slides.mjs <fichier.json> <dossier de sortie>
 * Fichier JSON : { "name": "regles-1", "format": "portrait" | "square" | "story",
 *   "slides": [ { "kicker": "Règle n°1", "title": "Le 4-2-1", "body": "Texte court…", "dice": [4,2,1], "big": "x8" } ] }
 * Toutes les clés d'une diapo sont facultatives sauf "title". "dice" : 1 à 3 valeurs (le 1 est rouge, comme au jeu).
 * Sortie : <dossier>/<name>-1.jpg, -2.jpg… (1080 px de large, JPEG : Instagram n'accepte que ce format).
 */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { readFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const [, , file, outDir] = process.argv;
const spec = JSON.parse(readFileSync(file, 'utf8'));
const req = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = req('playwright')); } catch { ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright')); }
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const font = (w) => readFileSync(join(root, `node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-${w}-normal.woff2`)).toString('base64');
const SIZES = { portrait: [1080, 1350], square: [1080, 1080], story: [1080, 1920] };
const [W, H] = SIZES[spec.format || 'portrait'];
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');

const PIPS = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] };
function die(v, i) {
  const rot = [-6, 4, -3][i % 3];
  const dots = (PIPS[v] || []).map(([x, y]) => `<circle cx="${55 + x * 70}" cy="${55 + y * 70}" r="${v === 1 ? 30 : 21}" fill="${v === 1 ? '#c8312b' : '#1c1410'}"/>`).join('');
  return `<svg viewBox="0 0 250 250" style="transform:rotate(${rot}deg)"><rect width="250" height="250" rx="46" fill="url(#dg)"/>${dots}</svg>`;
}
function slide(s, i, n) {
  return `<section class="s">
    <div class="brand">421ONLINE.COM</div>
    ${s.kicker ? `<div class="kicker">${esc(s.kicker)}</div>` : ''}
    <h1>${esc(s.title)}</h1>
    ${s.dice?.length ? `<div class="dice">${s.dice.map(die).join('')}</div>` : ''}
    ${s.big ? `<div class="big">${esc(s.big)}</div>` : ''}
    ${s.body ? `<p>${esc(s.body)}</p>` : ''}
    <div class="foot">${i === n - 1 ? 'Joue gratuitement sur 421online.com' : n > 1 ? `${i + 1}/${n}  ·  glisse →` : 'Joue gratuitement sur 421online.com'}</div>
  </section>`;
}
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: B; font-weight: 700; src: url(data:font/woff2;base64,${font(700)}) format('woff2'); }
@font-face { font-family: B; font-weight: 800; src: url(data:font/woff2;base64,${font(800)}) format('woff2'); }
html, body { margin: 0; }
.s { width: ${W}px; height: ${H}px; box-sizing: border-box; padding: 110px 80px 120px; position: relative; overflow: hidden;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 44px; text-align: center; color: #fff; font-family: B, sans-serif;
  background: radial-gradient(circle at 50% 38%, #2f7a55, #1b4a33 62%, #0f2c1d); }
.s::before { content: ''; position: absolute; inset: 26px; border: 4px solid rgba(241,204,125,.35); border-radius: 36px; }
.brand { position: absolute; top: 58px; left: 0; right: 0; color: #f1cc7d; font-weight: 800; font-size: 34px; letter-spacing: .12em; }
.kicker { font-weight: 800; font-size: 40px; color: #f1cc7d; text-transform: uppercase; letter-spacing: .08em; }
h1 { margin: 0; font-weight: 800; font-size: ${H > 1100 ? 104 : 92}px; line-height: .98; text-shadow: 0 6px 0 rgba(0,0,0,.35); }
.dice { display: flex; gap: 34px; justify-content: center; }
.dice svg { width: ${W >= 1080 ? 230 : 200}px; height: ${W >= 1080 ? 230 : 200}px; filter: drop-shadow(0 16px 18px rgba(0,0,0,.45)); }
.big { font-weight: 800; font-size: 150px; color: #f1cc7d; line-height: 1; text-shadow: 0 8px 0 #5a3a08; }
p { margin: 0; font-weight: 700; font-size: 50px; line-height: 1.18; max-width: 900px; color: #f4efe2; }
.foot { position: absolute; bottom: 62px; left: 0; right: 0; font-weight: 700; font-size: 34px; color: rgba(255,255,255,.8); }
</style></head><body>
<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="dg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf6"/><stop offset="1" stop-color="#efe6d2"/></linearGradient></defs></svg>
${spec.slides.map((s, i) => slide(s, i, spec.slides.length)).join('')}
</body></html>`;

mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const els = await page.$$('section.s');
  for (let i = 0; i < els.length; i++) {
    const out = join(outDir, `${spec.name}-${i + 1}.jpg`);
    await els[i].screenshot({ path: out, type: 'jpeg', quality: 90 });
    console.log(out);
  }
} finally { await browser.close(); }
