/**
 * Jackpot du 421 : une cagnotte de pièces offerte par la maison (rien n'est pris aux joueurs), sans plafond.
 *
 * - Chaque partie de 421 terminée par un COMPTE (en ligne, ou solo rejoué par le serveur) ajoute 1 pièce,
 *   au plus JP_DAILY_GAMES parties par compte et par jour (Bruxelles). Les parties abandonnées ne comptent pas.
 * - Il ne se gagne qu'EN LIGNE (le serveur lance les dés) : le premier compte qui remplit la condition du
 *   moment emporte tout ; la cagnotte repart à JP_SEED et la condition change (jamais deux fois la même).
 *
 * Ce fichier (commun au navigateur et au serveur) décrit les conditions et les détecte, à partir des tours
 * d'UN joueur dans une partie, dans l'ordre. « Sec » = obtenu au premier lancer du tour. Les tours de
 * barrage sont ignorés (ni comptés, ni coupure entre deux tours ordinaires).
 */
import type { ComboKind } from './combos';

/** Montant de départ (création, puis après chaque gain). */
export const JP_SEED = 100;
/** Parties qui alimentent la cagnotte, par compte et par jour. */
export const JP_DAILY_GAMES = 20;

/** Les conditions, dans l'ordre de rotation (la première sert à la création). */
export const JP_CONDITIONS = ['trois-as-sec', '421-sec-x2', '421-sec-4j', 'nenette-puis-421', 'brelan-6-sec'] as const;
export type JpCondition = (typeof JP_CONDITIONS)[number];
export const isJpCondition = (v: unknown): v is JpCondition => typeof v === 'string' && (JP_CONDITIONS as readonly string[]).includes(v);

/** Condition suivante : la rotation garantit qu'elle n'est jamais la même deux fois de suite. */
export const nextJpCondition = (c: JpCondition): JpCondition => JP_CONDITIONS[(JP_CONDITIONS.indexOf(c) + 1) % JP_CONDITIONS.length];

/** Un tour terminé d'un joueur (résultat gardé), tel que le serveur l'a vu. */
export interface JpTurn {
  kind: ComboKind;
  dice: number[];
  /** Nombre de lancers utilisés pendant le tour (1 = sec). */
  throws: number;
  /** Tour de barrage : ignoré. */
  rolloff?: boolean;
}

const sec = (t: JpTurn) => t.throws === 1;
const is421Sec = (t: JpTurn | undefined) => !!t && t.kind === '421' && sec(t);

/**
 * Le DERNIER tour de `turns` (tours du joueur dans la partie, dans l'ordre) remplit-il la condition ?
 * `players` : nombre de joueurs à la table au début de la partie (ordinateurs compris).
 */
export function jpMeets(cond: JpCondition, turns: readonly JpTurn[], players: number): boolean {
  const own = turns.filter((t) => !t.rolloff);
  const last = own[own.length - 1];
  if (!last) return false;
  // Le dernier tour vu est un barrage : rien de nouveau à juger.
  if (turns[turns.length - 1]?.rolloff) return false;
  const prev = own[own.length - 2];
  switch (cond) {
    case 'trois-as-sec': return last.kind === '111' && sec(last);
    case '421-sec-x2': return is421Sec(last) && is421Sec(prev);
    case '421-sec-4j': return is421Sec(last) && players >= 4;
    case 'nenette-puis-421': return is421Sec(last) && prev?.kind === 'nenette';
    case 'brelan-6-sec': return sec(last) && last.dice.length === 3 && last.dice.every((d) => d === 6);
  }
}

/** Dernier gagnant (public). */
export interface JackpotWinner { name: string; amount: number; at: number; condition: JpCondition }
/** État public de la cagnotte (GET /api/jackpot, événement « jackpot »). */
export interface JackpotPublic { amount: number; condition: JpCondition; since: number; last: JackpotWinner | null }
/** Événement « jackpot:won » (tout le monde) et « jackpot:table » (la table du gagnant). */
export interface JackpotWon { name: string; amount: number; condition: JpCondition; at: number; next: JackpotPublic }
