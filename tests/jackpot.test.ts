/**
 * Jackpot du 421 : détection des conditions (sec / pas sec, barrages ignorés), apports (comptes seulement,
 * 20 parties par jour), gain unique et atomique (remise à 100, condition suivante), parties solo qui
 * alimentent sans jamais gagner, et une vraie partie en ligne gagnée par un compte (pas par un invité).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io as connect, type Socket } from 'socket.io-client';
import { Store } from '../server/db';
import { createJackpot } from '../server/jackpot';
import { startServer } from '../server/app';
import { JP_CONDITIONS, JP_DAILY_GAMES, JP_SEED, jpMeets, nextJpCondition, type JpCondition, type JpTurn } from '../shared/jackpot';
import { evaluate } from '../shared/combos';
import { DEFAULT_CONFIG } from '../shared/config';
import { currentPlayerId } from '../shared/engine';
import { translateServerText } from '../shared/i18n/server-texts';
import { freeSetup, solo421 } from './rejeu-helpers';

const T = (dice: number[], throws = 1, rolloff = false): JpTurn => ({ kind: evaluate(dice, DEFAULT_CONFIG.values).kind, dice, throws, rolloff });

describe('conditions', () => {
  it('trois as sec : premier lancer seulement', () => {
    expect(jpMeets('trois-as-sec', [T([1, 1, 1])], 2)).toBe(true);
    expect(jpMeets('trois-as-sec', [T([1, 1, 1], 2)], 2)).toBe(false);
    expect(jpMeets('trois-as-sec', [T([1, 1, 1], 1, true)], 2)).toBe(false); // barrage
    expect(jpMeets('trois-as-sec', [T([1, 1, 1]), T([3, 5, 6])], 2)).toBe(false); // c'est le DERNIER tour qui compte
  });
  it('trois six sec', () => {
    expect(jpMeets('brelan-6-sec', [T([6, 6, 6])], 2)).toBe(true);
    expect(jpMeets('brelan-6-sec', [T([6, 6, 6], 3)], 2)).toBe(false);
    expect(jpMeets('brelan-6-sec', [T([5, 5, 5])], 2)).toBe(false);
  });
  it('deux 421 secs de suite (les barrages ne coupent pas, un tour ordinaire si)', () => {
    expect(jpMeets('421-sec-x2', [T([4, 2, 1]), T([1, 2, 4])], 2)).toBe(true);
    expect(jpMeets('421-sec-x2', [T([4, 2, 1], 2), T([4, 2, 1])], 2)).toBe(false);
    expect(jpMeets('421-sec-x2', [T([4, 2, 1]), T([4, 2, 1], 2)], 2)).toBe(false);
    expect(jpMeets('421-sec-x2', [T([4, 2, 1]), T([3, 3, 1]), T([4, 2, 1])], 2)).toBe(false);
    expect(jpMeets('421-sec-x2', [T([4, 2, 1]), T([5, 5, 2], 1, true), T([4, 2, 1])], 2)).toBe(true);
    expect(jpMeets('421-sec-x2', [T([4, 2, 1])], 2)).toBe(false);
    expect(jpMeets('421-sec-x2', [T([4, 2, 1]), T([4, 2, 1], 1, true)], 2)).toBe(false); // le 2e est un barrage
  });
  it('421 sec à 4 joueurs ou plus', () => {
    expect(jpMeets('421-sec-4j', [T([2, 4, 1])], 4)).toBe(true);
    expect(jpMeets('421-sec-4j', [T([2, 4, 1])], 6)).toBe(true);
    expect(jpMeets('421-sec-4j', [T([2, 4, 1])], 3)).toBe(false);
    expect(jpMeets('421-sec-4j', [T([2, 4, 1], 2)], 4)).toBe(false);
  });
  it('nénette gardée puis 421 sec au tour suivant', () => {
    expect(jpMeets('nenette-puis-421', [T([2, 2, 1], 3), T([4, 2, 1])], 2)).toBe(true);
    expect(jpMeets('nenette-puis-421', [T([2, 2, 1]), T([4, 2, 1], 2)], 2)).toBe(false);
    expect(jpMeets('nenette-puis-421', [T([2, 2, 1]), T([6, 5, 1]), T([4, 2, 1])], 2)).toBe(false);
    expect(jpMeets('nenette-puis-421', [T([4, 2, 1])], 2)).toBe(false);
  });
  it('rotation : jamais deux fois la même, toutes y passent', () => {
    let c: JpCondition = JP_CONDITIONS[0];
    const seen = new Set<JpCondition>([c]);
    for (let i = 0; i < JP_CONDITIONS.length * 2; i++) { const n = nextJpCondition(c); expect(n).not.toBe(c); seen.add(n); c = n; }
    expect(seen.size).toBe(JP_CONDITIONS.length);
  });
  it('messages du serveur traduits', () => {
    expect(translateServerText('en', 'Jackpot du 421 !')).toBe('421 Jackpot!');
    expect(translateServerText('de', 'Vous avez remporté le jackpot : 250 pièces !')).toBe('Du hast den Jackpot geknackt: 250 Münzen!');
    expect(translateServerText('nl', '💰 Ana a remporté le jackpot du 421 : 250 pièces !')).toBe('💰 Ana heeft de 421-jackpot gewonnen: 250 munten!');
    expect(translateServerText('en', 'Ana remporte le jackpot du 421 : 250 pièces !')).toBe('Ana wins the 421 jackpot: 250 coins!');
  });
});

describe('serveur (module)', () => {
  const setup = () => {
    const store = new Store(':memory:');
    let clock = Date.parse('2026-12-02T10:00:00Z');
    const pushes: { userId: string; title: string; body: string }[] = [];
    const news: string[] = [];
    const jp = createJackpot({ store, now: () => clock, push: (userId, title, body) => pushes.push({ userId, title, body }), news: (t) => news.push(t) });
    const users = ['Ana', 'Bert'].map((n, i) => store.createUser({ id: `u${i}`, username: n, passHash: 'x', recoveryHash: 'x' }));
    return { store, jp, users, pushes, news, at: (iso: string) => { clock = Date.parse(iso); } };
  };
  it('création : 100 pièces, première condition « trois as sec »', () => {
    const { jp } = setup();
    expect(jp.state()).toMatchObject({ amount: JP_SEED, condition: 'trois-as-sec', last: null });
  });
  it('apports : comptes seulement, 20 parties par jour et par compte, sans plafond de cagnotte', () => {
    const { jp, users, at } = setup();
    expect(jp.contribute(null)).toBe(false);
    expect(jp.contribute(undefined)).toBe(false);
    for (let i = 0; i < JP_DAILY_GAMES; i++) expect(jp.contribute(users[0].id)).toBe(true);
    expect(jp.contribute(users[0].id)).toBe(false);
    expect(jp.contribute(users[1].id)).toBe(true);
    expect(jp.current().amount).toBe(JP_SEED + JP_DAILY_GAMES + 1);
    at('2026-12-03T10:00:00Z'); // lendemain (Bruxelles)
    expect(jp.contribute(users[0].id)).toBe(true);
    expect(jp.current().amount).toBe(JP_SEED + JP_DAILY_GAMES + 2);
  });
  it('gain : pièces créditées une fois, remise à 100, condition suivante, fil et notification', () => {
    const { store, jp, users, pushes, news } = setup();
    for (let i = 0; i < 5; i++) jp.contribute(users[1].id);
    const before = store.profileOf(store.userById(users[0].id)!).coins;
    const cur = jp.current();
    const w = jp.win(users[0].id, cur.round, cur.condition);
    expect(w).toMatchObject({ name: 'Ana', amount: 105, condition: 'trois-as-sec' });
    expect(store.profileOf(store.userById(users[0].id)!).coins).toBe(before + 105);
    expect(jp.state()).toMatchObject({ amount: JP_SEED, condition: '421-sec-x2', last: { name: 'Ana', amount: 105, condition: 'trois-as-sec' } });
    // Même tirage rejoué : rien de plus.
    expect(jp.win(users[0].id, cur.round, cur.condition)).toBeNull();
    expect(store.profileOf(store.userById(users[0].id)!).coins).toBe(before + 105);
    expect(jp.history()).toHaveLength(1);
    expect(pushes).toEqual([{ userId: users[0].id, title: 'Jackpot du 421 !', body: 'Vous avez remporté le jackpot : 105 pièces !' }]);
    expect(news).toEqual(['💰 Ana a remporté le jackpot du 421 : 105 pièces !']);
  });
  it('deux gagnants au même moment : un seul emporte la cagnotte', () => {
    const { store, jp, users } = setup();
    const c0 = store.profileOf(store.userById(users[0].id)!).coins, c1 = store.profileOf(store.userById(users[1].id)!).coins;
    const cur = jp.current();
    const a = jp.win(users[0].id, cur.round, cur.condition);
    const b = jp.win(users[1].id, cur.round, cur.condition);
    expect(a).not.toBeNull();
    expect(b).toBeNull();
    expect(store.profileOf(store.userById(users[0].id)!).coins).toBe(c0 + JP_SEED);
    expect(store.profileOf(store.userById(users[1].id)!).coins).toBe(c1);
    expect(jp.history()).toHaveLength(1);
    // Une ancienne condition ne gagne plus rien non plus.
    expect(jp.win(users[1].id, cur.round + 1, cur.condition)).toBeNull();
  });
});

// --- Serveur complet : parties en ligne et solo ----------------------------------------------------
const dieOf = new Map<string, number>();
let srv: Awaited<ReturnType<typeof startServer>>;
let base = '';
beforeAll(async () => {
  srv = await startServer({
    port: 0, dbPath: ':memory:', accounts: { authAttempts: 1000, minSoloMs: 0 }, turnTimeoutMs: 60_000, disconnectGraceMs: 100,
    autoPlayDelayMs: 30, rollGraceMs: 0, stopGraceMs: 0, testDie: (pid) => dieOf.get(pid) ?? 3,
  });
  base = `http://localhost:${srv.port}`;
});
afterAll(async () => { await srv.close(); });

interface C { s: Socket; id: string; token: string; table: unknown[]; won: unknown[] }
const client = (path = '') => new Promise<C>((resolve) => {
  const c: C = { s: connect(`${base}${path}`, { transports: ['websocket'], forceNew: true }), id: '', token: '', table: [], won: [] };
  c.s.on('jackpot:table', (d: unknown) => c.table.push(d));
  c.s.on('jackpot:won', (d: unknown) => c.won.push(d));
  c.s.on('connect', () => resolve(c));
});
const emit = (c: C, ev: string, p: object = {}) => new Promise<any>((res) => c.s.emit(ev, p, res));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(fn: () => boolean, ms = 8000) { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error('délai dépassé'); await wait(10); } }
async function api(path: string, body?: unknown, token?: string) {
  const r = await fetch(`${base}/api${path}`, {
    method: body ? 'POST' : 'GET', body: body ? JSON.stringify(body) : undefined,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  return r.json();
}
let seq = 0;
async function account(prefix: string) {
  const username = `${prefix}${++seq}`;
  const acc = await api('/register', { username, password: 'motdepasse1' });
  return { username, userId: srv.store.userByName(username)!.id, token: acc.token as string };
}
const SUDDEN = { variant: 'manches', rounds: 1, maxThrows: 1, turnSeconds: 0 };
async function table(seats: { name: string; token?: string }[]) {
  const cs = await Promise.all(seats.map(() => client()));
  const a = await emit(cs[0], 'room:create', { name: seats[0].name, auth: seats[0].token, config: SUDDEN, table: { stake: 0, maxPlayers: seats.length, visibility: 'private' } });
  cs[0].id = a.playerId;
  for (let i = 1; i < seats.length; i++) {
    const j = await emit(cs[i], 'room:join', { code: a.code, name: seats[i].name, auth: seats[i].token });
    cs[i].id = j.playerId;
    await emit(cs[i], 'room:ready', { ready: true });
  }
  expect((await emit(cs[0], 'room:start')).ok).toBe(true);
  return { cs, code: a.code as string };
}
async function playOut(cs: C[], code: string) {
  await until(() => {
    const r = srv.rooms.get(code);
    if (!r?.game || r.game.phase === 'fini') return true;
    const pid = currentPlayerId(r.game)!;
    const c = cs.find((x) => x.id === pid);
    if (c && r.game.throwsUsed === 0) void emit(c, 'game:roll', { keep: [false, false, false], version: r.game.version });
    else if (c) void emit(c, 'game:stop', { version: r.game.version });
    return false;
  });
  await wait(50);
}

describe('parties en ligne et solo', () => {
  it('GET /api/jackpot', async () => {
    const r = await api('/jackpot');
    expect(r).toMatchObject({ ok: true, amount: JP_SEED, condition: 'trois-as-sec', last: null });
  });

  it('un invité qui fait trois as sec ne gagne rien ; la partie du compte alimente la cagnotte', async () => {
    const acc = await account('Jg');
    const { cs, code } = await table([{ name: 'Invite' }, { name: acc.username, token: acc.token }]);
    dieOf.set(cs[0].id, 1); // l'invité : trois as sec
    dieOf.set(cs[1].id, 3);
    await playOut(cs, code);
    expect(srv.accounts.jackpot.history()).toHaveLength(0);
    expect(srv.accounts.jackpot.current()).toMatchObject({ amount: JP_SEED + 1, condition: 'trois-as-sec' }); // seul le compte a alimenté
    for (const c of cs) c.s.disconnect();
  });

  it('un compte qui fait trois as sec en ligne emporte tout, la table fait la fête, tout le monde est prévenu', async () => {
    const a = await account('Jw'), b = await account('Jw');
    const watcher = await client('/presence');
    const amount = srv.accounts.jackpot.current().amount;
    const coins0 = srv.accounts.coinsOf(a.userId);
    const { cs, code } = await table([{ name: a.username, token: a.token }, { name: b.username, token: b.token }]);
    dieOf.set(cs[0].id, 1);
    dieOf.set(cs[1].id, 1); // l'autre fait aussi trois as sec, mais trop tard : la condition a changé
    await playOut(cs, code);
    await until(() => watcher.won.length > 0 && cs.every((c) => c.table.length > 0));
    const h = srv.accounts.jackpot.history();
    expect(h).toHaveLength(1);
    const first = srv.rooms.get(code)!.game!.history.find((x) => x.throwIndex === 1)!.playerId;
    const winner = first === cs[0].id ? a : b;
    expect(h[0]).toMatchObject({ name: winner.username, amount, condition: 'trois-as-sec' });
    expect(srv.accounts.jackpot.current().condition).toBe('421-sec-x2');
    // Gagnant : la cagnotte en plus de la récompense de la partie.
    if (winner === a) expect(srv.accounts.coinsOf(a.userId) - coins0).toBeGreaterThanOrEqual(amount);
    expect(watcher.won[0]).toMatchObject({ name: winner.username, amount, condition: 'trois-as-sec' });
    expect(cs[0].table[0]).toMatchObject({ name: winner.username, amount });
    // Après le gain, les deux parties terminées ont alimenté la nouvelle cagnotte.
    expect(srv.accounts.jackpot.current().amount).toBe(JP_SEED + 2);
    const feed = await api('/feed');
    expect(feed.feed.map((f: { text: string }) => f.text)).toContain(`💰 ${winner.username} a remporté le jackpot du 421 : ${amount} pièces !`);
    for (const c of [...cs, watcher]) c.s.disconnect();
  });

  it('solo rejoué par le serveur : alimente (+1) mais ne gagne jamais ; solo non vérifié : rien', async () => {
    const acc = await account('Js');
    const before = srv.accounts.jackpot.current().amount;
    const wins = srv.accounts.jackpot.history().length;
    const r = await solo421((p, b, t) => api(p, b, t), acc.token, { setup: freeSetup(1, 'facile') });
    expect(r.end.verified).toBe(true);
    expect(srv.accounts.jackpot.current().amount).toBe(before + 1);
    expect(srv.accounts.jackpot.history()).toHaveLength(wins);
    // Ancien chemin (sans décisions) : pas d'apport.
    const st = await api('/solo/start', {}, acc.token);
    const e = await api('/solo/end', { gameToken: st.gameToken, won: true, rounds: 5, opponents: 1 }, acc.token);
    expect(e.verified).toBe(false);
    expect(srv.accounts.jackpot.current().amount).toBe(before + 1);
  });
});
