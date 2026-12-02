/**
 * Studio vidéo (outil interne, jamais publié : seul index.html est construit) : filme le vrai bac 3D
 * pour les vidéos courtes des réseaux. Piloté image par image par scripts/video/make.mjs.
 */
import '@fontsource/barlow-condensed/latin-800.css';
import { DEFAULT_APPEARANCE, type Appearance } from '../../../shared/progress/catalog';
import { TrayScene } from '../three/TrayScene';

const impacts: { t: number; s: number; k: string }[] = [];
let scene: TrayScene | null = null;
const $ = (id: string) => document.getElementById(id)!;

const studio = {
  impacts,
  start(app?: Partial<Appearance>) {
    scene = new TrayScene($('tray'), {
      appearance: { ...DEFAULT_APPEARANCE, ...app }, quality: 'haute',
      onImpact: (k, s) => impacts.push({ t: performance.now(), s, k }),
    });
    // Place libre pour les titres en haut et en bas ; dés en gros plan une fois arrêtés (lisibles sur téléphone).
    scene.setInsets({ top: 190, right: 0, bottom: 120, left: 0 });
    scene.setAutoFrame(true);
    scene.fixedResolution = true;
    return true;
  },
  roll(values: number[], keep: boolean[], seed: number, dramatic = false) {
    void scene!.roll(values, keep, seed, undefined, dramatic);
  },
  text(id: 'top' | 'mid' | 'bot', html: string) {
    const el = $(id);
    el.innerHTML = html;
    el.classList.toggle('on', !!html);
    el.style.opacity = html ? '1' : '0';
  },
  end(a: string, b: string) { $('end1').textContent = a; $('end2').textContent = b; $('end').classList.add('on'); },
};
(window as unknown as { studio: typeof studio }).studio = studio;
