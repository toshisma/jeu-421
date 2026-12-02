/**
 * Jackpot du 421 : messages français de server/jackpot.ts et server/app.ts (notification push, fil
 * d'actualité, annonce à la table), traduits côté navigateur et pour les notifications.
 */
import type { Lang } from '../index';

type Foreign = Exclude<Lang, 'fr'>;

export const JP_RULES: [RegExp, Record<Foreign, string>][] = [
  [/^Jackpot du 421 !$/, { en: '421 Jackpot!', de: '421-Jackpot!', nl: '421-jackpot!' }],
  [/^Vous avez remporté le jackpot : (.+?) pièces !$/, { en: 'You won the jackpot: $1 coins!', de: 'Du hast den Jackpot geknackt: $1 Münzen!', nl: 'Je hebt de jackpot gewonnen: $1 munten!' }],
  [/^💰 (.+) a remporté le jackpot du 421 : (.+?) pièces !$/, { en: '💰 $1 won the 421 jackpot: $2 coins!', de: '💰 $1 hat den 421-Jackpot geknackt: $2 Münzen!', nl: '💰 $1 heeft de 421-jackpot gewonnen: $2 munten!' }],
  [/^(.+) remporte le jackpot du 421 : (.+?) pièces !$/, { en: '$1 wins the 421 jackpot: $2 coins!', de: '$1 knackt den 421-Jackpot: $2 Münzen!', nl: '$1 wint de 421-jackpot: $2 munten!' }],
];
