/**
 * Salon « mis de côté » (0.71) : quand on quitte l'écran d'un salon (table pas encore lancée) pour aller
 * ailleurs sur le site, on ne quitte plus la table. La connexion reste ouverte, la table reste dans la
 * liste des tables ouvertes et une pastille permet d'y revenir (ou de la fermer) depuis n'importe quel écran.
 */
import { useSyncExternalStore } from 'react';
import type { OnlineSession } from './online';

let parked: OnlineSession | null = null;
let off: (() => void) | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Ce salon peut-il être mis de côté (salon en attente, pas un tournoi, pas spectateur, pas exclu) ? */
export function canPark(s: OnlineSession | null): boolean {
  return !!s && !s.closed && !s.spectating && !s.tcode && !s.kicked && s.room?.status === 'lobby' && !s.room.tournament;
}

/** Garde le salon ouvert pendant qu'on navigue ailleurs. */
export function parkTable(s: OnlineSession) {
  if (parked === s) return;
  closeParkedTable();
  parked = s;
  // La pastille suit le salon (arrivées, départ de la partie) ; exclu ou fermé : on oublie le salon.
  off = s.subscribe(() => {
    if (parked !== s) return;
    if (s.closed || s.kicked || !s.room) { forget(); return; }
    emit();
  });
  emit();
}

function forget() {
  off?.(); off = null;
  parked = null;
  emit();
}

/** Le salon mis de côté, sans le reprendre (l'écran du salon le relit à son ouverture). */
export function peekParkedTable(): OnlineSession | null { return parked && !parked.closed ? parked : null; }

/** Revenir au salon : l'écran du salon reprend la session (et la pastille disparaît). */
export function releaseParkedTable(s: OnlineSession) { if (parked === s) forget(); }

/** Fermer la table mise de côté (comme « Quitter » dans le salon). */
export function closeParkedTable() {
  const s = parked;
  forget();
  s?.leave();
}

export function hasParkedTable() { return !!parked; }

let version = 0;
listeners.add(() => { version++; });
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** Le salon mis de côté (rafraîchi à chaque changement). */
export function useParkedTable(): OnlineSession | null {
  useSyncExternalStore(subscribe, () => version, () => version);
  return parked;
}
