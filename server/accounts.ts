/**
 * Comptes joueurs (facultatifs) : inscription, connexion, progression, boutique, défis,
 * classement et amis. Le serveur est l'autorité : pièces, XP et achats sont calculés ici.
 *
 * Sécurité :
 *  - mots de passe et codes de récupération hachés avec scrypt (sel aléatoire) ;
 *  - jetons de session aléatoires (256 bits), seule leur empreinte SHA-256 est stockée ;
 *  - limite de tentatives par adresse IP sur l'inscription, la connexion et la récupération ;
 *  - entrées validées et bornées ; suppression complète du compte possible.
 */
import { repOf } from '../shared/progress/repu';
import express, { type Request, type Response, type NextFunction } from 'express';
import { INVITE_DICE, INVITE_SET_FRIENDS, INVITE_SET_GAMES } from '../shared/progress/dice-collection';
import { createHash, randomBytes, randomInt, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { Store, photoUrl, toPublic, type UserRow } from './db';
import { accessoryEmoji } from '../shared/progress/catalog';
import { challengeReward, playChallenge } from '../shared/challenge';
import { PHRASES } from '../shared/protocol';
import {
  adjustCoins, applyGameEnd, applyPot, applyTournament, buy, claimDaily, claimPassTier, completeTutorial, setTitle, titleLabel, addSeasonPoints, REWARDS,
  LEAGUES, LEAGUE_DEMOTE, LEAGUE_PRIZES, ALBUM_KEYS, CLUB_CHEST, CLUB_COST, CLUB_EMBLEMS, CLUB_MAX, doPrestige, PRESTIGE_LEVEL, LEAGUE_PROMOTE, LEAGUE_SIZE, REFERRAL_BONUS, REFERRAL_GAMES, REFERRAL_BAGS_MAX, RETURN_DAYS, openChest, claimQuest, equip, levelInfo, rewardFor, sanitizeProfile, newProfile,
  applyPlainReward, openBag, craftDie, setShowcase, collectionCount, equipFx, BAGS_MAX, capGuestImport, WELCOME_BAGS,
  type Profile, type RewardContext,
} from '../shared/progress/profile';
import { SEASONS } from '../shared/progress/dice-collection';
import { CAPSULES } from '../shared/cards/catalog';
import { createSocial } from './social';
import { createJackpot } from './jackpot';
import type { VerifiedGame } from './bistrots';
import { createMessages } from './messages';
import { muteText } from '../shared/moderation';
import { createDiscord } from './discord';
import { createCards } from './cards';
import { createCfEnigme } from './cf-enigme';
import { createFetes } from './fetes';
import { applyFetesGame, feteBoss } from '../shared/progress/fetes';
import { cfCoinReward } from '../shared/cards/progress';
import type { CfLevel } from '../shared/cards/ai';
import { DIVISIONS, SEASON_DIE_FROM, SEASON_TITLE_FROM, divisionIndex, divisionOf, nextSeasonStart, seasonDelta, seasonOf } from '../shared/season';
import { today } from '../shared/progress/quests';
import { createSerie } from './serie';
import { createSoloWeek } from './solo-week';
import { bossOfWeek } from '../shared/progress/boss';
import { adminNameList, usernameProblem } from '../shared/names';
import type { ComboKind } from '../shared/combos';
import type { Difficulty } from '../shared/ai';
import { applyDixMilleGame, dixMilleBagRoll, dixMilleOnlineReward, dixMilleReward } from '../shared/dixmille/reward';
import type { DmLevel } from '../shared/dixmille/engine';
import { applyPokerGame, pokerOnlineReward, pokerReward } from '../shared/pokermenteur/reward';
import type { PmLevel } from '../shared/pokermenteur/engine';
import { tdcSoloStart, tdcSoloEnd } from './comptoirs';
import { cdmDmStart, cdmDmEnd } from './camp-dm'; // Route des Auberges (campagne du Courtisan)
import { cpmPokerStart, cpmPokerEnd } from './camp-pm'; // campagne du Poker menteur « Les Arrière-salles »
import { reputation as tdcReputation } from '../shared/progress/comptoirs';
import { createRejeu, applyUnverified } from './solo-replay';
import { replay421, setup421For, type Setup421 } from '../shared/rejeu/r421';
import { replayDm, setupDmFrom, type SetupDm } from '../shared/rejeu/dixmille';
import { replayPm, setupPmFrom, type SetupPm } from '../shared/rejeu/poker';
import { kind421, soloEnd as statSoloEnd, soloStart as statSoloStart, variant421 } from './games-stats'; // statistiques admin par jeu

export interface AccountsOptions {
  /** Pour les tests : configuration et appel Discord simulés. */
  discord?: { env?: Record<string, string | undefined>; api?: (code: string, redirect: string) => Promise<{ id: string; guilds: string[] }> };
  /** Durée minimale d'une partie solo pour être récompensée (anti-triche basique). */
  minSoloMs?: number;
  /** Pseudos réservés à l'inscription (administrateurs) ; par défaut, la variable ADMIN_USERS. */
  adminUsers?: string[];
  /** Parties solo récompensées par jour et par compte. */
  soloDailyCap?: number;
  /** Tentatives d'authentification par IP et par fenêtre de 10 minutes. */
  authAttempts?: number;
  /** Tirage des boosters Coups Fourrés (tests) ; par défaut cryptographique. */
  cardsRng?: () => number;
  /** Horloge (tests des ligues). */
  now?: () => number;
  /** Tournée des comptoirs : délai minimal par manche pour la vraisemblance (tests). */
  tdcRoundMs?: number;
  /** Partie solo d'un compte réellement terminée (statistiques). */
  onSoloFinished?: (g: { id: string; userId: string; startedAt: number; opponents: number; won: boolean }) => void;
  /** Classement solo de la semaine : clôture vérifiée toutes les … ms (0 = jamais, tests). */
  soloWeekRollMs?: number;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function scryptHash(secret: string): Promise<string> {
  const salt = randomBytes(16);
  return new Promise((resolve, reject) => scrypt(secret, salt, 64, (err, key) =>
    err ? reject(err) : resolve(`s1$${salt.toString('base64')}$${key.toString('base64')}`)));
}
function scryptVerify(secret: string, stored: string): Promise<boolean> {
  const [v, salt, hash] = stored.split('$');
  if (v !== 's1' || !salt || !hash) return Promise.resolve(false);
  const expected = Buffer.from(hash, 'base64');
  return new Promise((resolve) => scrypt(secret, Buffer.from(salt, 'base64'), expected.length, (err, key) =>
    resolve(!err && key.length === expected.length && timingSafeEqual(key, expected))));
}
const sha = (t: string) => createHash('sha256').update(t).digest('hex');
const newRecoveryCode = () => Array.from({ length: 4 }, () =>
  Array.from({ length: 4 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('')).join('-');

function publicProfile(u: UserRow, p: Profile) {
  return { user: toPublic(u), profile: p };
}

export function createAccounts(store: Store, opts: AccountsOptions = {}) {
  // Série de jours joués : comptée par le serveur à chaque partie terminée (voir leagueGain).
  const serie = createSerie({ store, now: () => opts.now?.() ?? Date.now() });
  // Classement solo de la semaine (victoires contre l'ordinateur vérifiées par le serveur, 4 jeux).
  const soloWeek = createSoloWeek({ store, now: () => opts.now?.() ?? Date.now(), push: (u, t, b, url) => void social.push(u, t, b, url), rollEveryMs: opts.soloWeekRollMs });
  // Jackpot du 421 (server/jackpot.ts) : alimenté par les parties terminées des comptes, gagné en ligne seulement.
  const jackpot = createJackpot({ store, now: () => opts.now?.() ?? Date.now(), push: (u, t, b, url) => void social.push(u, t, b, url), news: (t) => news(t) });
  const MIN_SOLO = opts.minSoloMs ?? 20_000;
  const SOLO_CAP = opts.soloDailyCap ?? 40;
  const ATTEMPTS = opts.authAttempts ?? 12;
  const admins = adminNameList(opts.adminUsers);
  const router = express.Router();
  // Parties solo en cours : gardées en base, pour survivre à un redémarrage du serveur (mise à jour).
  const soloGames = {
    set: (token: string, v: { userId: string; startedAt: number; boss: string | null }) => {
      store.soloTokenSet(token, v.userId, v.startedAt, v.boss);
      // Au plus 3 parties solo ouvertes par compte : une nouvelle partie remplace la plus ancienne
      // (évite qu'un compte accumule des centaines de parties à faire rejouer d'un coup).
      rejeu.drop(store.soloTokenTrimUser(v.userId, 3));
    },
    get: (token: string) => store.soloTokenGet(token),
    delete: (token: string) => store.soloTokenDelete(token),
    prune: (before: number) => store.soloTokenPrune(before),
  };
  const attempts = new Map<string, { n: number; since: number }>();
  // Parties solo rejouées par le serveur : graine et table notées au début (server/solo-replay.ts).
  const rejeu = createRejeu(store);

  // CORS : l'application mobile appelle l'API depuis une autre origine. Les jetons voyagent dans
  // l'en-tête Authorization (pas de cookie), donc autoriser toutes les origines est sans risque.
  router.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Day');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') { res.sendStatus(204); return; }
    next();
  });
  // Photos de profil (256 × 256, en base64) : jusqu'à 200 ko ; le reste : 32 ko.
  const jsonSmall = express.json({ limit: '32kb' }), jsonPhoto = express.json({ limit: '200kb' });
  router.use((req, res, next) => (req.path === '/me/photo' ? jsonPhoto : jsonSmall)(req, res, next));

  const fail = (res: Response, status: number, error: string) => { res.status(status).json({ ok: false, error }); };

  function limited(req: Request): boolean {
    const ip = req.ip ?? 'inconnu';
    const now = Date.now();
    const a = attempts.get(ip);
    if (!a || now - a.since > 10 * 60_000) { attempts.set(ip, { n: 1, since: now }); return false; }
    a.n++;
    return a.n > ATTEMPTS;
  }

  function userFromToken(token: unknown): UserRow | undefined {
    if (typeof token !== 'string' || token.length < 20 || token.length > 100) return undefined;
    return store.sessionUser(sha(token));
  }
  function auth(req: Request, res: Response, next: NextFunction) {
    const h = req.headers.authorization ?? '';
    const u = userFromToken(h.startsWith('Bearer ') ? h.slice(7) : '');
    if (!u) return fail(res, 401, 'Session expirée : reconnectez-vous.');
    (req as Request & { user: UserRow }).user = u;
    next();
  }
  const userOf = (req: Request) => (req as Request & { user: UserRow }).user;
  const startSession = (userId: string) => {
    const token = randomBytes(32).toString('base64url');
    store.createSession(sha(token), userId);
    return token;
  };

  // --- Inscription / connexion ---------------------------------------------------------------
  /**
   * Progression d'invité reprise à l'inscription. Elle vient du navigateur, donc elle est plafonnée
   * (capGuestImport : pièces, niveau, objets, statistiques, sacs…). Les dés de collection, eux, ne se
   * créent que sur le serveur (un invité garde ses sacs, il les ouvre avec son compte) : on ne reprend
   * ni dés de collection ni éclats d'un appareil.
   */
  const importGuest = (p: Profile): Profile => capGuestImport(p);
  router.post('/register', async (req, res) => {
    if (limited(req)) return fail(res, 429, 'Trop de tentatives, réessayez dans quelques minutes.');
    const { username, password, guestProfile } = req.body ?? {};
    const name = typeof username === 'string' ? username.trim().normalize('NFC') : '';
    const nameIssue = usernameProblem(name, admins);
    if (nameIssue) return fail(res, 400, nameIssue);
    if (typeof password !== 'string' || password.length < 8 || password.length > 200)
      return fail(res, 400, 'Mot de passe : au moins 8 caractères.');
    if (store.userByName(name)) return fail(res, 409, 'Ce pseudo est déjà pris.');
    const recoveryCode = newRecoveryCode();
    // La progression d'invité de cet appareil est reprise une fois, à la création du compte.
    const imported = guestProfile ? importGuest(sanitizeProfile(guestProfile)) : newProfile();
    // Cadeau de bienvenue : 3 sacs de dés (en plus des sacs repris, ≤ 10 + 3, loin du plafond de 99).
    // Les 3 boosters de Coups Fourrés sont donnés à la découverte du mode (server/cards.ts, discover).
    const profile: Profile = { ...imported, bags: Math.min(BAGS_MAX, (imported.bags ?? 0) + WELCOME_BAGS) };
    const u = store.createUser({ id: randomUUID(), username: name, passHash: await scryptHash(password), recoveryHash: await scryptHash(recoveryCode), profile });
    // Parrainage : pseudo de l'ami qui a invité (facultatif).
    const ref = typeof req.body?.referrer === 'string' ? store.userByName(req.body.referrer.trim()) : undefined;
    if (ref && ref.id !== u.id) {
      store.setReferrer(u.id, ref.id);
      // Seules les parties jouées avec le compte comptent pour le parrainage (pas la progression d'invité reprise).
      store.saveProfile(u.id, { ...profile, refBase: profile.stats.played });
    }
    res.json({ ok: true, token: startSession(u.id), recoveryCode, welcome: { bags: WELCOME_BAGS, boosters: CAPSULES.welcomeBoosters }, ...publicProfile(u, profile) });
  });

  router.post('/login', async (req, res) => {
    if (limited(req)) return fail(res, 429, 'Trop de tentatives, réessayez dans quelques minutes.');
    const { username, password } = req.body ?? {};
    const u = typeof username === 'string' ? store.userByName(username.trim()) ?? store.userByName(username.trim().normalize('NFC')) : undefined;
    // Même délai et même message que le compte existe ou non.
    const ok = await scryptVerify(typeof password === 'string' ? password : '', u?.pass_hash ?? 's1$AAAA$AAAA');
    if (!u || !ok) return fail(res, 401, 'Pseudo ou mot de passe incorrect.');
    res.json({ ok: true, token: startSession(u.id), ...publicProfile(u, store.profileOf(u)) });
  });

  router.post('/recover', async (req, res) => {
    if (limited(req)) return fail(res, 429, 'Trop de tentatives, réessayez dans quelques minutes.');
    const { username, recoveryCode, newPassword } = req.body ?? {};
    const u = typeof username === 'string' ? store.userByName(username.trim()) : undefined;
    const code = typeof recoveryCode === 'string' ? recoveryCode.trim().toUpperCase() : '';
    const ok = await scryptVerify(code, u?.recovery_hash ?? 's1$AAAA$AAAA');
    if (!u || !ok) return fail(res, 401, 'Pseudo ou code de récupération incorrect.');
    if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 200)
      return fail(res, 400, 'Mot de passe : au moins 8 caractères.');
    const fresh = newRecoveryCode(); // un code ne sert qu'une fois
    store.setPassword(u.id, await scryptHash(newPassword), await scryptHash(fresh));
    res.json({ ok: true, token: startSession(u.id), recoveryCode: fresh, ...publicProfile(u, store.profileOf(u)) });
  });

  router.post('/logout', auth, (req, res) => {
    store.deleteSession(sha((req.headers.authorization ?? '').slice(7)));
    res.json({ ok: true });
  });

  router.get('/me', auth, (req, res) => {
    rollSeasons(); // fin de saison éventuelle : récompenses versées avant de renvoyer le profil
    const u = store.userById(userOf(req).id)!;
    let p = store.profileOf(u);
    // Retour après quelques jours d'absence : un sac de dés offert. La visite est notée au plus une fois par heure.
    const t = opts.now?.() ?? Date.now();
    const welcomeBack = !!p.lastVisit && t - p.lastVisit >= RETURN_DAYS * 86400_000;
    if (welcomeBack || !p.lastVisit || t - p.lastVisit > 3600_000) {
      p = { ...p, lastVisit: t, ...(welcomeBack ? { bags: Math.min(BAGS_MAX, (p.bags ?? 0) + 1) } : {}) };
      store.saveProfile(u.id, p);
    }
    res.json({ ok: true, ...publicProfile(u, p), rank: store.rankOf(u), welcomeBack });
  });

  /** Suppression définitive et immédiate du compte et de toutes ses données. */
  router.delete('/me', auth, async (req, res) => {
    const u = userOf(req);
    if (!(await scryptVerify(String(req.body?.password ?? ''), u.pass_hash))) return fail(res, 401, 'Mot de passe incorrect.');
    store.deleteUser(u.id);
    res.json({ ok: true });
  });

  // --- Boutique et défis -------------------------------------------------------------------------
  const mutate = (req: Request, res: Response, fn: (p: Profile) => Profile | null, error: string) => {
    const u = userOf(req);
    const next = fn(store.profileOf(u));
    if (!next) return fail(res, 400, error);
    store.saveProfile(u.id, next);
    res.json({ ok: true, profile: next });
  };
  router.post('/shop/buy', auth, (req, res) => mutate(req, res, (p) => {
    const b = buy(p, String(req.body?.id ?? ''), today());
    return b ? equip(b, String(req.body.id)) : null;
  }, 'Achat impossible (pièces ou niveau insuffisants).'));
  router.post('/shop/equip', auth, (req, res) => mutate(req, res, (p) => equip(p, String(req.body?.id ?? '')), 'Objet non possédé.'));

  // --- Dés de collection : tirage fait ici (hasard cryptographique), jamais par le navigateur ---
  // --- Fil d'actualité : les beaux moments du comptoir, gardés en base (30 derniers). -------------
  let feed: { text: string; at: number }[] = (() => { try { return JSON.parse(store.getMeta('feed') ?? '[]'); } catch { return []; } })();
  const news = (text: string) => {
    feed = [{ text, at: Date.now() }, ...feed].slice(0, 30);
    store.setMeta('feed', JSON.stringify(feed));
  };
  router.get('/feed', (_req, res) => { res.setHeader('Cache-Control', 'no-store'); res.json({ ok: true, feed: feed.slice(0, 12) }); });
  // Uniquement des parties vérifiées par le serveur : une partie solo annoncée par le téléphone n'y publie rien.
  const gameNews = (name: string, won: boolean, mode: 'online', count421: number) => {
    if (count421 >= 2) news(`🎲 ${name} a sorti ${count421} fois 4-2-1 dans la même partie !`);
    else if (count421 === 1 && won) news(`🎲 ${name} a gagné avec un 4-2-1 !`);
    else if (won && mode === 'online') news(`🍻 ${name} a remporté une partie en ligne`);
  };

  router.post('/bags/open', auth, (req, res) => {
    const u = userOf(req);
    const r = openBag(store.profileOf(u), undefined, today()); // jour du serveur : fève de la galette des rois
    if (!r) return fail(res, 400, 'Aucun sac à ouvrir.');
    store.saveProfile(u.id, r.profile);
    if (r.result.feve) news(`👑 ${u.username} a trouvé la fève de la galette des rois !`);
    if (r.result.shiny) news(`✨ ${u.username} a trouvé un dé brillant !`);
    else if (r.result.rarity === 'legendaire') news(`✨ ${u.username} a sorti un dé légendaire d’un sac !`);
    else if (r.result.rarity === 'epique') news(`✨ ${u.username} a sorti un dé épique`);
    res.json({ ok: true, profile: r.profile, result: r.result });
  });
  router.post('/collection/craft', auth, (req, res) =>
    mutate(req, res, (p) => craftDie(p, String(req.body?.id ?? '')), 'Pas assez d’éclats, ou dé déjà possédé.'));
  router.post('/collection/fx', auth, (req, res) => {
    const kind = req.body?.kind === 'fete' ? 'fete' : 'trainee';
    const id = req.body?.id == null ? null : String(req.body.id);
    mutate(req, res, (p) => equipFx(p, kind, id), 'Effet non possédé.');
  });
  router.post('/collection/showcase', auth, (req, res) =>
    mutate(req, res, (p) => setShowcase(p, Array.isArray(req.body?.ids) ? req.body.ids.map(String) : []), 'Vitrine invalide.'));
  router.post('/quests/claim', auth, (req, res) =>
    mutate(req, res, (p) => claimQuest(p, String(req.body?.id ?? ''), today())?.profile ?? null, 'Défi non accompli.'));

  router.post('/prestige', auth, (req, res) =>
    mutate(req, res, (p) => doPrestige(p), `Le prestige s'ouvre au niveau ${PRESTIGE_LEVEL}.`));

  // --- Série de connexions, pass de saison, titres, partie guidée ---------------------------------
  router.post('/chest/open', auth, (req, res) => {
    const u = userOf(req);
    const r = openChest(store.profileOf(u));
    if (!r) return fail(res, 409, 'Le coffre se recharge 24 h après chaque ouverture.');
    store.saveProfile(u.id, r.profile);
    res.json({ ok: true, coins: r.coins, bag: r.bag, profile: store.profileOf(store.userById(u.id)!) });
  });
  router.post('/daily/claim', auth, (req, res) =>
    mutate(req, res, (p) => claimDaily(p, today())?.profile ?? null, 'Récompense du jour déjà récupérée.'));
  router.post('/season/claim', auth, (req, res) =>
    mutate(req, res, (p) => claimPassTier(p, Number(req.body?.tier), today())?.profile ?? null, 'Palier pas encore atteint.'));
  router.post('/title', auth, (req, res) =>
    mutate(req, res, (p) => setTitle(p, req.body?.id == null ? null : String(req.body.id)), 'Titre non débloqué.'));
  router.post('/tutorial/done', auth, (req, res) =>
    mutate(req, res, (p) => completeTutorial(p), 'Partie guidée déjà récompensée.'));

  // --- Défi du jour : le serveur rejoue les décisions et calcule le score officiel ---------------
  router.post('/challenge/submit', auth, (req, res) => {
    const u = userOf(req);
    const day = today();
    const result = playChallenge(day, req.body?.decisions);
    if (!result) return fail(res, 400, 'Partie du défi invalide.');
    if (!store.challengeAdd(day, u.id, result.points, result.throws)) return fail(res, 409, 'Vous avez déjà joué le défi du jour.');
    const r = challengeReward(result.points);
    const p0 = store.profileOf(u);
    const before = levelInfo(p0.xp).level, after = levelInfo(p0.xp + r.xp).level;
    let bonus = 0;
    for (let l = before + 1; l <= after; l++) bonus += REWARDS.levelBonus(l);
    const profile = addSeasonPoints({ ...p0, xp: p0.xp + r.xp, coins: p0.coins + r.coins + bonus }, r.xp, day);
    store.saveProfile(u.id, profile);
    leagueGain(u.id, r.xp);
    res.json({ ok: true, result, reward: r, profile, ...store.challengeRank(day, u.id) });
  });
  router.get('/challenge/board', auth, (req, res) => {
    const u = userOf(req);
    const day = today();
    const mine = store.challengeOf(day, u.id);
    res.json({ ok: true, day, top: store.challengeTop(day), total: store.challengeCount(day), mine: mine ? { points: mine.points, throws: mine.throws, ...store.challengeRank(day, u.id) } : null });
  });

  // --- Parties solo (jouées sur l'appareil, rejouées par le serveur) -------------------------------
  // Jeton de début de partie, durée minimale, plafond quotidien. Depuis la 0.56, le serveur note la table
  // et donne une graine au début ; à la fin, il rejoue les décisions du joueur (shared/rejeu) et calcule
  // lui-même victoire, place, combinaisons, étoiles, patron. Sans rejeu possible (ancienne version du jeu) :
  // récompense de base plafonnée seulement (server/solo-replay.ts). Le classement ne compte que l'en ligne.
  router.post('/solo/start', auth, (req, res) => {
    const token = randomBytes(18).toString('base64url');
    // Patron : seulement celui de la semaine (jour du serveur), noté dès le début de la partie.
    // Tournée des comptoirs : bistrot ouvert pour ce compte, noté dans le jeton (« tdc:<bistrot> », jamais un patron).
    const tdc = tdcSoloStart(store.profileOf(userOf(req)), req.body?.tdc);
    // … ou le patron de la semaine, ou l'adversaire spécial de Saint-Nicolas / des fêtes, pendant l'événement.
    const boss = tdc ?? (typeof req.body?.boss === 'string' && (req.body.boss === bossOfWeek(today()).id || req.body.boss === feteBoss(today())?.def.id) ? req.body.boss : null);
    soloGames.set(token, { userId: userOf(req).id, startedAt: Date.now(), boss });
    soloGames.prune(Date.now() - 12 * 3600_000);
    // Nouvelle version du jeu : la table envoyée est vérifiée, la partie sera rejouée à la fin (graine).
    const setup = req.body?.setup === undefined ? null : setup421For(req.body.setup, { boss: tdc ? null : boss, tdc: tdc ? tdc.slice(4) : null, day: today() });
    const seed = setup ? rejeu.issue(token, '421', setup) : undefined;
    statSoloStart(store, token, { game: '421', userId: userOf(req).id, kind: kind421(boss), variant: variant421(setup?.config), bots: setup?.opponents.length ?? 1 });
    res.json({ ok: true, gameToken: token, ...(tdc ? { tdc: true } : {}), ...(setup ? { seed, setup } : {}) });
  });
  router.post('/solo/end', auth, (req, res) => {
    const u = userOf(req);
    const b = req.body ?? {};
    const g = typeof b.gameToken === 'string' ? soloGames.get(b.gameToken) : undefined;
    if (!g || g.userId !== u.id) return fail(res, 400, 'Partie inconnue.');
    if (Date.now() - g.startedAt < MIN_SOLO) return fail(res, 400, 'Partie trop courte pour être récompensée.');
    soloGames.delete(b.gameToken);
    // Plafond quotidien vérifié AVANT le rejeu (qui coûte du calcul au serveur).
    if (store.soloCountToday(u.id, today()) >= SOLO_CAP) { rejeu.take(b.gameToken, '421'); statSoloEnd(store, b.gameToken, { won: false }); return fail(res, 429, 'Plafond de parties solo récompensées atteint pour aujourd\'hui.'); }
    // Rejeu : avec la graine du début et les décisions du joueur, le serveur calcule lui-même le résultat.
    const ticket = rejeu.take(b.gameToken, '421');
    const replayed = ticket && b.moves !== undefined ? replay421(ticket.setup as Setup421, ticket.seed, b.moves) : null;
    const facts = replayed?.ok ? replayed.facts : null;
    // La partie est terminée : elle compte dans les statistiques, même au-delà du plafond de récompenses.
    opts.onSoloFinished?.({ id: b.gameToken, userId: u.id, startedAt: g.startedAt, opponents: facts?.opponents ?? Math.min(5, Math.max(1, Math.floor(Number(b.opponents) || 1))), won: facts ? facts.won : !ticket && !!b.won });
    // Tournée des comptoirs : étoiles (une seule fois chacune) pour une partie rejouée seulement, avant le plafond quotidien.
    statSoloEnd(store, b.gameToken, { won: facts ? facts.won : !ticket && !!b.won, bots: facts?.opponents });
    const tdcResult = facts ? tdcSoloEnd(store, u, g.boss, { won: facts.won, place: facts.place, rounds: facts.rounds, roundsLost: facts.roundsLost, count421: facts.count421, combos: facts.combos }, Date.now() - g.startedAt, opts.tdcRoundMs) : null;
    if (g.boss?.startsWith('tdc:')) g.boss = null;
    const day = today();
    if (store.bumpSolo(u.id, day) > SOLO_CAP) return fail(res, 429, 'Plafond de parties solo récompensées atteint pour aujourd\'hui.'); // étoiles de la Tournée déjà enregistrées
    if (facts) {
      const ctx: RewardContext = {
        mode: 'solo', opponents: facts.opponents, difficulty: facts.difficulty, count421: facts.count421, combos: facts.combos,
        gestureThrows: facts.gestureThrows, rounds: facts.rounds, roundsLost: facts.roundsLost, maxTokens: facts.maxTokens, day,
        suddenDeath: facts.suddenDeath, comboKeys: facts.comboKeys, best: facts.best,
        opponentNames: Array.isArray(b.opponentNames) ? b.opponentNames.filter((n: unknown) => typeof n === 'string').map((n: string) => n.slice(0, 20)).slice(0, facts.opponents) : [],
        hour: brusselsHour(), boss: g.boss ?? undefined, place: facts.place, minutes: (Date.now() - g.startedAt) / 60000, now: Date.now(),
      };
      const reward = rewardFor(facts.won, facts.rounds, ctx);
      const applied = applyGameEnd(store.profileOf(store.userById(u.id) ?? u), reward, ctx, day);
      store.saveProfile(u.id, applied.profile);
      if (!ctx.suddenDeath) { leagueGain(u.id, reward.xp); checkReferral(u.id); if (facts.won) clubWin(u.id); } else serie.played(u.id);
      // Jackpot du 421 : une partie solo rejouée par le serveur l'alimente (+1), mais ne peut pas le gagner.
      jackpot.contribute(u.id);
      // Classement solo : pas la mort subite (une seule manche).
      const week = ctx.suddenDeath ? null : soloWeek.record(u.id, { game: '421', won: facts.won, level: facts.difficulty, opponents: facts.opponents, big: facts.count421 > 0 || (facts.combos['111'] ?? 0) > 0 });
      return res.json({ ok: true, verified: true, reward, applied: { ...applied, profile: store.profileOf(store.userById(u.id)!) }, ...(tdcResult ? { tdc: tdcResult } : {}), ...(week ? { week } : {}) });
    }
    const int = (v: unknown, min: number, max: number) => Math.min(max, Math.max(min, Math.floor(Number(v) || 0)));
    const diffs: Difficulty[] = ['facile', 'normal', 'difficile'];
    // Plafonds de vraisemblance : au plus 8 lancers par manche, 3 s par manche et 0,8 s par lancer
    // (avec une marge). Ils ne réduisent que des totaux impossibles à atteindre en jouant vraiment.
    const elapsed = Date.now() - g.startedAt;
    const declaredRounds = int(b.rounds, 1, 200);
    const roundsPlayed = Math.min(declaredRounds, Math.floor(elapsed / 3000) + 5);
    const throwBudget = Math.min(declaredRounds * 8, Math.floor(elapsed / 800) + 5);
    const combos: Partial<Record<ComboKind, number>> = {};
    let throwsLeft = throwBudget;
    const rareCap: Partial<Record<ComboKind, number>> = { '421': 3 + Math.floor(roundsPlayed / 5), '111': 2 + Math.floor(roundsPlayed / 10) };
    for (const k of ['421', '111', '11x', 'brelan', 'suite', 'nenette', 'autre'] as ComboKind[]) {
      const n = Math.min(int(b.combos?.[k], 0, 60), rareCap[k] ?? Infinity, throwsLeft);
      combos[k] = n;
      throwsLeft -= n;
    }
    const ctx: RewardContext = {
      mode: 'solo',
      opponents: int(b.opponents, 1, 5),
      difficulty: diffs.includes(b.difficulty) ? b.difficulty : 'normal',
      count421: Math.min(int(b.count421, 0, 60), combos['421'] ?? 0),
      combos,
      gestureThrows: Math.min(int(b.gestureThrows, 0, 300), throwBudget),
      rounds: declaredRounds,
      roundsLost: b.roundsLost === undefined || b.roundsLost === null ? undefined : int(b.roundsLost, 0, declaredRounds),
      maxTokens: int(b.maxTokens, 0, 99),
      day,
      suddenDeath: !!b.suddenDeath || int(b.rounds, 1, 200) <= 1,
      comboKeys: Array.isArray(b.comboKeys) ? b.comboKeys.filter((k: unknown) => typeof k === 'string' && ALBUM_KEYS.includes(k)).slice(0, Math.min(30, throwBudget)) : [],
      best: b.best && typeof b.best.label === 'string' ? { label: String(b.best.label).slice(0, 30), rank: int(b.best.rank, 0, 2000) } : undefined,
      opponentNames: Array.isArray(b.opponentNames) ? b.opponentNames.filter((n: unknown) => typeof n === 'string').map((n: string) => n.slice(0, 20)).slice(0, 5) : [],
      hour: brusselsHour(),
      boss: g.boss ?? undefined, // celui noté au début de la partie : le `boss` envoyé à la fin est ignoré
      // Place annoncée (bornée) ; durée mesurée par le serveur, depuis le début de la partie.
      place: !ticket && b.won ? 1 : int(b.place, 2, int(b.opponents, 1, 5) + 1),
      minutes: (Date.now() - g.startedAt) / 60000,
      now: Date.now(),
    };
    // Partie non vérifiée (ancienne version du jeu, ou décisions refusées) : récompense de base plafonnée
    // seulement ; ni étoiles, ni succès, ni patron, ni adversaire de fête, ni défi.
    // Nouvelle version (graine délivrée) sans décisions valables : la partie compte comme une défaite.
    const declaredWon = ticket ? false : !!b.won;
    const base = rewardFor(declaredWon, int(b.rounds, 1, 200), { ...ctx, count421: 0, boss: undefined, place: declaredWon ? 1 : Math.max(2, ctx.place ?? 2) });
    const { reward, applied } = applyUnverified(store.profileOf(store.userById(u.id) ?? u), base, day, { minutes: ctx.minutes ?? 0, players: ctx.opponents + 1 });
    store.saveProfile(u.id, applied.profile);
    if (!ctx.suddenDeath) { leagueGain(u.id, reward.xp); checkReferral(u.id); } else serie.played(u.id);
    res.json({ ok: true, verified: false, ...(replayed && !replayed.ok ? { refused: replayed.error } : {}), reward, applied: { ...applied, profile: store.profileOf(store.userById(u.id)!) } });
  });

  // --- Le Dix mille contre l'ordinateur (joué sur l'appareil) : même principe que le solo du 421 --
  // (jeton de début, durée minimale, plafond quotidien partagé avec le solo), barème du solo.
  const clock = () => opts.now?.() ?? Date.now();
  router.post('/dixmille/start', auth, (req, res) => {
    const token = randomBytes(18).toString('base64url');
    // Nouvelle version : table vérifiée et graine, la partie sera rejouée à la fin.
    let setup = req.body?.setup === undefined ? null : setupDmFrom(req.body.setup, { campaign: req.body?.camp != null });
    // Route des Auberges : étape ouverte et table imposée de l'étape, sinon refus (étiquette « cdm:<étape> »).
    const camp = cdmDmStart(store, userOf(req).id, req.body?.camp, setup);
    if (camp && 'error' in camp) return fail(res, 400, camp.error);
    if (camp) setup = camp.setup;
    soloGames.set(token, { userId: userOf(req).id, startedAt: clock(), boss: camp ? camp.tag : null });
    soloGames.prune(clock() - 12 * 3600_000);
    statSoloStart(store, token, { game: 'courtisan', userId: userOf(req).id, level: setup?.level ?? null, bots: setup?.bots.length ?? 1, opts: setup ? { target: setup.target } : undefined, ...(camp ? { kind: camp.tag } : {}) });
    res.json({ ok: true, gameToken: token, ...(setup ? { seed: rejeu.issue(token, 'dm', setup, clock()), setup } : {}) });
  });
  router.post('/dixmille/end', auth, (req, res) => {
    const u = userOf(req);
    const b = req.body ?? {};
    const g = typeof b.gameToken === 'string' ? soloGames.get(b.gameToken) : undefined;
    if (!g || g.userId !== u.id) return fail(res, 400, 'Partie inconnue.');
    if (clock() - g.startedAt < MIN_SOLO) return fail(res, 400, 'Partie trop courte pour être récompensée.');
    soloGames.delete(b.gameToken);
    // Plafond quotidien vérifié AVANT le rejeu (qui coûte du calcul au serveur).
    if (store.soloCountToday(u.id, today()) >= SOLO_CAP) { rejeu.take(b.gameToken, 'dm'); statSoloEnd(store, b.gameToken, { won: false }); return fail(res, 429, 'Plafond de parties solo récompensées atteint pour aujourd\'hui.'); }
    const ticket = rejeu.take(b.gameToken, 'dm');
    const replayed = ticket && b.moves !== undefined ? replayDm(ticket.setup as SetupDm, ticket.seed, b.moves) : null;
    statSoloEnd(store, b.gameToken, replayed?.ok ? { won: replayed.facts.won, bots: replayed.facts.opponents, level: replayed.facts.level, extra: { target: replayed.facts.target } } : { won: !ticket && !!b.won });
    // Route des Auberges : étoiles d'une partie rejouée seulement, avant le plafond quotidien (comme la Tournée).
    const campResult = replayed?.ok ? cdmDmEnd(store, u.id, g.boss, replayed.facts, clock()) : null;
    const day = today();
    // Plafond atteint : les étoiles déjà enregistrées sont quand même montrées au joueur.
    if (store.bumpSolo(u.id, day) > SOLO_CAP) return void res.status(429).json({ ok: false, error: "Plafond de parties solo récompensées atteint pour aujourd'hui.", ...(campResult ? { camp: campResult } : {}) });
    const levels: DmLevel[] = ['debutant', 'habitue', 'fouine'];
    const minutes = (clock() - g.startedAt) / 60000;
    if (replayed?.ok) {
      // Partie rejouée : résultat et exploits calculés ici (succès du Courtisan compris).
      const f = replayed.facts;
      const reward = dixMilleReward({ won: f.won, place: f.place, opponents: f.opponents, level: f.level, minutes, day, now: clock() });
      const applied = applyDixMilleGame(store.profileOf(store.userById(u.id) ?? u), reward, day, {
        won: f.won, players: f.opponents + 1, minutes, mode: 'solo', level: f.level, bestTurn: f.bestTurn, now: clock(),
        verified: { online: false, target: f.target, misses: f.misses, botLevels: Array(f.opponents).fill(f.level), hotMax: f.hotMax, six: f.six, straight: f.straight, sixKind: f.sixKind },
      });
      store.saveProfile(u.id, applied.profile);
      leagueGain(u.id, reward.xp);
      const week = soloWeek.record(u.id, { game: 'courtisan', won: f.won, level: f.level, opponents: f.opponents });
      return res.json({ ok: true, verified: true, reward, applied: { ...applied, profile: store.profileOf(store.userById(u.id)!) }, ...(campResult ? { camp: campResult } : {}), ...(week ? { week } : {}) });
    }
    const opponents = Math.min(3, Math.max(1, Math.floor(Number(b.opponents) || 1)));
    const reward = dixMilleReward({
      won: !ticket && !!b.won, place: !ticket && b.won ? 1 : Math.min(opponents + 1, Math.max(2, Math.floor(Number(b.place) || opponents + 1))), opponents,
      level: levels.includes(b.level) ? b.level : 'habitue', minutes, day, now: clock(),
    });
    // Partie non vérifiée (ancienne version du jeu, décisions refusées) : récompense de base seulement
    // (sac compté comme une défaite), ni défis, ni succès, ni statistiques du mode.
    const un = applyUnverified(store.profileOf(u), reward, day, { minutes, players: opponents + 1 });
    store.saveProfile(u.id, un.applied.profile);
    leagueGain(u.id, un.reward.xp);
    res.json({ ok: true, verified: false, ...(replayed && !replayed.ok ? { refused: replayed.error } : {}), reward: un.reward, applied: { ...un.applied, profile: store.profileOf(store.userById(u.id)!) } });
  });

  /**
   * Fin d'une partie du Courtisan en ligne (appelée par le serveur de jeu) : récompense calculée ici.
   * Un joueur parti ne touche rien. Avec des ordinateurs : plafond quotidien des parties contre l'ordinateur.
   */
  function dixMilleOnlineEnd(userId: string, o: { won: boolean; place: number; players: number; humans: number; botLevels: DmLevel[]; minutes: number; day: string; abandoned: boolean; bestTurn?: number; potWon?: number;
    target?: number; misses?: number; feats?: { hotMax: number; six: number; straight: number; sixKind: number } }) {
    const u = store.userById(userId);
    if (!u || o.abandoned) return null;
    if (o.botLevels.length && store.bumpSolo(userId, o.day) > SOLO_CAP) return null;
    const reward = dixMilleOnlineReward({ ...o, now: Date.now() });
    // Partie jouée par le serveur : résultat, durée et pot sont les siens (sac de dés au barème du 421).
    const easiest = (['debutant', 'habitue', 'fouine'] as DmLevel[]).find((l) => o.botLevels.includes(l));
    const applied = applyDixMilleGame(store.profileOf(u), reward, o.day, {
      won: o.won, players: o.players, minutes: o.minutes, mode: o.humans >= 2 ? 'online' : 'solo', level: o.humans >= 2 ? undefined : easiest,
      bestTurn: o.bestTurn, potWon: o.potWon, now: clock(),
      // Partie jouée par le serveur : ses exploits comptent pour les succès du Courtisan.
      verified: { online: o.humans >= 2, target: o.target ?? 0, misses: o.misses ?? 0, botLevels: o.botLevels, hotMax: o.feats?.hotMax ?? 0, six: o.feats?.six ?? 0, straight: o.feats?.straight ?? 0, sixKind: o.feats?.sixKind ?? 0 },
    });
    store.saveProfile(userId, applied.profile);
    leagueGain(userId, reward.xp);
    if (o.won && o.humans >= 2) news(`🎲 ${u.username} a remporté une partie du Courtisan`);
    return { reward, applied: { ...applied, profile: store.profileOf(store.userById(userId)!) } };
  }

  // --- Poker menteur contre l'ordinateur (joué sur l'appareil) : mêmes garde-fous que le Courtisan ----
  // (jeton de début, durée minimale, plafond quotidien partagé avec le solo). Résultat annoncé par le
  // téléphone : il ne compte que pour les victoires et le barème du solo, jamais pour les succès vérifiés.
  router.post('/poker/start', auth, (req, res) => {
    const token = randomBytes(18).toString('base64url');
    // Campagne « Les Arrière-salles » : étape ouverte pour ce compte, table IMPOSÉE par le serveur (« cpm:<étape> »).
    const camp = req.body?.camp === undefined ? null : cpmPokerStart(store.profileOf(userOf(req)), req.body.camp, req.body?.setup?.start);
    soloGames.set(token, { userId: userOf(req).id, startedAt: clock(), boss: camp?.tag ?? null });
    soloGames.prune(clock() - 12 * 3600_000);
    // Nouvelle version : table vérifiée et graine, la partie sera rejouée à la fin.
    const setup = camp ? camp.setup : req.body?.setup === undefined ? null : setupPmFrom(req.body.setup);
    statSoloStart(store, token, { game: 'poker', userId: userOf(req).id, kind: camp?.tag, level: setup?.level ?? null, bots: setup?.bots.length ?? 1, opts: setup ? { lives: setup.lives, noStraights: setup.noStraights } : undefined });
    res.json({ ok: true, gameToken: token, ...(camp ? { camp: true } : {}), ...(setup ? { seed: rejeu.issue(token, 'pm', setup, clock()), setup } : {}) });
  });
  router.post('/poker/end', auth, (req, res) => {
    const u = userOf(req);
    const b = req.body ?? {};
    const g = typeof b.gameToken === 'string' ? soloGames.get(b.gameToken) : undefined;
    if (!g || g.userId !== u.id) return fail(res, 400, 'Partie inconnue.');
    if (clock() - g.startedAt < MIN_SOLO) return fail(res, 400, 'Partie trop courte pour être récompensée.');
    soloGames.delete(b.gameToken);
    // Plafond quotidien vérifié AVANT le rejeu (qui coûte du calcul au serveur).
    if (store.soloCountToday(u.id, today()) >= SOLO_CAP) { rejeu.take(b.gameToken, 'pm'); statSoloEnd(store, b.gameToken, { won: false }); return fail(res, 429, 'Plafond de parties solo récompensées atteint pour aujourd\'hui.'); }
    const ticket = rejeu.take(b.gameToken, 'pm');
    const replayed = ticket && b.moves !== undefined ? replayPm(ticket.setup as SetupPm, ticket.seed, b.moves) : null;
    statSoloEnd(store, b.gameToken, replayed?.ok ? { won: replayed.facts.won, bots: replayed.facts.opponents, level: replayed.facts.level } : { won: !ticket && !!b.won });
    // Campagne : étoiles (une seule fois chacune) pour une partie rejouée seulement, avant le plafond quotidien.
    const cpm = replayed?.ok && ticket ? cpmPokerEnd(store, u, g.boss, ticket.setup as SetupPm, replayed.facts) : null;
    const day = today();
    // Plafond atteint : les étoiles déjà enregistrées sont quand même montrées au joueur.
    if (store.bumpSolo(u.id, day) > SOLO_CAP) return void res.status(429).json({ ok: false, error: "Plafond de parties solo récompensées atteint pour aujourd'hui.", ...(cpm ? { cpm } : {}) });
    const minutes = (clock() - g.startedAt) / 60000;
    if (replayed?.ok) {
      // Partie rejouée : résultat et exploits calculés ici (succès du Poker menteur compris).
      const f = replayed.facts;
      const reward = pokerReward({ won: f.won, place: f.place, opponents: f.opponents, level: f.level, minutes, day, now: clock() });
      const applied = applyPokerGame(store.profileOf(store.userById(u.id) ?? u), reward, day, {
        won: f.won, players: f.opponents + 1, minutes, mode: 'solo', level: f.level, now: clock(),
        verified: { online: false, botLevels: Array(f.opponents).fill(f.level), callsRight: f.callsRight, bluffsPassed: f.bluffsPassed, pokerAs: f.pokerAs, livesLost: f.livesLost },
      });
      store.saveProfile(u.id, applied.profile);
      leagueGain(u.id, reward.xp);
      const week = soloWeek.record(u.id, { game: 'poker', won: f.won, level: f.level, opponents: f.opponents });
      return res.json({ ok: true, verified: true, reward, applied: { ...applied, profile: store.profileOf(store.userById(u.id)!) }, ...(cpm ? { cpm } : {}), ...(week ? { week } : {}) });
    }
    // Partie non vérifiée (ancienne version du jeu, décisions refusées) : récompense de base seulement.
    const levels: PmLevel[] = ['debutant', 'habitue', 'fouine'];
    const level: PmLevel = levels.includes(b.level) ? b.level : 'habitue';
    const opponents = Math.min(5, Math.max(1, Math.floor(Number(b.opponents) || 1)));
    const reward = pokerReward({
      won: !ticket && !!b.won, place: !ticket && b.won ? 1 : Math.min(opponents + 1, Math.max(2, Math.floor(Number(b.place) || opponents + 1))), opponents, level, minutes, day, now: clock(),
    });
    const un = applyUnverified(store.profileOf(u), reward, day, { minutes, players: opponents + 1 });
    store.saveProfile(u.id, un.applied.profile);
    leagueGain(u.id, un.reward.xp);
    res.json({ ok: true, verified: false, ...(replayed && !replayed.ok ? { refused: replayed.error } : {}), reward: un.reward, applied: { ...un.applied, profile: store.profileOf(store.userById(u.id)!) } });
  });

  /** Fin d'une partie de Poker menteur en ligne (appelée par le serveur de jeu) : comme le Courtisan. */
  function pokerOnlineEnd(userId: string, o: { won: boolean; place: number; players: number; humans: number; botLevels: PmLevel[]; minutes: number; day: string; abandoned: boolean;
    feats?: { callsRight: number; bluffsPassed: number; pokerAs: number; livesLost: number } }) {
    const u = store.userById(userId);
    if (!u || o.abandoned) return null;
    if (o.botLevels.length && store.bumpSolo(userId, o.day) > SOLO_CAP) return null;
    const reward = pokerOnlineReward({ ...o, now: Date.now() });
    const easiest = (['debutant', 'habitue', 'fouine'] as PmLevel[]).find((l) => o.botLevels.includes(l));
    const f = o.feats ?? { callsRight: 0, bluffsPassed: 0, pokerAs: 0, livesLost: 0 };
    const applied = applyPokerGame(store.profileOf(u), reward, o.day, {
      won: o.won, players: o.players, minutes: o.minutes, mode: o.humans >= 2 ? 'online' : 'solo', level: o.humans >= 2 ? undefined : easiest, now: clock(),
      verified: { online: o.humans >= 2, botLevels: o.botLevels, ...f },
    });
    store.saveProfile(userId, applied.profile);
    leagueGain(userId, reward.xp);
    if (o.won && o.humans >= 2) news(`🃏 ${u.username} a remporté une partie de Poker menteur`);
    return { reward, applied: { ...applied, profile: store.profileOf(store.userById(userId)!) } };
  }

  /** Où se trouve un compte en ce moment (fourni par le serveur de jeu ; `game` : le Courtisan). */
  let presence: (userId: string) => { code: string; status: 'salon' | 'partie'; joinable: boolean; watchable?: boolean; game?: 'courtisan' | 'poker' } | null = () => null;
  const setPresence = (f: typeof presence) => { presence = f; };
  /** Présence dans « Coups Fourrés » (menu du mode, ou partie qu'on peut regarder). */
  let cfPresence: (userId: string) => { status: 'menu' | 'partie'; code?: string; watchable?: boolean } | null = () => null;
  const setCfPresence = (f: typeof cfPresence) => { cfPresence = f; };
  const ONLINE_MS = 90_000;

  // --- Classement et amis -----------------------------------------------------------------------
  const row = (u: UserRow, rank: number | null) => ({
    rank, username: u.username, onlineWins: u.online_wins, onlineGames: u.online_games,
    level: levelInfo(store.profileOf(u).xp).level,
  });
  router.get('/leaderboard', auth, (req, res) => {
    const me = userOf(req);
    const top = store.leaderboard(50).map((u, i) => row(u, i + 1));
    res.json({ ok: true, top, me: row(me, store.rankOf(me)) });
  });
  router.get('/friends', auth, (req, res) => {
    const me = userOf(req);
    const t = Date.now(); // même horloge que les sessions
    const list = [me, ...store.friendsOf(me.id)]
      .sort((a, b) => b.online_wins - a.online_wins || a.online_games - b.online_games)
      .map((u, i) => {
        // Présence façon Steam : en partie / dans un salon (qu'on peut rejoindre) / en ligne / vu il y a…
        const room = presence(u.id);
        const cf = u.id === me.id ? null : cfPresence(u.id);
        const lastSeen = store.lastSeenOf(u.id);
        return { ...row(u, i + 1), me: u.id === me.id, lastSeen, online: !!room || !!cf || t - lastSeen < ONLINE_MS, room, cf };
      });
    res.json({ ok: true, friends: list });
  });

  // Droit d'accès (RGPD) : tout ce que le serveur garde sur le compte, dans un fichier lisible.
  router.get('/me/export', auth, (req, res) => {
    const u = userOf(req);
    res.setHeader('Content-Disposition', `attachment; filename="421-${u.username}.json"`);
    res.json({
      ok: true,
      exportedAt: new Date().toISOString(),
      account: { username: u.username, createdAt: new Date(u.created_at).toISOString(), onlineGames: u.online_games, onlineWins: u.online_wins, hasPhoto: u.photo_version > 0 },
      progress: store.profileOf(u),
      friends: store.friendsOf(u.id).map((f) => f.username),
      blocked: store.blockedBy(u.id).map((f) => f.username),
      privateMessages: store.pmConversations(u.id, 500).map((x) => ({ with: x.other.username, messages: store.pmThread(u.id, x.other.id, 500).map((m) => ({ mine: m.from_id === u.id, text: m.text, at: new Date(m.created_at).toISOString() })) })),
      note: 'Le mot de passe et le code de récupération ne sont conservés que sous forme d’empreinte (hachage) et ne peuvent pas être exportés.',
    });
  });

  // --- Ligues hebdomadaires -------------------------------------------------------------------
  router.get('/league', auth, (req, res) => {
    const u = userOf(req);
    rollLeagues();
    const week = weekId();
    const fresh = store.userById(u.id)!;
    const row = store.leagueRow(week, u.id);
    const group = row ? store.leagueGroup(week, row.league, row.grp) : [];
    res.json({
      ok: true, week, endsAt: weekEnd(), league: fresh.league, name: LEAGUES[fresh.league],
      promote: LEAGUE_PROMOTE, demote: fresh.league > 0 ? LEAGUE_DEMOTE : 0, prizes: LEAGUE_PRIZES,
      group: group.map((g, i) => ({ rank: i + 1, username: g.username, xp: g.xp, me: g.user_id === u.id })),
    });
  });

  // --- Clubs ---------------------------------------------------------------------------------
  const CLUB_NAME = /^[\p{L}\p{N}][\p{L}\p{N} '’.-]{1,22}[\p{L}\p{N}.]$/u;
  const chatLimit = new Map<string, number>();
  function clubInfo(clubId: string, viewer: string) {
    rollClubs();
    const c = store.clubById(clubId)!;
    const week = weekId();
    const members = store.clubMembers(clubId, week).map((m) => ({
      username: m.username, wins: m.wins, level: levelInfo(sanitizeProfile(JSON.parse(m.profile)).xp).level, owner: m.id === c.owner_id, me: m.id === viewer,
    }));
    return {
      id: c.id, name: c.name, emblem: c.emblem, members, max: CLUB_MAX, wins: store.clubWeekWins(week, clubId), chest: CLUB_CHEST, endsAt: weekEnd(),
      chat: store.clubChat(clubId).map((x) => ({ id: x.id, username: x.username, phrase: x.phrase, at: x.created_at })),
    };
  }
  router.get('/clubs', auth, (req, res) => {
    const u = userOf(req);
    rollClubs();
    const mine = store.clubOf(u.id);
    const q = String(req.query.q ?? '').slice(0, 24).replace(/[%_]/g, '');
    res.json({ ok: true, mine: mine ? clubInfo(mine.id, u.id) : null, top: store.clubTop(weekId(), q), cost: CLUB_COST, emblems: CLUB_EMBLEMS });
  });
  router.post('/clubs', auth, (req, res) => {
    const u = userOf(req);
    if (store.clubOf(u.id)) return fail(res, 400, 'Quittez d’abord votre club actuel.');
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().replace(/\s+/g, ' ') : '';
    if (!CLUB_NAME.test(name)) return fail(res, 400, 'Nom du club : 3 à 24 caractères (lettres, chiffres, espaces).');
    if (store.clubByName(name)) return fail(res, 409, 'Ce nom de club est déjà pris.');
    const emblem = CLUB_EMBLEMS.includes(req.body?.emblem) ? req.body.emblem : CLUB_EMBLEMS[0];
    const p = adjustCoins(store.profileOf(u), -CLUB_COST);
    if (!p) return fail(res, 400, `Créer un club coûte ${CLUB_COST} pièces.`);
    store.saveProfile(u.id, p);
    const id = randomUUID();
    store.clubCreate(id, name, emblem, u.id);
    res.json({ ok: true, club: clubInfo(id, u.id), profile: p });
  });
  router.post('/clubs/join', auth, (req, res) => {
    const u = userOf(req);
    if (store.clubOf(u.id)) return fail(res, 400, 'Quittez d’abord votre club actuel.');
    const c = typeof req.body?.id === 'string' ? store.clubById(req.body.id) : undefined;
    if (!c) return fail(res, 404, 'Club introuvable.');
    if (store.clubSize(c.id) >= CLUB_MAX) return fail(res, 400, `Ce club est complet (${CLUB_MAX} membres).`);
    if (store.isBlocked(c.owner_id, u.id)) return fail(res, 403, 'Impossible de rejoindre ce club.');
    store.clubJoin(c.id, u.id);
    res.json({ ok: true, club: clubInfo(c.id, u.id) });
  });
  router.post('/clubs/leave', auth, (req, res) => {
    const u = userOf(req);
    const c = store.clubOf(u.id);
    if (!c) return fail(res, 400, 'Vous n’êtes dans aucun club.');
    store.clubLeave(u.id);
    const rest = store.clubMembers(c.id, weekId());
    if (!rest.length) store.clubDelete(c.id);
    else if (c.owner_id === u.id) store.clubSetOwner(c.id, [...rest].sort((a, b) => a.joined_at - b.joined_at)[0].id);
    res.json({ ok: true });
  });
  router.post('/clubs/chat', auth, (req, res) => {
    const u = userOf(req);
    const c = store.clubOf(u.id);
    if (!c) return fail(res, 400, 'Vous n’êtes dans aucun club.');
    if (!PHRASES.includes(req.body?.phrase)) return fail(res, 400, 'Phrase inconnue.');
    const mute = store.modMuteOf(u.id, opts.now?.() ?? Date.now());
    if (mute) return fail(res, 403, muteText(mute));
    if (Date.now() - (chatLimit.get(u.id) ?? 0) < 3000) return fail(res, 429, 'Doucement !');
    chatLimit.set(u.id, Date.now());
    store.clubChatAdd(c.id, u.id, req.body.phrase);
    res.json({ ok: true, club: clubInfo(c.id, u.id) });
  });

  // --- Parrainage ------------------------------------------------------------------------------
  router.get('/referral', auth, (req, res) => {
    const u = userOf(req);
    const p = store.profileOf(store.userById(u.id)!);
    res.json({
      ok: true, code: u.username, bonus: REFERRAL_BONUS, inviteSet: { friends: INVITE_SET_FRIENDS, games: INVITE_SET_GAMES, done: Math.min(INVITE_SET_FRIENDS, inviteProgress(u.id)) }, gamesNeeded: REFERRAL_GAMES, bagsMax: REFERRAL_BAGS_MAX, bagsEarned: p.referralBags ?? 0,
      ...store.referralCount(u.id),
      referees: store.referees(u.id).map((f) => ({ username: f.username, played: Math.min(REFERRAL_GAMES, store.profileOf(f).stats.played - (store.profileOf(f).refBase ?? 0)), done: !!f.referral_paid })),
    });
  });

  // --- Joueurs bloqués : leurs photos et réactions sont masquées, ils ne rejoignent pas vos tables ---
  router.get('/blocks', auth, (req, res) => {
    res.json({ ok: true, blocked: store.blockedBy(userOf(req).id).map((u) => u.username) });
  });
  router.post('/blocks', auth, (req, res) => {
    const me = userOf(req);
    const t = typeof req.body?.username === 'string' ? store.userByName(req.body.username.trim()) : undefined;
    if (!t) return fail(res, 404, 'Aucun joueur avec ce pseudo.');
    if (t.id === me.id) return fail(res, 400, 'Vous ne pouvez pas vous bloquer vous-même.');
    store.block(me.id, t.id);
    res.json({ ok: true, blocked: store.blockedBy(me.id).map((u) => u.username) });
  });
  router.delete('/blocks/:username', auth, (req, res) => {
    const me = userOf(req);
    const t = store.userByName(String(req.params.username));
    if (t) store.unblock(me.id, t.id);
    res.json({ ok: true, blocked: store.blockedBy(me.id).map((u) => u.username) });
  });

  // --- Photo de profil ---------------------------------------------------------------------------
  // L'image est réduite sur l'appareil (256 × 256) avant l'envoi ; le serveur vérifie le format
  // réel (signature du fichier) et la taille, puis la sert avec un type fixe (pas d'exécution possible).
  const MAGIC: [string, number[]][] = [['image/jpeg', [0xff, 0xd8, 0xff]], ['image/png', [0x89, 0x50, 0x4e, 0x47]], ['image/webp', [0x52, 0x49, 0x46, 0x46]]];
  router.post('/me/photo', auth, (req, res) => {
    const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body?.dataUrl ?? ''));
    if (!m) return fail(res, 400, 'Format d’image non pris en charge (JPEG, PNG ou WebP).');
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 120_000) return fail(res, 413, 'Image trop lourde.');
    const type = MAGIC.find(([, sig]) => sig.every((b, i) => buf[i] === b))?.[0];
    if (!type || (type === 'image/webp' && buf.subarray(8, 12).toString('latin1') !== 'WEBP')) return fail(res, 400, 'Fichier image invalide.');
    const u = userOf(req);
    store.setPhoto(u.id, type, buf);
    res.json({ ok: true, photo: photoUrl(store.userById(u.id)!) });
  });
  router.delete('/me/photo', auth, (req, res) => {
    store.removePhoto(userOf(req).id);
    res.json({ ok: true });
  });
  router.get('/photos/:id', (req, res) => {
    const p = store.photo(String(req.params.id));
    if (!p) { res.status(404).end(); return; }
    res.setHeader('Content-Type', p.type);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
    res.end(Buffer.from(p.data));
  });

  // --- Profils publics ---------------------------------------------------------------------------
  router.get('/players/:username/history', (req, res) => {
    const u = store.userByName(String(req.params.username));
    if (!u) return fail(res, 404, 'Joueur introuvable.');
    res.json({ ok: true, games: store.historyOf(u.id) });
  });

  // --- Invitations en partie : un ami invite un autre à rejoindre sa table, d'un clic. ---------------
  const invites = new Map<string, { from: string; code: string; at: number; game?: 'courtisan' | 'poker' }[]>();
  const INVITE_MS = 10 * 60_000;
  const invitesOf = (userId: string) => {
    const t = Date.now();
    const list = (invites.get(userId) ?? []).filter((i) => t - i.at < INVITE_MS && presence(store.userByName(i.from)?.id ?? '')?.code === i.code);
    invites.set(userId, list);
    return list;
  };
  router.post('/invites', auth, (req, res) => {
    const me = userOf(req);
    const to = store.userByName(String(req.body?.username ?? ''));
    if (!to || !store.friendsOf(me.id).some((f) => f.id === to.id)) return fail(res, 403, 'Vous ne pouvez inviter que vos amis.');
    const room = presence(me.id);
    if (!room?.joinable) return fail(res, 409, 'Ouvrez d’abord une table pour y inviter vos amis.');
    const list = invitesOf(to.id).filter((i) => i.from !== me.username);
    list.push({ from: me.username, code: room.code, at: Date.now(), ...(room.game ? { game: room.game } : {}) });
    invites.set(to.id, list.slice(-5));
    if (room.game === 'poker') void social.push(to.id, `${me.username} vous invite au Poker menteur`, 'Un gobelet vous attend : touchez pour rejoindre la table.', `/?poker=${room.code}`);
    else if (room.game === 'courtisan') void social.push(to.id, `${me.username} vous invite au Courtisan`, 'Une table de dés vous attend : touchez pour la rejoindre.', `/?courtisan=${room.code}`);
    else void social.push(to.id, `${me.username} vous invite à jouer`, 'Une table vous attend : touchez pour la rejoindre.', `/?rejoindre=${room.code}`);
    res.json({ ok: true });
  });
  router.get('/invites', auth, (req, res) => {
    res.json({ ok: true, invites: invitesOf(userOf(req).id).map((i) => ({ from: i.from, code: i.code, ...(i.game ? { game: i.game } : {}) })) });
  });
  router.post('/invites/decline', auth, (req, res) => {
    const me = userOf(req);
    invites.set(me.id, invitesOf(me.id).filter((i) => i.code !== String(req.body?.code ?? '')));
    res.json({ ok: true });
  });

  // Classement solo de la semaine : visible de tous ; « moi » et « mes amis » avec un compte.
  router.get('/solo-week', (req, res) => {
    const h = req.headers.authorization ?? '';
    res.json({ ok: true, ...soloWeek.board(userFromToken(h.startsWith('Bearer ') ? h.slice(7) : '')) });
  });

  router.get('/players/:username', (req, res) => {
    const u = store.userByName(String(req.params.username));
    if (!u) return fail(res, 404, 'Joueur introuvable.');
    const h = req.headers.authorization ?? '';
    const viewer = userFromToken(h.startsWith('Bearer ') ? h.slice(7) : '');
    const p = store.profileOf(u);
    const li = levelInfo(p.xp);
    res.json({
      ok: true,
      player: {
        username: u.username, photo: photoUrl(u), createdAt: u.created_at, rank: store.rankOf(u),
        level: li.level, xp: p.xp, into: li.into, need: li.need,
        onlineGames: u.online_games, onlineWins: u.online_wins,
        stats: { played: p.stats.played, won: p.stats.won, total421: p.stats.total421, bestStreak: p.stats.bestStreak },
        achievements: p.achievements,
        equipped: p.equipped,
        title: titleLabel(p.title),
        accessory: accessoryEmoji(p.equipped.accessoire),
        league: LEAGUES[u.league],
        prestige: p.prestige ?? 0,
        reputation: tdcReputation(p.tdc),
        album: (p.album ?? []).length,
        showcase: p.showcase ?? [],
        collection: collectionCount(p),
        rivalry: viewer && viewer.id !== u.id ? store.h2h(viewer.id, u.id) : null,
      },
    });
  });
  router.post('/report', auth, (req, res) => {
    const me = userOf(req);
    const t = typeof req.body?.username === 'string' ? store.userByName(req.body.username) : undefined;
    if (!t || t.id === me.id) return fail(res, 400, 'Signalement impossible.');
    store.report(me.id, t.id, String(req.body?.reason ?? 'photo').slice(0, 200));
    // Visible aussi dans le panel de modération (une fois par joueur tant que ce n'est pas traité).
    if (!store.modDuplicate(me.id, t.id, null)) {
      store.modAddReport({ reporter_id: me.id, reporter_name: me.username, target_id: t.id, target_name: t.username, kind: 'joueur', reason: 'profil',
        comment: 'Photo de profil signalée', created_at: opts.now?.() ?? Date.now(), msg_ref: null, msg_place: null, msg_where: null, msg_text: null, msg_at: null, msg_context: null });
    }
    res.json({ ok: true });
  });

  /** Fin d'une partie en ligne : récompense calculée et enregistrée par le serveur. */
  function onlineGameEnd(userId: string, won: boolean, rounds: number, ctx: RewardContext, day: string, abandoned: boolean) {
    const u = store.userById(userId);
    if (!u) return null;
    // Avec des ordinateurs à la table (ctx.botLevel) : hors classement, et la partie compte dans le
    // plafond quotidien des parties contre l'ordinateur (pas de « ferme » à pièces).
    if (!ctx.suddenDeath && !ctx.botLevel) store.addOnlineResult(userId, won && !abandoned); // la mort subite ne compte pas au classement
    if (abandoned) return null; // partie quittée : comptée comme perdue, sans récompense
    if (ctx.botLevel && store.bumpSolo(userId, day) > SOLO_CAP) return null;
    const reward = rewardFor(won, rounds, { ...ctx, day, now: Date.now() });
    const applied = applyGameEnd(store.profileOf(u), reward, { ...ctx, day, hour: brusselsHour() }, day);
    store.saveProfile(userId, applied.profile);
    if (!ctx.suddenDeath) { leagueGain(userId, reward.xp); checkReferral(userId); if (won && !abandoned) clubWin(userId); } else if (!abandoned) serie.played(userId);
    gameNews(u.username, won, 'online', ctx.count421 ?? 0);
    return { reward, applied: { ...applied, profile: store.profileOf(store.userById(userId)!) } };
  }

  /** Solde actuel d'un compte (vérification des mises). */
  const coinsOf = (userId: string) => { const u = store.userById(userId); return u ? store.profileOf(u).coins : 0; };
  /** Débite ou crédite des pièces (mise, remboursement). Renvoie le profil, ou null si le solde ne suffit pas. */
  function adjust(userId: string, delta: number) {
    const u = store.userById(userId);
    if (!u) return null;
    const next = adjustCoins(store.profileOf(u), delta);
    if (next) store.saveProfile(userId, next);
    return next;
  }
  /** Mise prélevée et mise en séquestre (remboursée si le serveur redémarre avant la fin). */
  function stake(userId: string, amount: number, context: string) {
    const p = adjust(userId, -amount);
    if (p) store.escrowAdd(userId, context, amount);
    return p;
  }
  /** Fin de la partie ou du tournoi : les mises ont été redistribuées, le séquestre est levé. */
  const release = (context: string, userId?: string) => (userId ? store.escrowReleaseUser(context, userId) : store.escrowRelease(context));
  // Démarrage : toute mise encore en séquestre appartient à une partie interrompue → remboursement.
  {
    const left = store.escrowAll();
    for (const e of left) adjust(e.user_id, e.amount);
    store.escrowClear();
    if (left.length && !process.env.VITEST) console.log(`Mises remboursées après redémarrage : ${left.length}`);
  }
  const isBlocked = (a: string, b: string) => store.isBlocked(a, b);

  /** Cagnotte d'une table remportée. */
  function winPot(userId: string, amount: number) {
    const u = store.userById(userId);
    if (!u) return null;
    const out = applyPot(store.profileOf(u), amount);
    store.saveProfile(userId, out.profile);
    return out;
  }
  /** Fin de tournoi : statistiques, succès et gain. */
  function tournamentEnd(userId: string, place: number, prize: number) {
    const u = store.userById(userId);
    if (!u) return null;
    const out = applyTournament(store.profileOf(u), place, prize);
    store.saveProfile(userId, out.profile);
    return out;
  }

  // --- Ligues : semaine du lundi au dimanche (heure de Bruxelles) ------------------------------
  const brusselsHour = () => Number(new Intl.DateTimeFormat('fr-BE', { timeZone: 'Europe/Brussels', hour: 'numeric', hour12: false }).format(new Date())) % 24;
  const brusselsDate = (now: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now));
  function weekId(now = opts.now?.() ?? Date.now()): string {
    const d = brusselsDate(now);
    const t = Date.parse(`${d}T12:00:00Z`);
    const dow = (new Date(t).getUTCDay() + 6) % 7; // lundi = 0
    return new Date(t - dow * 86400_000).toISOString().slice(0, 10);
  }
  const weekEnd = () => new Date(Date.parse(`${weekId()}T00:00:00Z`) + 7 * 86400_000).toISOString().slice(0, 10);
  /** Clôture des semaines passées : montées, descentes, récompenses et titres. */
  function rollLeagues() {
    const cur = weekId();
    const last = store.getMeta('league_rolled');
    if (last === cur) return;
    for (const week of store.leagueWeeksBefore(cur)) {
      if (last && week < last) continue;
      for (const { league, grp } of store.leagueGroups(week)) {
        const rows = store.leagueGroup(week, league, grp);
        rows.forEach((r, i) => {
          const u = store.userById(r.user_id);
          if (!u) return;
          let p = store.profileOf(u);
          if (i < LEAGUE_PRIZES.length && r.xp > 0) p = { ...p, coins: p.coins + LEAGUE_PRIZES[i] };
          if (i < LEAGUE_PROMOTE && r.xp > 0 && u.league < LEAGUES.length - 1) {
            store.setLeague(u.id, u.league + 1);
            p = { ...p, titles: [...new Set([...(p.titles ?? []), `ligue:${LEAGUES[u.league + 1]}`])] };
          } else if (rows.length >= 8 && i >= rows.length - LEAGUE_DEMOTE && u.league > 0) {
            store.setLeague(u.id, u.league - 1);
          }
          store.saveProfile(u.id, p);
        });
      }
    }
    store.setMeta('league_rolled', cur);
  }
  // --- Saisons classées ---------------------------------------------------------------------------
  const currentSeason = () => seasonOf(brusselsDate(opts.now?.() ?? Date.now()));
  /** Fin de saison : dé de saison, titre et sacs selon la division atteinte (une seule fois). */
  function rollSeasons(): string[] {
    const cur = currentSeason();
    const last = store.getMeta('season_rolled');
    const done: string[] = [];
    if (last === cur) return done;
    for (const season of store.rankedSeasonsBefore(cur)) {
      if (last && season < last) continue;
      for (const r of store.rankedAll(season)) {
        const u = store.userById(r.user_id);
        if (!u) continue;
        const div = divisionOf(r.points);
        let p = store.profileOf(u);
        const owned = [...p.owned];
        if (divisionIndex(div.id) >= divisionIndex(SEASON_DIE_FROM) && SEASONS.includes(season)) owned.push(`ds-${season}`);
        const titles = divisionIndex(div.id) >= divisionIndex(SEASON_TITLE_FROM) ? [...(p.titles ?? []), `saison:${season}_${div.id}`] : p.titles;
        p = { ...p, owned: [...new Set(owned)], titles: titles ? [...new Set(titles)] : undefined, bags: Math.min(BAGS_MAX, (p.bags ?? 0) + div.bags) };
        store.saveProfile(u.id, p);
        done.push(u.id);
      }
    }
    store.setMeta('season_rolled', cur);
    return done;
  }
  /** Partie classée terminée : points selon la place parmi les humains. */
  function seasonGame(results: { userId: string; place: number; won: boolean }[], humans: number) {
    rollSeasons();
    const season = currentSeason();
    for (const r of results) store.rankedAdd(season, r.userId, seasonDelta(r.place, humans), r.won);
  }
  router.get('/season', (req, res) => {
    rollSeasons();
    const season = currentSeason();
    const h = req.headers.authorization ?? '';
    const viewer = userFromToken(h.startsWith('Bearer ') ? h.slice(7) : '');
    const mine = viewer ? store.rankedOf(season, viewer.id) : undefined;
    res.json({
      ok: true, season, endsOn: nextSeasonStart(season), divisions: DIVISIONS, dieFrom: SEASON_DIE_FROM, titleFrom: SEASON_TITLE_FROM, die: `ds-${season}`,
      me: viewer ? { points: mine?.points ?? 0, games: mine?.games ?? 0, wins: mine?.wins ?? 0, division: divisionOf(mine?.points ?? 0).id, rank: mine ? store.rankedRank(season, mine.points) : null } : null,
      top: store.rankedTop(season, 50).map((t, i) => ({ rank: i + 1, ...t, division: divisionOf(t.points).id })),
    });
  });

  /** XP gagnée : comptée pour la ligue de la semaine. Appelée à chaque partie terminée et récompensée. */
  function leagueGain(userId: string, xp: number) {
    serie.played(userId); // série de jours joués (une fois par jour, server/serie.ts)
    if (xp <= 0) return;
    rollLeagues();
    const week = weekId();
    const u = store.userById(userId);
    if (!u) return;
    if (!store.leagueRow(week, userId)) store.leagueJoin(week, userId, u.league, LEAGUE_SIZE);
    store.leagueAdd(week, userId, xp);
  }
  /** Clubs : chaque victoire d'un membre remplit le coffre commun de la semaine. */
  function clubWin(userId: string) {
    rollClubs();
    const c = store.clubOf(userId);
    if (c) store.clubAddWin(weekId(), c.id, userId);
  }
  /** Fin de semaine : chaque membre qui a contribué reçoit le palier atteint par le coffre du club. */
  function rollClubs() {
    const cur = weekId();
    const last = store.getMeta('clubs_rolled');
    if (last === cur) return;
    for (const week of store.clubWeeksBefore(cur)) {
      if (last && week < last) continue;
      const rows = store.clubContributors(week);
      const total = new Map<string, number>();
      for (const r of rows) total.set(r.club_id, (total.get(r.club_id) ?? 0) + r.wins);
      for (const r of rows) {
        const tier = [...CLUB_CHEST].reverse().find((t) => (total.get(r.club_id) ?? 0) >= t.wins);
        const u = tier && store.userById(r.user_id);
        if (u) { const p = store.profileOf(u); store.saveProfile(u.id, { ...p, coins: p.coins + tier!.coins }); }
      }
    }
    store.setMeta('clubs_rolled', cur);
  }

  const inviteProgress = (referrerId: string) =>
    store.referees(referrerId, 500).filter((f) => { const fp = store.profileOf(f); return fp.stats.played - (fp.refBase ?? 0) >= INVITE_SET_GAMES; }).length;
  /** Set « Feu et Glace » : offert quand INVITE_SET_FRIENDS filleuls ont joué INVITE_SET_GAMES parties. */
  function checkInviteSet(referrerId: string) {
    const r = store.userById(referrerId);
    if (!r) return;
    const rp = store.profileOf(r);
    const missing = INVITE_DICE.map((c) => c.id).filter((id) => !rp.owned.includes(id));
    if (!missing.length || inviteProgress(r.id) < INVITE_SET_FRIENDS) return;
    store.saveProfile(r.id, { ...rp, owned: [...rp.owned, ...missing] });
    void social.push(r.id, 'Set « Feu et Glace » débloqué !', `${INVITE_SET_FRIENDS} amis ont rejoint le comptoir : vos 3 dés légendaires vous attendent.`, '/');
  }

  /**
   * Parrainage : quand un filleul a joué REFERRAL_GAMES parties (vérifiées par le serveur), il reçoit
   * des pièces de bienvenue et son parrain un sac de dés, au plus REFERRAL_BAGS_MAX sacs par parrain.
   */
  function checkReferral(userId: string) {
    const u = store.userById(userId);
    if (u?.referred_by) checkInviteSet(u.referred_by);
    if (!u?.referred_by || u.referral_paid) return;
    const p = store.profileOf(u);
    if (p.stats.played - (p.refBase ?? 0) < REFERRAL_GAMES) return;
    store.markReferralPaid(u.id);
    store.saveProfile(u.id, { ...p, coins: p.coins + REFERRAL_BONUS });
    const r = store.userById(u.referred_by);
    if (!r) return;
    const rp = store.profileOf(r);
    if ((rp.referralBags ?? 0) >= REFERRAL_BAGS_MAX) return;
    store.saveProfile(r.id, { ...rp, bags: Math.min(BAGS_MAX, (rp.bags ?? 0) + 1), referralBags: (rp.referralBags ?? 0) + 1 });
    void social.push(r.id, 'Parrainage réussi !', `${u.username} a joué ${REFERRAL_GAMES} parties : un sac de dés vous attend.`, '/');
  }
  /** Rivalités : chaque partie en ligne compte pour chaque paire de comptes de la table. */
  function recordRivalry(rankedUserIds: string[]) {
    for (let i = 0; i < rankedUserIds.length; i++)
      for (let j = i + 1; j < rankedUserIds.length; j++)
        if (rankedUserIds[i] !== rankedUserIds[j]) store.h2hRecord(rankedUserIds[i], rankedUserIds[j]);
  }

  /** Pseudo et photo d'un compte (cartes des joueurs en partie). */
  const publicInfo = (userId: string) => {
    const u = store.userById(userId);
    if (!u) return null;
    const p = store.profileOf(u);
    return { account: u.username, photo: photoUrl(u), title: titleLabel(p.title) ?? undefined, accessory: accessoryEmoji(p.equipped.accessoire) || undefined, prestige: p.prestige || undefined, dice: p.equipped.dice, trail: p.fx?.trainee, fete: p.fx?.fete,
      // Réputation de la Tournée des comptoirs (profil serveur ; rien sans étoile) : montrée à table en ligne.
      rep: repOf(p.tdc) };
  };
  /** Bistrots entre amis : partie arbitrée par le serveur (défis entre amis), branché par app.ts. */
  let verifiedGame: (g: VerifiedGame) => void = () => {};
  const setVerifiedGame = (f: (g: VerifiedGame) => void) => { verifiedGame = f; };
  const social = createSocial({ router, store, auth, userOf, fail, adjust, coinsOf, brusselsDate, brusselsHour, now: () => opts.now?.() ?? Date.now(), onDuelEnd: (g) => verifiedGame(g),
    onPlayed: (id) => { serie.played(id); } });
  const messages = createMessages({ router, store, auth, userOf, fail, push: social.push, userFromToken, now: () => opts.now?.() ?? Date.now() });
  createDiscord({ router, store, auth, userOf, userFromToken, now: () => opts.now?.() ?? Date.now(), env: opts.discord?.env, discordApi: opts.discord?.api });
  // Coups Fourrés (mode cartes) : collection, decks, boosters, ligue et missions.
  /**
   * Coups Fourrés : pièces et XP (monnaie générale) d'une partie terminée, au barème du 421 ; contre
   * l'ordinateur, plafond quotidien commun avec le solo du 421 et du Courtisan.
   */
  const cfGeneralReward = (userId: string, o: { won: boolean; place: number; players: number; minutes: number; botLevel?: CfLevel | null; day: string }) => {
    const u = store.userById(userId);
    if (!u) return null;
    if (o.botLevel && store.bumpSolo(userId, o.day) > SOLO_CAP) return null;
    const reward = cfCoinReward({ ...o, now: opts.now?.() ?? Date.now() });
    const applied = applyPlainReward(store.profileOf(u), reward, o.day);
    // Sac de dés : la règle du 421 et du Courtisan (même chance, sac garanti au bout de 10 parties,
    // compteur commun), tirée ici ; rien pour une partie de moins de 1 min 30.
    const bag = dixMilleBagRoll(applied.profile, { won: o.won, players: o.players, minutes: o.minutes, mode: o.botLevel ? 'solo' : 'online' });
    // Saint-Nicolas / fêtes : la partie compte pour les défis d'événement.
    store.saveProfile(userId, applyFetesGame(bag.profile, { game: 'cf', won: o.won }, o.day).profile);
    leagueGain(userId, reward.xp);
    // Partie contre l'ordinateur rejouée par le serveur (server/cards-online.ts) : classement solo de la semaine.
    const week = o.botLevel ? soloWeek.record(userId, { game: 'cf', won: o.won, level: o.botLevel, opponents: Math.max(1, o.players - 1) }) : null;
    return { coins: reward.coins + applied.levelBonusCoins, xp: reward.xp, bags: bag.found, ...(week ? { week } : {}) };
  };
  const cards = createCards({ router, store, auth, userOf, fail, now: () => opts.now?.() ?? Date.now(), push: (u, t, b, url) => void social.push(u, t, b, url), rng: opts.cardsRng, generalReward: cfGeneralReward });
  // Coups Fourrés : l'énigme du jour (score recalculé ici, une validation par jour).
  const enigme = createCfEnigme({ router, store, auth, userOf, fail, now: () => opts.now?.() ?? Date.now() });
  // Saint-Nicolas et fêtes : calendrier de l'avent (jour du serveur).
  createFetes({ router, store, auth, userOf, fail, now: () => opts.now?.() ?? Date.now() });

  return { jackpot, serie, social, messages, cards, enigme, router, dixMilleOnlineEnd, pokerOnlineEnd, setPresence, setCfPresence, seasonGame, rollSeasons, userFromToken, recordRivalry, rollLeagues, weekId, onlineGameEnd, publicInfo, coinsOf, adjust, stake, release, winPot, tournamentEnd, isBlocked, setVerifiedGame };
}
