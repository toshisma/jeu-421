/**
 * Pastille « Votre table est ouverte » (0.71) : visible sur tous les écrans tant qu'un salon est laissé
 * ouvert (voir game/parkedTable.ts). Signale les arrivées et le début de la partie ; « Revenir » rouvre le
 * salon, ✕ ferme la table.
 */
import { useEffect, useRef, useState } from 'react';
import { closeParkedTable, useParkedTable } from '../game/parkedTable';
import { sound } from '../audio/sound';
import { tr } from '../i18n/lang';

export function ParkedTablePill({ onReturn, quiet }: { onReturn: () => void; quiet?: boolean }) {
  const s = useParkedTable();
  const room = s?.room ?? null;
  const count = room ? room.members.filter((m) => !m.left).length : 0;
  const playing = room?.status === 'playing';
  const prev = useRef({ s, count });
  const [bump, setBump] = useState(0);
  useEffect(() => {
    // Quelqu'un s'est assis à la table mise de côté : petit son et la pastille sautille.
    if (room && prev.current.s === s && count > prev.current.count) { setBump((n) => n + 1); sound.chips(1); }
    prev.current = { s, count };
  }, [s, count, room]);
  useEffect(() => { if (playing) sound.chips(3); }, [playing]);
  // Pendant une autre partie : la pastille ne revient que si la table démarre.
  if (!s || !room || (quiet && !playing)) return null;
  const max = room.table.maxPlayers;
  return (
    <div key={bump} className={`parked-table${playing ? ' go' : ''}${bump ? ' bump' : ''}`} role="status">
      <button className="pt-main" onClick={onReturn}>
        <span aria-hidden>🎲</span>
        <span className="pt-text">
          <b>{tr(playing ? 'g421.on.parkPlaying' : 'g421.on.parkOpen')}</b>
          <small>{tr('g421.on.parkSeats', { n: count, max })}</small>
        </span>
        <span className="pt-go">{tr('g421.on.parkBack')}</span>
      </button>
      {!playing && (
        <button className="pt-close" onClick={closeParkedTable} aria-label={tr('g421.on.quitTable')} title={tr('g421.on.quitTable')}>✕</button>
      )}
    </div>
  );
}
