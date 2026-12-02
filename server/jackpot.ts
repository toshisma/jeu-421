/**
 * Jackpot du 421 (règles : shared/jackpot.ts). Le serveur fait foi : la cagnotte, la condition du moment,
 * les apports (plafond par compte et par jour) et les gains sont tenus ici, en base.
 *
 * Tables (créées ici, additives) :
 *  - jackpot : une seule ligne (id = 1) : montant, condition, depuis quand, numéro de tirage (`round`),
 *    dernier gagnant ;
 *  - jackpot_day : parties ayant alimenté la cagnotte, par jour et par compte (plafond JP_DAILY_GAMES) ;
 *  - jackpot_wins : historique des gains.
 *
 * Gain : `win` est atomique (transaction + numéro de tirage attendu) : deux gagnants « en même temps »
 * ne peuvent pas emporter deux fois la même cagnotte.
 */
import express, { type Request, type Response } from 'express';
import type { Store, UserRow } from './db';
import { adjustCoins } from '../shared/progress/profile';
import { today } from '../shared/progress/quests';
import {
  JP_CONDITIONS, JP_DAILY_GAMES, JP_SEED, isJpCondition, nextJpCondition,
  type JackpotPublic, type JackpotWon, type JpCondition,
} from '../shared/jackpot';

export interface JackpotDeps {
  store: Store;
  now?: () => number;
  /** Notification push (texte français, traduit par shared/i18n/zones/jackpot-server.ts). */
  push?: (userId: string, title: string, body: string, url?: string) => void;
  /** Fil d'actualité. */
  news?: (text: string) => void;
}

interface Row {
  amount: number; condition: string; since: number; round: number;
  last_name: string | null; last_amount: number | null; last_at: number | null; last_condition: string | null;
}

/** Libellés français des conditions (notifications, fil, administration). */
export const JP_LABEL_FR: Record<JpCondition, string> = {
  'trois-as-sec': 'trois as sec',
  '421-sec-x2': 'deux 421 secs de suite',
  '421-sec-4j': '421 sec à 4 vrais joueurs ou plus',
  'nenette-puis-421': 'nénette puis 421 sec',
  'brelan-6-sec': 'trois six sec',
};

export function createJackpot(d: JackpotDeps) {
  const db = d.store.sqlite;
  const now = () => d.now?.() ?? Date.now();
  db.exec(`
    CREATE TABLE IF NOT EXISTS jackpot (
      id INTEGER PRIMARY KEY CHECK (id = 1), amount INTEGER NOT NULL, condition TEXT NOT NULL, since INTEGER NOT NULL,
      round INTEGER NOT NULL DEFAULT 1, last_name TEXT, last_amount INTEGER, last_at INTEGER, last_condition TEXT
    );
    CREATE TABLE IF NOT EXISTS jackpot_day (day TEXT NOT NULL, user_id TEXT NOT NULL, games INTEGER NOT NULL, PRIMARY KEY (day, user_id));
    CREATE TABLE IF NOT EXISTS jackpot_wins (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, name TEXT NOT NULL, amount INTEGER NOT NULL,
      condition TEXT NOT NULL, at INTEGER NOT NULL, round INTEGER NOT NULL UNIQUE
    );
  `);
  db.prepare('INSERT OR IGNORE INTO jackpot (id, amount, condition, since, round) VALUES (1, ?, ?, ?, 1)').run(JP_SEED, JP_CONDITIONS[0], now());

  const tx = <T>(f: () => T): T => {
    db.exec('BEGIN IMMEDIATE');
    try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
  };
  const row = () => db.prepare('SELECT * FROM jackpot WHERE id = 1').get() as unknown as Row;
  const condOf = (c: string): JpCondition => (isJpCondition(c) ? c : JP_CONDITIONS[0]);
  const toPublic = (r: Row): JackpotPublic => ({
    amount: r.amount, condition: condOf(r.condition), since: r.since,
    last: r.last_name ? { name: r.last_name, amount: r.last_amount ?? 0, at: r.last_at ?? 0, condition: condOf(r.last_condition ?? '') } : null,
  });

  const changeL = new Set<(p: JackpotPublic) => void>();
  const wonL = new Set<(w: JackpotWon & { userId: string }) => void>();
  const changed = () => { const p = toPublic(row()); for (const f of changeL) { try { f(p); } catch (e) { console.warn('[jackpot]', e); } } };

  // Petite mise en cache de l'état public (GET /api/jackpot très appelé par l'accueil).
  let cache: { at: number; v: JackpotPublic } | null = null;
  function state(): JackpotPublic {
    const t = Date.now();
    if (cache && t - cache.at < 3000) return cache.v;
    cache = { at: t, v: toPublic(row()) };
    return cache.v;
  }
  /** Condition et numéro de tirage en cours (sans cache : utilisé pour juger un tour). */
  function current(): { condition: JpCondition; round: number; amount: number } {
    const r = row();
    return { condition: condOf(r.condition), round: r.round, amount: r.amount };
  }

  /**
   * Partie de 421 terminée (non abandonnée) par un compte : +1 pièce dans la cagnotte, au plus
   * JP_DAILY_GAMES fois par jour et par compte. Renvoie true si la partie a compté.
   */
  function contribute(userId: string | null | undefined): boolean {
    if (!userId) return false;
    try {
      const day = today(new Date(now()));
      const ok = tx(() => {
        const used = (db.prepare('SELECT games FROM jackpot_day WHERE day = ? AND user_id = ?').get(day, userId) as { games: number } | undefined)?.games ?? 0;
        if (used >= JP_DAILY_GAMES) return false;
        db.prepare(`INSERT INTO jackpot_day (day, user_id, games) VALUES (?, ?, 1)
          ON CONFLICT(day, user_id) DO UPDATE SET games = games + 1`).run(day, userId);
        db.prepare('UPDATE jackpot SET amount = amount + 1 WHERE id = 1').run();
        return true;
      });
      if (ok) {
        cache = null;
        // Vieux jours : plus utiles.
        if (Math.random() < 0.02) db.prepare('DELETE FROM jackpot_day WHERE day < ?').run(today(new Date(now() - 3 * 86400_000)));
        changed();
      }
      return ok;
    } catch (e) { console.warn('[jackpot] apport', e); return false; }
  }

  /**
   * Gain : le compte `userId` a rempli la condition `cond` du tirage `round`. Atomique : si un autre
   * gagnant est passé avant (tirage changé), rien. Pièces créditées sur le profil du serveur.
   */
  function win(userId: string, round: number, cond: JpCondition): JackpotWon | null {
    const u = d.store.userById(userId);
    if (!u) return null;
    let out: JackpotWon | null = null;
    try {
      out = tx(() => {
        const r = row();
        if (r.round !== round || r.condition !== cond) return null;
        const amount = r.amount, at = now();
        const p = adjustCoins(d.store.profileOf(u), amount);
        if (!p) return null;
        d.store.saveProfile(u.id, p);
        const next = nextJpCondition(cond);
        db.prepare('INSERT INTO jackpot_wins (user_id, name, amount, condition, at, round) VALUES (?, ?, ?, ?, ?, ?)').run(u.id, u.username, amount, cond, at, round);
        db.prepare(`UPDATE jackpot SET amount = ?, condition = ?, since = ?, round = round + 1,
          last_name = ?, last_amount = ?, last_at = ?, last_condition = ? WHERE id = 1 AND round = ?`)
          .run(JP_SEED, next, at, u.username, amount, at, cond, round);
        return { name: u.username, amount, condition: cond, at, next: toPublic(row()) };
      });
    } catch (e) { console.warn('[jackpot] gain', e); return null; }
    if (!out) return null;
    cache = null;
    const w = out;
    // Textes traduits pour le joueur par shared/i18n/zones/jackpot-server.ts.
    try { d.push?.(userId, 'Jackpot du 421 !', `Vous avez remporté le jackpot : ${w.amount} pièces !`, '/'); } catch (e) { console.warn('[jackpot] push', e); }
    try { d.news?.(`💰 ${w.name} a remporté le jackpot du 421 : ${w.amount} pièces !`); } catch (e) { console.warn('[jackpot] fil', e); }
    for (const f of wonL) { try { f({ ...w, userId }); } catch (e) { console.warn('[jackpot]', e); } }
    changed();
    return w;
  }

  function history(limit = 30) {
    return (db.prepare('SELECT name, amount, condition, at FROM jackpot_wins ORDER BY at DESC, id DESC LIMIT ?').all(limit) as { name: string; amount: number; condition: string; at: number }[])
      .map((h) => ({ ...h, label: JP_LABEL_FR[condOf(h.condition)] }));
  }
  /** Parties ayant alimenté la cagnotte aujourd'hui (administration). */
  function todayGames(): { games: number; accounts: number } {
    const r = db.prepare('SELECT COALESCE(SUM(games), 0) AS g, COUNT(*) AS n FROM jackpot_day WHERE day = ?').get(today(new Date(now()))) as { g: number; n: number };
    return { games: Number(r.g), accounts: Number(r.n) };
  }

  return {
    state, current, contribute, win, history, todayGames,
    onChange: (f: (p: JackpotPublic) => void) => { changeL.add(f); return () => changeL.delete(f); },
    onWon: (f: (w: JackpotWon & { userId: string }) => void) => { wonL.add(f); return () => wonL.delete(f); },
  };
}
export type Jackpot = ReturnType<typeof createJackpot>;

/** GET /api/jackpot (public) et GET /api/admin/jackpot (administration). */
export function jackpotRouter(jp: Jackpot, o: { userFromToken: (t: unknown) => UserRow | undefined; isAdmin: (u: UserRow | undefined) => boolean }) {
  const router = express.Router();
  router.get('/jackpot', (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=3');
    res.json({ ok: true, ...jp.state() });
  });
  router.get('/admin/jackpot', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const h = req.headers.authorization ?? '';
    if (!o.isAdmin(o.userFromToken(h.startsWith('Bearer ') ? h.slice(7) : ''))) { res.status(403).json({ ok: false, error: 'Accès réservé à l’administration.' }); return; }
    const s = jp.current();
    res.json({ ok: true, ...jp.state(), amount: s.amount, conditionLabel: JP_LABEL_FR[s.condition], today: jp.todayGames(), history: jp.history() });
  });
  return router;
}
