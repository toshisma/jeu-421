/**
 * Titres personnalisés (idée de MoiGentil) : un compte propose un titre, l'équipe le modère.
 *
 *  - Joueur : POST /api/title/custom { text } (une proposition en attente à la fois, 3 par 24 h),
 *    GET /api/title/custom (ses dernières propositions et leur statut).
 *  - À chaque proposition : notification aux administrateurs (ADMIN_USERS).
 *  - Administration : GET /api/admin/titles, POST /api/admin/titles/:id { decision: 'accepte' | 'refuse', reason? }.
 *    Accepté : `perso:<texte>` rejoint les titres du joueur ET devient son titre affiché. Refusé : raison courte
 *    facultative. Dans les deux cas, le joueur est prévenu (notification traduite) ; décision journalisée.
 */
import express, { type Request, type Response } from 'express';
import type { Store, UserRow } from './db';
import { translate, type Lang } from '../shared/i18n';
import { scanMessage } from '../shared/pm-safety';
import { CUSTOM_TITLE_DAILY, CUSTOM_TITLE_PREFIX, cleanCustomTitle, type TitleRequestStatus } from '../shared/custom-title';

const DAY = 86400_000;

export interface CustomTitleDeps {
  store: Store;
  userFromToken: (t: unknown) => UserRow | undefined;
  isAdmin: (u: UserRow | undefined) => boolean;
  log: (by: string, action: string, target: UserRow | null, details: string) => void;
  push: (userId: string, title: string, body: string, url?: string, localize?: (lang: Lang) => { title: string; body: string }) => void;
  notifyAdmins?: (title: string, body: string) => void;
  now?: () => number;
}

interface Row { id: number; user_id: string; text: string; status: TitleRequestStatus; reason: string | null; flags: string; created_at: number; decided_at: number | null; decided_by: string | null }

export function createCustomTitles(d: CustomTitleDeps) {
  const now = d.now ?? Date.now;
  const db = d.store.sqlite;
  db.exec(`
    CREATE TABLE IF NOT EXISTS title_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      text TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'attente',
      reason TEXT,
      flags TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL,
      decided_at INTEGER,
      decided_by TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_title_req_user ON title_requests(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_title_req_status ON title_requests(status, created_at);
  `);
  const router = express.Router();
  const json = express.json({ limit: '4kb' });
  const fail = (res: Response, status: number, code: string, error: string) => { res.status(status).json({ ok: false, code, error }); };
  const viewer = (req: Request) => { const h = req.headers.authorization ?? ''; return d.userFromToken(h.startsWith('Bearer ') ? h.slice(7) : ''); };
  const view = (r: Row) => ({ id: r.id, text: r.text, status: r.status, reason: r.reason, at: r.created_at, decidedAt: r.decided_at });

  router.post('/title/custom', json, (req, res) => {
    const me = viewer(req);
    if (!me) return fail(res, 401, 'tp.err.account', 'Créez un compte pour proposer un titre.');
    const text = cleanCustomTitle(req.body?.text);
    if (!text) return fail(res, 400, 'tp.err.invalid', 'Titre : 3 à 24 caractères, lettres, chiffres et ponctuation simple.');
    const t = now();
    if (db.prepare("SELECT 1 FROM title_requests WHERE user_id = ? AND status = 'attente'").get(me.id)) return fail(res, 409, 'tp.err.pending', 'Une proposition attend déjà la validation.');
    const recent = (db.prepare('SELECT COUNT(*) AS n FROM title_requests WHERE user_id = ? AND created_at > ?').get(me.id, t - DAY) as { n: number }).n;
    if (recent >= CUSTOM_TITLE_DAILY) return fail(res, 429, 'tp.err.rate', 'Trop de propositions aujourd’hui : réessayez demain.');
    const flags = [...new Set(scanMessage(text))].join(',');
    const r = db.prepare("INSERT INTO title_requests (user_id, text, status, flags, created_at) VALUES (?, ?, 'attente', ?, ?)").run(me.id, text, flags, t);
    d.notifyAdmins?.('Titre à valider', `${me.username} propose « ${text} » (Admin → Titres)`);
    res.json({ ok: true, item: view(db.prepare('SELECT * FROM title_requests WHERE id = ?').get(Number(r.lastInsertRowid)) as unknown as Row) });
  });

  router.get('/title/custom', (req, res) => {
    const me = viewer(req);
    if (!me) return fail(res, 401, 'tp.err.account', 'Créez un compte pour proposer un titre.');
    const rows = db.prepare('SELECT * FROM title_requests WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 5').all(me.id) as unknown as Row[];
    res.json({ ok: true, items: rows.map(view) });
  });

  // --- Administration -----------------------------------------------------------------------------
  const admin = express.Router();
  admin.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    const u = viewer(req);
    if (!d.isAdmin(u)) return fail(res, 403, 'tp.err.admin', 'Accès réservé à l’administration.');
    (req as Request & { admin: UserRow }).admin = u!;
    next();
  });
  const pending = () => (db.prepare("SELECT COUNT(*) AS n FROM title_requests WHERE status = 'attente'").get() as { n: number }).n;
  admin.get('/', (_req, res) => {
    const rows = db.prepare(`SELECT t.*, u.username FROM title_requests t LEFT JOIN users u ON u.id = t.user_id
      ORDER BY CASE WHEN t.status = 'attente' THEN 0 ELSE 1 END, t.created_at DESC LIMIT 100`).all() as unknown as (Row & { username: string | null })[];
    res.json({ ok: true, pending: pending(), items: rows.map((r) => ({ ...view(r), username: r.username, flags: r.flags ? r.flags.split(',') : [], decidedBy: r.decided_by })) });
  });
  admin.get('/pending', (_req, res) => res.json({ ok: true, pending: pending() }));
  admin.post('/:id', json, (req, res) => {
    const by = (req as unknown as { admin: UserRow }).admin.username;
    const row = db.prepare('SELECT * FROM title_requests WHERE id = ?').get(Number(req.params.id)) as unknown as Row | undefined;
    if (!row) return fail(res, 404, 'tp.err.none', 'Proposition introuvable.');
    if (row.status !== 'attente') return fail(res, 409, 'tp.err.done', 'Déjà traitée.');
    const decision = req.body?.decision;
    if (decision !== 'accepte' && decision !== 'refuse') return fail(res, 400, 'tp.err.decision', 'Décision inconnue.');
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.replace(/\s+/g, ' ').trim().slice(0, 120) || null : null;
    const target = d.store.userById(row.user_id) ?? null;
    if (decision === 'accepte' && target) {
      const p = d.store.profileOf(target);
      const id = CUSTOM_TITLE_PREFIX + row.text;
      // Un seul titre personnalisé à la fois : le nouveau remplace l'ancien.
      const titles = [...(p.titles ?? []).filter((x) => !x.startsWith(CUSTOM_TITLE_PREFIX)), id];
      d.store.saveProfile(target.id, { ...p, titles, title: id });
    }
    db.prepare('UPDATE title_requests SET status = ?, reason = ?, decided_at = ?, decided_by = ? WHERE id = ?').run(decision, reason, now(), by, row.id);
    d.log(by, 'titre', target, `Titre « ${row.text} » ${decision === 'accepte' ? 'accepté' : 'refusé'}${reason ? ` (${reason})` : ''}`);
    if (target) {
      const loc = (l: Lang) => decision === 'accepte'
        ? { title: translate(l, 'app.tp.n.okT'), body: translate(l, 'app.tp.n.okB', { t: row.text }) }
        : { title: translate(l, 'app.tp.n.noT'), body: translate(l, 'app.tp.n.noB', { t: row.text }) + (reason ? ` (${reason})` : '') };
      const fr = loc('fr');
      d.push(target.id, fr.title, fr.body, '/', loc);
    }
    res.json({ ok: true, pending: pending() });
  });
  router.use('/admin/titles', admin);
  return { router, pending };
}
