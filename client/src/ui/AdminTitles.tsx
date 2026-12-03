/**
 * Administration → onglet « Titres » : titres personnalisés proposés par les joueurs (server/custom-title.ts).
 * Accepter = le titre s'affiche sous le pseudo du joueur ; refuser = raison courte facultative.
 * Le joueur est prévenu dans les deux cas ; chaque décision est journalisée. Écran en français.
 */
import { useCallback, useEffect, useState } from 'react';
import { api } from '../account/api';

interface Req { id: number; text: string; status: 'attente' | 'accepte' | 'refuse'; reason: string | null; at: number; username: string | null; flags: string[]; decidedBy: string | null }
const when = (t: number) => new Date(t).toLocaleString('fr-BE', { timeZone: 'Europe/Brussels', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Propositions en attente (pastille de l'onglet). */
export function useTitlesPending(token: string | null) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!token) return;
    const load = () => api<{ pending: number }>('/admin/titles/pending', { token }).then((r) => setN(r.pending)).catch(() => {});
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [token]);
  return [n, setN] as const;
}

export function AdminTitlesPanel({ token, onPending }: { token: string | null; onPending: (n: number) => void }) {
  const [items, setItems] = useState<Req[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [reason, setReason] = useState<Record<number, string>>({});
  const load = useCallback(() => {
    api<{ items: Req[]; pending: number }>('/admin/titles', { token }).then((r) => { setItems(r.items); onPending(r.pending); setErr(null); })
      .catch((e) => setErr(e instanceof Error ? e.message : 'Erreur'));
  }, [token, onPending]);
  useEffect(load, [load]);
  const decide = async (id: number, decision: 'accepte' | 'refuse') => {
    try { await api(`/admin/titles/${id}`, { token, body: { decision, reason: reason[id] ?? '' } }); load(); }
    catch (e) { setErr(e instanceof Error ? e.message : 'Erreur'); }
  };
  if (!items) return <p className="muted">{err ?? 'Chargement…'}</p>;
  return (
    <div className="admin-ideas">
      <p className="muted small">Les joueurs proposent leur propre titre (Plus → Profil et succès). Rien n’est affiché avant votre accord. Le joueur est prévenu de la décision.</p>
      {err && <p className="error">{err}</p>}
      {!items.length && <p className="muted">Aucune proposition pour l’instant.</p>}
      {items.map((r) => (
        <div key={r.id} className={`admin-idea${r.status === 'attente' ? ' fresh' : ''}`} style={{ padding: 10, borderRadius: 12, margin: '8px 0', background: 'rgba(255,255,255,.05)' }}>
          <div><b>« {r.text} »</b> <small className="muted">— {r.username ?? '?'} · {when(r.at)}</small></div>
          {r.flags.length > 0 && <small className="error">À vérifier : {r.flags.join(', ')}</small>}
          {r.status === 'attente' ? (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6, alignItems: 'center' }}>
              <button className="btn primary small" onClick={() => void decide(r.id, 'accepte')}>✅ Accepter</button>
              <input placeholder="Raison du refus (facultatif)" maxLength={120} value={reason[r.id] ?? ''} onChange={(e) => setReason({ ...reason, [r.id]: e.target.value })} style={{ flex: '1 1 160px' }} />
              <button className="btn small" onClick={() => void decide(r.id, 'refuse')}>❌ Refuser</button>
            </div>
          ) : <small className="muted">{r.status === 'accepte' ? '✅ Accepté' : '❌ Refusé'}{r.reason ? ` (${r.reason})` : ''}{r.decidedBy ? ` par ${r.decidedBy}` : ''}</small>}
        </div>
      ))}
    </div>
  );
}
