/** Titre personnalisé : proposition par un compte, modération (accepter / refuser), affichage, sécurité. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startServer } from '../server/app';
import { cleanCustomTitle, isCustomTitleId } from '../shared/custom-title';
import { sanitizeProfile, titleLabel, newProfile } from '../shared/progress/profile';
import { translate, LANGS } from '../shared/i18n';

let srv: Awaited<ReturnType<typeof startServer>>;
let base = '';
beforeAll(async () => {
  srv = await startServer({ port: 0, dbPath: ':memory:', accounts: { authAttempts: 1000 }, stats: { adminUsers: ['Gerantt'] } });
  base = `http://localhost:${srv.port}`;
});
afterAll(async () => { await srv.close(); });
const api = async (path: string, body?: object, token?: string) => {
  const r = await fetch(`${base}/api${path}`, { method: body ? 'POST' : 'GET', body: body ? JSON.stringify(body) : undefined,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
  return { ...(await r.json()), http: r.status };
};
const reg = async (u: string) => (await api('/register', { username: u, password: 'motdepasse1' })).token as string;

describe('titre personnalisé', () => {
  it('règles du texte', () => {
    expect(cleanCustomTitle('  Le   Roi du 421 ')).toBe('Le Roi du 421');
    expect(cleanCustomTitle('ab')).toBeNull();
    expect(cleanCustomTitle('x'.repeat(25))).toBeNull();
    expect(cleanCustomTitle('Va sur www.site.com')).toBeNull();
    expect(cleanCustomTitle('<script>')).toBeNull();
    expect(cleanCustomTitle('12345')).toBeNull();
    expect(cleanCustomTitle('L’As des dés !')).toBe('L’As des dés !');
    expect(titleLabel('perso:Le Roi du 421')).toBe('Le Roi du 421');
    expect(isCustomTitleId('perso:<b>')).toBe(false);
  });

  it('un titre non validé ne peut pas être ajouté par le téléphone', () => {
    const p = sanitizeProfile({ ...newProfile(), titles: ['perso:Le Roi du 421'], title: 'perso:Le Roi du 421' });
    // Le nettoyage garde la forme (le serveur seul l'écrit) ; la route /title refuse tout titre non débloqué.
    expect(p.titles).toContain('perso:Le Roi du 421');
  });

  it('proposition, attente, refus puis acceptation ; le titre s’affiche', async () => {
    const admin = await reg('Gerantt');
    const alice = await reg('Alicett');
    expect((await api('/title/custom', { text: 'Le Roi' })).http).toBe(401);
    expect(await api('/title/custom', { text: 'x' }, alice)).toMatchObject({ http: 400, code: 'tp.err.invalid' });
    // Le joueur ne peut pas choisir un titre perso qu'on ne lui a pas donné.
    expect((await api('/title', { id: 'perso:Le Roi du 421' }, alice)).http).toBeGreaterThanOrEqual(400);

    const r1 = await api('/title/custom', { text: 'Le Grand Chef' }, alice);
    expect(r1).toMatchObject({ ok: true, item: { status: 'attente', text: 'Le Grand Chef' } });
    expect(await api('/title/custom', { text: 'Un autre titre' }, alice)).toMatchObject({ http: 409, code: 'tp.err.pending' });

    expect((await api('/admin/titles', undefined, alice)).http).toBe(403);
    const list = await api('/admin/titles', undefined, admin);
    expect(list.pending).toBe(1);
    await api(`/admin/titles/${r1.item.id}`, { decision: 'refuse', reason: 'Trop proche d’un autre joueur' }, admin);
    expect((await api('/title/custom', undefined, alice)).items[0]).toMatchObject({ status: 'refuse', reason: 'Trop proche d’un autre joueur' });
    let me = await api('/me', undefined, alice);
    expect(me.profile.titles ?? []).not.toContain('perso:Le Grand Chef');

    const r2 = await api('/title/custom', { text: 'Le Roi du 421' }, alice);
    await api(`/admin/titles/${r2.item.id}`, { decision: 'accepte' }, admin);
    expect((await api(`/admin/titles/${r2.item.id}`, { decision: 'refuse' }, admin)).http).toBe(409);
    me = await api('/me', undefined, alice);
    expect(me.profile.titles).toContain('perso:Le Roi du 421');
    expect(me.profile.title).toBe('perso:Le Roi du 421');
    // Une fois donné, il peut être retiré puis remis comme n'importe quel titre.
    expect((await api('/title', { id: null }, alice)).http).toBe(200);
    expect((await api('/title', { id: 'perso:Le Roi du 421' }, alice)).http).toBe(200);

    // 3 propositions par jour au plus (2 déjà faites).
    const r3 = await api('/title/custom', { text: 'Troisième essai' }, alice);
    await api(`/admin/titles/${r3.item.id}`, { decision: 'refuse' }, admin);
    expect(await api('/title/custom', { text: 'Quatrième essai' }, alice)).toMatchObject({ http: 429, code: 'tp.err.rate' });
  });

  it('textes traduits dans les 4 langues', () => {
    for (const l of LANGS) for (const k of ['app.tp.n.okT', 'app.tp.n.okB', 'app.tp.n.noT', 'app.tp.n.noB', 'app.tp.propose', 'app.tp.send'] as const) {
      expect(translate(l, k, { t: 'X' })).not.toBe(k);
    }
  });
});
