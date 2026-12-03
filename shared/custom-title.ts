/**
 * Titre personnalisé (idée de MoiGentil, décembre 2026) : un compte propose son propre titre, l'équipe
 * l'accepte ou le refuse (onglet admin « Titres »). Accepté, il rejoint les titres du joueur sous
 * l'identifiant `perso:<texte>` et s'affiche sous le pseudo, partout.
 */
export const CUSTOM_TITLE_PREFIX = 'perso:';
export const CUSTOM_TITLE_MIN = 3;
export const CUSTOM_TITLE_MAX = 24;
/** Propositions par compte sur 24 h glissantes. */
export const CUSTOM_TITLE_DAILY = 3;

/** Texte nettoyé (espaces resserrés) s'il est acceptable à l'envoi, sinon null. */
export function cleanCustomTitle(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const t = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (t.length < CUSTOM_TITLE_MIN || t.length > CUSTOM_TITLE_MAX) return null;
  // Lettres (accents compris), chiffres, espace et un peu de ponctuation : ni lien, ni @, ni emoji.
  if (!/^[\p{L}\p{N} '’!.,\-]+$/u.test(t) || !/\p{L}/u.test(t)) return null;
  if (/www|http|\.(com|be|fr|net|org)\b/i.test(t)) return null;
  return t;
}

export const isCustomTitleId = (id: unknown): boolean =>
  typeof id === 'string' && id.startsWith(CUSTOM_TITLE_PREFIX) && cleanCustomTitle(id.slice(CUSTOM_TITLE_PREFIX.length)) === id.slice(CUSTOM_TITLE_PREFIX.length);

export type TitleRequestStatus = 'attente' | 'accepte' | 'refuse';
