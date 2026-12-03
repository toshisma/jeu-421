// Test « vue d'un joueur » de Coups Fourrés (0.68) : joue une vraie partie dans Chromium en ne touchant QUE
// ce qu'un joueur peut toucher (visible, non couvert) et signale boutons inaccessibles, écrans bloqués, textes bizarres.
// Serveur local : PORT=3681 DATABASE_PATH=/tmp/x.sqlite MIN_SOLO_MS=0 npm start (après npm run build)
// Usage : node scripts/cf-parcours-joueur.cjs "http://localhost:3681/?jouer=cartes" /tmp/cf/g 360 640 600 1
// Joueur automatique « comme un humain » : ne clique que ce qui est visible et non couvert.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const [,, url, out, w, h, steps, opps] = process.argv;
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const mob=+w<700;
const ctx=await b.newContext({viewport:{width:+w,height:+h},deviceScaleFactor:1,isMobile:mob,hasTouch:mob,locale:'fr-FR'});
const p=await ctx.newPage();
const issues=new Set(); const note=(s)=>{ if(!issues.has(s)){issues.add(s); console.log('!!',s);} };
p.on('pageerror',e=>note('PAGEERROR '+e.message.slice(0,200)));
p.on('console',m=>{if(m.type()==='error')note('CONSOLE '+m.text().slice(0,200))});
await p.goto(url);
const scan = async () => p.evaluate(()=>{
  const out=[]; let i=0;
  for(const b of document.querySelectorAll('button')){const r=b.getBoundingClientRect();const s=getComputedStyle(b); if(!(r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&+s.opacity!==0))continue;
    const cx=r.left+r.width/2, cy=r.top+r.height/2; const inView=cy>=0&&cy<=innerHeight&&cx>=0&&cx<=innerWidth; const top=inView?document.elementFromPoint(cx,cy):null; const reach=!!top&&(top===b||b.contains(top));
    b.dataset.k='k'+(i++); out.push({k:b.dataset.k,t:(b.innerText||b.getAttribute('aria-label')||'').replace(/\s+/g,' ').trim().slice(0,50),cls:b.className.toString().slice(0,60),param:!!b.closest('.cfn-param-row'),inModal:!!b.closest('.cfn-fiche, .sheet, .cf-modal, .cfn-sheet'),off:b.disabled,reach,inView,y:Math.round(r.y)});}
  const txt=document.body.innerText;
  const bad=[]; for(const m of txt.matchAll(/(undefined|NaN|\[object|\bcf\.[a-z_]+\.[a-z_]+|\{[a-z]+\})/g)) bad.push(m[0]);
  const ov=document.documentElement.scrollWidth>innerWidth+1;
  return {btns:out,bad,ov,banner:(document.querySelector('.cfn-banner')?.innerText||'').replace(/\s+/g,' ').slice(0,90),end:!!document.querySelector('.cf-end, .cfn-end, [class*="end-screen"]')};
});
let shot=0, kept=0, last='', same=0, played=0, ended=false;
for(let i=0;i<+steps;i++){
  await p.waitForTimeout(1500);
  const s=await scan();
  if(s.bad.length) note('TEXTE BIZARRE: '+[...new Set(s.bad)].join(', ')+' | bandeau: '+s.banner);
  if(s.ov) note('DEBORDEMENT HORIZONTAL');
  const bs=s.btns; const pick=(re,cls)=>bs.find(x=>(re?re.test(x.t):true)&&(!cls||cls.test(x.cls))&&!x.off&&x.reach);
  // boutons d'action qui existent mais qu'on ne peut pas toucher
  const modalOpen=bs.some(x=>x.inModal&&x.reach); for(const x of bs) if(/^(Lancer les dés|Relancer|M.arrêter|Passer|Jouer|Garder)/.test(x.t)&&!x.reach&&!x.off&&!(modalOpen&&x.inView)) note(`BOUTON INACCESSIBLE « ${x.t} » (${x.inView?'couvert':'hors écran'}) y=${x.y} bandeau: ${s.banner}`);
  const state=s.banner+'|'+bs.filter(x=>x.reach).map(x=>x.t).join(',');
  if(state===last) same++; else {same=0; last=state;}
  if(same===12) { note('BLOQUÉ ? même écran 25 fois: '+s.banner+' || '+bs.filter(x=>x.reach&&!x.off).map(x=>x.t).slice(0,12).join(' / ')); await p.screenshot({path:`${out}-stuck-${i}.png`}); }
  if(i%3===0) await p.screenshot({path:`${out}-${String(shot++).padStart(3,'0')}.png`});
  if(/Rejouer|Revanche|Encore une/.test(bs.map(x=>x.t).join('|')) && !ended){ ended=true; console.log(i,'FIN DE PARTIE', s.banner); await p.screenshot({path:`${out}-end.png`}); }
  if(ended) { if(i%5===0) break; continue; }
  const chain=[['fast',()=>{ if(globalThis.fast) return null; const f=bs.find(x=>x.t==='×2'||/deux fois plus vite/.test(x.t)); if(f&&f.reach){globalThis.fast=1; return f;} return null; }],['ok',()=>pick(/^OK$|^Oui|^Passer$|^Compris/)],['tuto',()=>pick(/^Passer le tutoriel/)],['visite',()=>pick(/^Passer la visite/)],
    ['main',()=>pick(/Garder (cette|la|ma) main|^Valider|^Commencer/)],['bot',()=>pick(/^Contre l.ordinateur/)],
    ['nopp',()=>(+opps>1&&!globalThis.op)?(globalThis.op=1,pick(new RegExp('^'+opps+' ordinateurs'))):null],
    ['fermerFin',()=>null],['jouerC',()=>pick(/^Jouer Contre/)],['parcours',()=>pick(/Je connais déjà le jeu/)],['deck',()=>pick(/^Jouer avec/)],['param',()=>{const o=bs.filter(x=>x.param&&!x.off&&x.reach); return o.length?o[Math.floor(Math.random()*o.length)]:null;}],['jouerCarte',()=>pick(/^Installer|^Jouer ·|^Jouer (ce|cette|la carte)|^Poser|^Riposter|^Jouer$|^Valider|^Choisir/)],
    ['choice',()=>pick(null,/cf-choice|choice-opt|cf-resp-card|cfn-resp/)],['lancer',()=>pick(/^Lancer les dés/)]];
  let c=null, why='';
  for(const [n,f] of chain){ c=f(); if(c){why=n;break;} }
  if(!c){
    const card = bs.filter(x=>/cfn-hc/.test(x.cls)&&/\bok\b/.test(x.cls)&&x.reach);
    const r=pick(/^Relancer/); const k=bs.filter(x=>/^Garder le/.test(x.t)&&!x.off&&x.reach);
    if(card.length && Math.random()<0.5){ c=card[0]; }
    else if(r && k.length && kept<1 && Math.random()<0.6){ c=k[Math.floor(Math.random()*k.length)]; kept++; }
    else if(r && Math.random()<0.7){ c=r; kept=0; } else { c=pick(/M.arrêter/)||pick(/^Passer|^Ne rien|^Laisser/); kept=0; }
  }
  if(c){ try{ await p.click(`[data-k="${c.k}"]`,{timeout:2500}); if(/cfn-hc/.test(c.cls)) played++; console.log(i,'->',why,c.t.slice(0,45),'|',s.banner.slice(0,60));}catch(e){note('CLIC IMPOSSIBLE « '+c.t+' » '+e.message.split('\n')[0].slice(0,80));} }
}
console.log('CARTES TOUCHÉES',played,'FIN',ended);
await b.close();})();
