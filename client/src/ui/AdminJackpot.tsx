/**
 * Administration, onglet « Jackpot » (admins seulement, en français) : montant, condition du moment,
 * apports du jour et historique des gains. Serveur : server/jackpot.ts (GET /api/admin/jackpot).
 */
import { useEffect, useState } from 'react';
import { api } from '../account/api';

interface AdminJp {
  amount: number; condition: string; conditionLabel: string; since: number;
  today: { games: number; accounts: number };
  history: { name: string; amount: number; condition: string; label: string; at: number }[];
}
const nf = (n: number) => Math.round(n).toLocaleString('fr-BE');
const when = (t: number) => new Date(t).toLocaleString('fr-BE', { timeZone: 'Europe/Brussels', day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' });

export function JackpotAdminTab({ token }: { token: string | null }) {
  const [d, setD] = useState<AdminJp | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => api<AdminJp>('/admin/jackpot', { token }).then((r) => { if (alive) setD(r); }).catch((e) => alive && setErr((e as Error).message));
    load();
    const t = setInterval(load, 20_000);
    return () => { alive = false; clearInterval(t); };
  }, [token]);
  if (err) return <p className="error">{err}</p>;
  if (!d) return <p className="muted">Chargement…</p>;
  return (
    <div className="adm-section">
      <div className="stat-counters">
        <div className="stat-counter"><b>{nf(d.amount)}</b><span>pièces dans le jackpot</span></div>
        <div className="stat-counter"><b>{nf(d.today.games)}</b><span>parties l’ont alimenté aujourd’hui ({nf(d.today.accounts)} comptes)</span></div>
        <div className="stat-counter"><b>{d.history.length}</b><span>gains (30 derniers)</span></div>
      </div>
      <p><b>Condition du moment :</b> {d.conditionLabel} <span className="muted">(depuis le {when(d.since)})</span></p>
      <p className="muted">Offert par la maison : +1 pièce par partie de 421 terminée par un compte (en ligne ou solo vérifié), 20 parties par compte et par jour au plus, sans plafond. Gagné seulement en ligne ; repart à 100 pièces et change de condition après chaque gain.</p>
      <h3>Historique des gains</h3>
      {d.history.length === 0 ? <p className="muted">Personne ne l’a encore remporté.</p> : (
        <table className="adm-table">
          <thead><tr><th>Date</th><th>Gagnant</th><th>Pièces</th><th>Condition</th></tr></thead>
          <tbody>{d.history.map((h, i) => <tr key={i}><td>{when(h.at)}</td><th>{h.name}</th><td>{nf(h.amount)}</td><td>{h.label}</td></tr>)}</tbody>
        </table>
      )}
    </div>
  );
}
