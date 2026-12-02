/** Scénarios des vidéos courtes (textes en français, tutoiement des réseaux). Valeurs des dés imposées. */
const end = (at, a = 'Gratuit, sans inscription', b = 'Entre amis ou contre l’ordinateur') => [
  { at, do: 'text', args: ['top', ''] }, { at, do: 'text', args: ['mid', ''] }, { at, do: 'text', args: ['bot', ''] },
  { at, do: 'end', args: [a, b] },
];
export const SCENARIOS = {
  '421': {
    duration: 15,
    timeline: [
      { at: 0, do: 'text', args: ['top', 'Le 4-2-1 en 3 lancers.<br>Pari tenu ?'] },
      { at: 0.4, do: 'roll', args: [[6, 2, 3], [false, false, false], 11] },
      { at: 3.0, do: 'text', args: ['bot', 'Je garde le 2…'] },
      { at: 3.4, do: 'roll', args: [[4, 2, 5], [false, true, false], 22] },
      { at: 6.0, do: 'text', args: ['bot', '4 et 2 gardés. Dernier lancer…'] },
      { at: 6.4, do: 'roll', args: [[4, 2, 1], [true, true, false], 33, true] },
      { at: 10.2, do: 'text', args: ['mid', '4-2-1 !'] },
      { at: 10.2, do: 'text', args: ['bot', ''] },
      ...end(12.5),
    ],
  },
  'trois-as': {
    duration: 13,
    timeline: [
      { at: 0, do: 'text', args: ['top', 'Trois as d’un coup.<br>Tu y crois ?'] },
      { at: 0.4, do: 'roll', args: [[1, 5, 1], [false, false, false], 7] },
      { at: 3.0, do: 'text', args: ['bot', 'Deux as… on tente'] },
      { at: 3.4, do: 'roll', args: [[1, 1, 1], [true, false, true], 9, true] },
      { at: 7.4, do: 'text', args: ['mid', 'TROIS AS !'] },
      { at: 7.4, do: 'text', args: ['bot', ''] },
      ...end(10.5),
    ],
  },
  'dilemme': {
    duration: 12,
    timeline: [
      { at: 0, do: 'text', args: ['top', 'Toi, tu gardes<br>ou tu relances ?'] },
      { at: 0.4, do: 'roll', args: [[6, 6, 2], [false, false, false], 5] },
      { at: 3.2, do: 'text', args: ['bot', 'Paire de 6… et un lancer restant'] },
      { at: 6.5, do: 'text', args: ['bot', ''] },
      { at: 6.5, do: 'text', args: ['mid', 'Réponds en<br>commentaire'] },
      ...end(9.5, 'Viens trancher en jouant', 'Gratuit, sans inscription'),
    ],
  },
  'nenette': {
    duration: 13,
    timeline: [
      { at: 0, do: 'text', args: ['top', 'Le pire coup du 421 ?<br>La nénette.'] },
      { at: 0.4, do: 'roll', args: [[2, 5, 6], [false, false, false], 41] },
      { at: 3.0, do: 'text', args: ['bot', 'Je garde le 2…'] },
      { at: 3.4, do: 'roll', args: [[2, 2, 1], [true, false, false], 42] },
      { at: 6.2, do: 'text', args: ['bot', ''] },
      { at: 6.2, do: 'text', args: ['mid', '2-2-1… aïe'] },
      { at: 8.0, do: 'text', args: ['top', 'Ça t’est déjà arrivé ?'] },
      ...end(10.5, 'Prends ta revanche', 'Gratuit, sans inscription'),
    ],
  },
  'brelan': {
    duration: 13,
    timeline: [
      { at: 0, do: 'text', args: ['top', 'Deux 6 sur la table.<br>On tente le brelan ?'] },
      { at: 0.4, do: 'roll', args: [[6, 3, 6], [false, false, false], 51] },
      { at: 3.0, do: 'text', args: ['bot', 'Un seul dé à relancer…'] },
      { at: 3.4, do: 'roll', args: [[6, 6, 6], [true, false, true], 52] },
      { at: 6.4, do: 'text', args: ['bot', ''] },
      { at: 6.4, do: 'text', args: ['mid', 'BRELAN DE 6 !'] },
      ...end(10.0),
    ],
  },
};
