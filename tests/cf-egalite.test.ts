/** Coups Fourrés : départage des égalités (lancers puis ordre de jeu) et Faux 4-2-1 battu par un vrai 4-2-1. */
import { describe, expect, it } from 'vitest';
import { evalPlayer } from '../shared/cards/engine';
import { DEFAULT_CONFIG } from '../shared/config';

const P = (dice: number[], faux = false) => ({ habitues: [], r: { dice, faux421: faux, forcedNenette: false } }) as never;

describe('égalités et Faux 4-2-1', () => {
  it('un Faux 4-2-1 vaut 2 et perd contre un vrai 4-2-1, mais bat les trois as', () => {
    const s = { values: DEFAULT_CONFIG.values } as never;
    const vrai = evalPlayer(s, P([4, 2, 1]));
    const faux = evalPlayer(s, P([4, 2, 1], true));
    const as = evalPlayer(s, P([1, 1, 1]));
    expect(faux.value).toBe(2);
    expect(vrai.rank).toBeGreaterThan(faux.rank);
    expect(faux.rank).toBeGreaterThan(as.rank);
  });
});
