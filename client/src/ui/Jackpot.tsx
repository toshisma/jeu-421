/**
 * Jackpot du 421 (règles : shared/jackpot.ts, serveur : server/jackpot.ts).
 *
 * - `useJackpot` : montant en direct. Relu toutes les 20 s (page visible) sur GET /api/jackpot, et mis à
 *   jour tout de suite par la connexion de présence (événements « jackpot » et « jackpot:won »).
 * - `JackpotPill` : pastille dorée posée sur la tuile du 421 de l'accueil (pas de nouvelle rangée).
 * - `JackpotBanner` : grand bandeau doré du menu du 421.
 * - `JackpotTable` : rappel discret pendant une partie en ligne, grande fête quand quelqu'un gagne à la table.
 * - `JackpotToast` : annonce d'un gain aux autres joueurs du site (ailleurs qu'à la table du gagnant).
 */
import { useEffect, useRef, useState } from 'react';
import { api } from '../account/api';
import { fmtNum, tr } from '../i18n/lang';
import type { MessageKey } from '../../../shared/i18n';
import { isJpCondition, type JackpotPublic, type JackpotWon, type JpCondition } from '../../../shared/jackpot';
import { STANDALONE } from './Screens';
import { sound } from '../audio/sound';

// --- État partagé -------------------------------------------------------------------------------
let current: JackpotPublic | null = null;
const listeners = new Set<(j: JackpotPublic | null) => void>();
const set = (j: JackpotPublic) => {
  if (!j || typeof j.amount !== 'number' || !isJpCondition(j.condition)) return;
  current = { amount: j.amount, condition: j.condition, since: j.since, last: j.last ?? null };
  for (const f of listeners) f(current);
};
let started = false;
let lastLoad = 0;
const load = () => {
  if (STANDALONE) return;
  lastLoad = Date.now();
  api<JackpotPublic & { ok: boolean }>('/jackpot').then(set).catch(() => {});
};
function start() {
  if (started || STANDALONE || typeof window === 'undefined') return;
  started = true;
  window.addEventListener('421:jackpot', (e) => set((e as CustomEvent).detail as JackpotPublic));
  window.addEventListener('421:jackpot-won', (e) => { const w = (e as CustomEvent).detail as JackpotWon; if (w?.next) set(w.next); });
  window.addEventListener('421:jackpot-table', (e) => { const w = (e as CustomEvent).detail as JackpotWon; if (w?.next) set(w.next); });
  setInterval(() => { if (!document.hidden && Date.now() - lastLoad > 19_000) load(); }, 20_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - lastLoad > 8_000) load(); });
  load();
}

/** Jackpot en direct (null tant que le serveur n'a pas répondu, ou hors ligne). */
export function useJackpot(): JackpotPublic | null {
  const [v, setV] = useState(current);
  useEffect(() => { start(); listeners.add(setV); setV(current); return () => { listeners.delete(setV); }; }, []);
  return v;
}

const reduced = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

/** Nombre qui « compte » jusqu'à sa nouvelle valeur quand il change (direct si mouvements réduits). */
export function useCountUp(target: number | undefined, ms = 900): number | undefined {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (target == null) return;
    const a = from.current;
    from.current = target;
    if (a == null || a === target || reduced()) { setShown(target); return; }
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      setShown(Math.round(a + (target - a) * e));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return shown;
}
/** Petit « bond » quand le montant augmente. */
function useBump(n: number | undefined): boolean {
  const [b, setB] = useState(false);
  const prev = useRef(n);
  useEffect(() => {
    if (n != null && prev.current != null && n !== prev.current) { setB(true); const t = setTimeout(() => setB(false), 700); prev.current = n; return () => clearTimeout(t); }
    prev.current = n;
  }, [n]);
  return b;
}

export const jpCond = (c: JpCondition) => tr(`jp.cond.${c}` as MessageKey);
export const jpShort = (c: JpCondition) => tr(`jp.short.${c}` as MessageKey);

/** Pièce dorée dessinée (pas d'émoji : même rendu partout). */
export function JpCoin({ size = 18, style }: { size?: number; style?: React.CSSProperties }) {
  return <i className="jp-coin" style={{ width: size, height: size, ...style }} aria-hidden><b>421</b></i>;
}

/** Demande au menu du 421 de faire défiler jusqu'au bandeau du jackpot (pastille de l'accueil touchée). */
const SCROLL_KEY = '421.jp.scroll';
export const askJackpotScroll = () => { try { sessionStorage.setItem(SCROLL_KEY, '1'); } catch { /* */ } };

// --- Accueil : pastille sur la tuile du 421 -------------------------------------------------------
export function JackpotPill({ jp }: { jp: JackpotPublic | null }) {
  const n = useCountUp(jp?.amount);
  const bump = useBump(jp?.amount);
  if (!jp || n == null) return null;
  return (
    <span className={`jp-pill${bump ? ' bump' : ''}`} onClick={askJackpotScroll} title={tr('jp.aria', { n: jp.amount })}>
      <JpCoin size={16} /><b aria-hidden>{fmtNum(n)}</b><span className="sr-only">{tr('jp.aria', { n: jp.amount })}</span>
    </span>
  );
}

// --- Menu du 421 : grand bandeau --------------------------------------------------------------------
export function JackpotBanner({ guest, onPlay, onAccount }: { guest: boolean; onPlay?: () => void; onAccount?: () => void }) {
  const jp = useJackpot();
  const n = useCountUp(jp?.amount, 1200);
  const bump = useBump(jp?.amount);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    let want = false;
    try { want = sessionStorage.getItem(SCROLL_KEY) === '1'; sessionStorage.removeItem(SCROLL_KEY); } catch { /* */ }
    if (want) setTimeout(() => ref.current?.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' }), 120);
  }, []);
  if (STANDALONE) return null;
  return (
    <section className={`jp-banner${bump ? ' bump' : ''}`} ref={ref} aria-label={tr('jp.title')}>
      <span className="jp-shine" aria-hidden />
      <div className="jp-top">
        <span className="jp-coins" aria-hidden><JpCoin size={34} /><JpCoin size={26} /></span>
        <div className="jp-head">
          <span className="jp-kicker">{tr('jp.title')} <em>{tr('jp.online')}</em></span>
          <b className="jp-amount" aria-live="polite">{n != null ? fmtNum(n) : '…'} <small>{tr('jp.coins')}</small></b>
        </div>
      </div>
      {jp && <p className="jp-cond"><span>{tr('jp.how')}</span> {jpCond(jp.condition)}</p>}
      <div className="jp-foot">
        <small className="jp-last">{jp?.last ? tr('jp.last', { name: jp.last.name, n: fmtNum(jp.last.amount) }) : tr('jp.none')}</small>
        {guest ? (onAccount && <button className="jp-btn" onClick={onAccount}>{tr('jp.guestBtn')}</button>) : (onPlay && <button className="jp-btn" onClick={onPlay}>{tr('jp.play')}</button>)}
      </div>
      {guest ? <p className="jp-note">{tr('jp.guest')}</p> : <p className="jp-note">{tr('jp.house')}</p>}
    </section>
  );
}

// --- Partie en ligne : rappel et grande fête --------------------------------------------------------
/** Rappel discret (montant + condition), posé sous le haut de l'écran de partie (GameScreen `topExtra`). */
export function JackpotReminder() {
  const jp = useJackpot();
  const n = useCountUp(jp?.amount);
  if (!jp || n == null) return null;
  return (
    <div className="jp-ingame" title={jpCond(jp.condition)}>
      <JpCoin size={14} /><b>{fmtNum(n)}</b><small>{jpShort(jp.condition)}</small>
    </div>
  );
}

/** Grande fête quand quelqu'un remporte le jackpot à cette table. */
export function JackpotTable({ meId }: { meId?: string | null }) {
  const [won, setWon] = useState<(JackpotWon & { playerId?: string }) | null>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null;
    const on = (e: Event) => {
      const w = (e as CustomEvent).detail as JackpotWon & { playerId?: string };
      if (!w || typeof w.amount !== 'number') return;
      // Laisser les dés retomber avant la fête.
      t = setTimeout(() => { setWon(w); try { sound.treasure(); } catch { /* */ } }, reduced() ? 300 : 2300);
    };
    window.addEventListener('421:jackpot-table', on);
    return () => { window.removeEventListener('421:jackpot-table', on); if (t) clearTimeout(t); };
  }, []);
  useEffect(() => { if (!won) return; const t = setTimeout(() => setWon(null), 9000); return () => clearTimeout(t); }, [won]);
  return won ? <JackpotCelebration won={won} mine={!!meId && won.playerId === meId} onClose={() => setWon(null)} /> : null;
}

export function JackpotCelebration({ won, mine, onClose }: { won: JackpotWon; mine: boolean; onClose: () => void }) {
  // Le montant défile de 0 jusqu'au gain.
  const [target, setTarget] = useState(0);
  useEffect(() => { const t = setTimeout(() => setTarget(won.amount), 60); return () => clearTimeout(t); }, [won.amount]);
  const shown = useCountUp(target, 1600);
  return (
    <div className="jp-party" role="dialog" aria-modal="true" aria-label={tr('jp.won.title')} onClick={onClose}>
      <div className="jp-party-rays" aria-hidden />
      <div className="jp-party-rain" aria-hidden>{Array.from({ length: 18 }, (_, i) => <JpCoin key={i} size={16 + (i % 4) * 5} style={{ left: `${(i * 53 + 7) % 97}%`, animationDelay: `${((i * 0.41) % 2.8).toFixed(2)}s`, animationDuration: `${2.4 + (i % 5) * 0.3}s` }} />)}</div>
      <div className="jp-party-card" onClick={(e) => e.stopPropagation()}>
        <JpCoin size={64} />
        <h2>{tr('jp.won.title')}</h2>
        <p className="jp-party-amount">{fmtNum(shown ?? won.amount)} <small>{tr('jp.coins')}</small></p>
        <p className="jp-party-who">{mine ? tr('jp.won.you', { n: fmtNum(won.amount) }) : tr('jp.won.other', { name: won.name, n: fmtNum(won.amount) })}</p>
        <p className="jp-party-small">{tr('jp.won.with', { cond: jpShort(won.condition) })}</p>
        {won.next && <p className="jp-party-small">{tr('jp.won.next', { cond: jpShort(won.next.condition) })}</p>}
        <button className="jp-btn" onClick={onClose} autoFocus>{tr('jp.won.ok')}</button>
      </div>
    </div>
  );
}

// --- Annonce aux autres joueurs du site -------------------------------------------------------------
export function JackpotToast() {
  const [w, setW] = useState<JackpotWon | null>(null);
  useEffect(() => {
    start();
    let atTable = 0;
    const onTable = () => { atTable = Date.now(); };
    const onWon = (e: Event) => {
      const d = (e as CustomEvent).detail as JackpotWon;
      if (!d || typeof d.amount !== 'number') return;
      // À la table du gagnant, la grande fête suffit (l'événement de la table arrive en même temps).
      setTimeout(() => { if (Date.now() - atTable > 5000) setW(d); }, 400);
    };
    window.addEventListener('421:jackpot-table', onTable);
    window.addEventListener('421:jackpot-won', onWon);
    return () => { window.removeEventListener('421:jackpot-table', onTable); window.removeEventListener('421:jackpot-won', onWon); };
  }, []);
  useEffect(() => { if (!w) return; const t = setTimeout(() => setW(null), 6500); return () => clearTimeout(t); }, [w]);
  if (!w) return null;
  return <div className="jp-toast" role="status" onClick={() => setW(null)}><JpCoin size={22} /><span>{tr('jp.toast', { name: w.name, n: fmtNum(w.amount) })}</span></div>;
}
