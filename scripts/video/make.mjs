/**
 * Vidéos courtes verticales (1080×1920, 30 i/s) tournées avec le vrai bac 3D du jeu.
 *   node scripts/video/make.mjs <scenario> <dossier de sortie>
 * Le temps de la page est virtuel : chaque image est calculée puis photographiée, la vidéo est donc
 * parfaitement fluide quelle que soit la vitesse de la machine. Les chocs des dés donnent la bande son.
 */
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SCENARIOS } from './scenarios.mjs';

// Playwright préinstallé (global) : celui du projet s'il existe, sinon celui de la machine.
const req = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = req('playwright')); } catch { ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright')); }

const [, , name, outDir] = process.argv;
const sc = SCENARIOS[name];
if (!sc) { console.error('Scénarios :', Object.keys(SCENARIOS).join(', ')); process.exit(1); }
const FPS = 30, W = 540, H = 960, PORT = Number(process.env.PORT || 3671), DSF = Number(process.env.DSF || 1.5);
const frames = join(outDir, `frames-${name}`);
rmSync(frames, { recursive: true, force: true }); mkdirSync(frames, { recursive: true });

const vite = spawn('node_modules/.bin/vite', ['--port', String(PORT), '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'] });
await new Promise((ok) => vite.stdout.on('data', (d) => { if (String(d).includes('Local')) ok(); }));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: DSF });
  page.on('pageerror', (e) => console.error('page:', e.message));
  await page.addInitScript(() => {
    // Horloge virtuelle : activée par window.__virtual = true, avancée par window.__step(ms).
    const real = { now: performance.now.bind(performance), raf: window.requestAnimationFrame.bind(window), st: window.setTimeout.bind(window), ct: window.clearTimeout.bind(window) };
    let vt = 0, n = 0; let timers = []; let rafs = [];
    performance.now = () => (window.__virtual ? vt : real.now());
    window.requestAnimationFrame = (cb) => (window.__virtual ? (rafs.push(cb), rafs.length) : real.raf(cb));
    window.cancelAnimationFrame = () => {};
    window.setTimeout = (cb, ms, ...a) => { if (!window.__virtual) return real.st(cb, ms, ...a); const id = ++n + 1e6; timers.push({ id, t: vt + (ms || 0), cb: () => cb(...a) }); return id; };
    window.clearTimeout = (id) => { timers = timers.filter((x) => x.id !== id); real.ct(id); };
    window.__start = () => { vt = real.now(); window.__virtual = true; };
    window.__step = async (ms) => {
      const end = vt + ms;
      for (;;) {
        timers.sort((a, b) => a.t - b.t);
        const t = timers[0];
        if (!t || t.t > end) break;
        timers.shift(); vt = Math.max(vt, t.t); t.cb();
        await Promise.resolve();
      }
      vt = end;
      const r = rafs; rafs = []; r.forEach((cb) => cb(vt));
      for (let i = 0; i < 3; i++) await Promise.resolve();
    };
  });
  await page.goto(`http://localhost:${PORT}/studio.html`);
  await page.waitForFunction(() => window.studio);
  await page.evaluate((app) => window.studio.start(app), sc.appearance ?? {});
  await page.waitForTimeout(2500); // textures, polices
  const t0 = await page.evaluate(() => { window.__start(); return performance.now(); });
  // Programme : actions à des instants donnés (secondes).
  const acts = [...sc.timeline].sort((a, b) => a.at - b.at);
  const total = sc.duration;
  let f = 0;
  for (; f < total * FPS; f++) {
    const sec = f / FPS;
    while (acts.length && acts[0].at <= sec) {
      const a = acts.shift();
      await page.evaluate(([k, args]) => window.studio[k](...args), [a.do, a.args]);
    }
    await page.evaluate((ms) => window.__step(ms), 1000 / FPS);
    await page.screenshot({ path: join(frames, `${String(f).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
    if (f % 60 === 0) process.stdout.write(`${Math.round(sec)}s `);
  }
  const impacts = await page.evaluate((t) => window.studio.impacts.map((x) => ({ ...x, t: (x.t - t) / 1000 })), t0);
  writeFileSync(join(outDir, `${name}.impacts.json`), JSON.stringify(impacts));
  console.log(`\n${f} images, ${impacts.length} chocs`);
} finally {
  await browser.close();
  vite.kill();
}
