// v15 : toucher une ligne (boutique, événement, route des records) ouvre son détail ; achat depuis le détail = même chemin que le bouton de la ligne
const {chromium}=require('playwright');
let ok=0,ko=0;const T=(n,c,x)=>{if(c)ok++;else{ko++;console.log('KO',n,x===undefined?'':JSON.stringify(x));}};
(async()=>{const b=await chromium.launch();const errs=[];
for(const lang of ['fr','en','de']){
const p=await b.newPage({viewport:{width:390,height:844},locale:lang});await p.route(/supabase\.co/,r=>r.abort());p.on('pageerror',e=>errs.push(lang+': '+e.message));
await p.goto('file:///home/claude/fusion/wrapped.html');await p.waitForTimeout(600);
const ev=(f,a)=>p.evaluate(f,a);
await ev(()=>{const G=window.__G,S=G.S;S.bestStage=40;S.gems=5000;S.run.sparks=1e6;S.chest=900;G.navReset();G.navUnlock();});
const open=async(tab,pane)=>{await ev(([t,pn])=>{const G=window.__G;if(pn)G.shopPane=pn;document.querySelector(`.nav [data-tab="${t}"]`).click();},[tab,pane]);await p.waitForTimeout(150);};
const keys=async()=>ev(()=>[...document.querySelectorAll('#panel [data-det]')].map(e=>e.dataset.det));
const detail=async k=>{await ev(k=>{const r=document.querySelector(`#panel [data-det="${k}"]`);const t=r.querySelector('b')||r;t.click();},k);await p.waitForTimeout(80);return ev(()=>({open:!document.getElementById('veil').hidden,h:document.querySelector('#modal h2')?.textContent,li:[...document.querySelectorAll('#modal .hlp li')].map(l=>l.textContent),proxy:!!document.querySelector('#modal [data-proxy]'),raw:document.getElementById('modal').innerHTML}));};
const close=()=>ev(()=>document.querySelector('#modal [data-close]').click());
await open('shop','offers');let ks=await keys();T(lang+' offres : lignes détaillables',ks.includes('sgift')&&ks.includes('wo')&&ks.includes('of:starter')&&ks.includes('of:loot')&&ks.includes('of:chest')&&ks.includes('of:noads'),ks);
for(const k of ks){const d=await detail(k);T(lang+' détail '+k,d.open&&d.h&&d.li.length>=1&&!/\{|undefined|NaN|det_/.test(d.raw),d);if(lang==='fr'&&['of:starter','wo','of:chest'].includes(k))await p.screenshot({path:`/tmp/det-${k.replace(':','-')}.png`});await close();}
// bouton de la ligne : achat direct, pas de détail
let g0=await ev(()=>window.__G.S.gems);await ev(()=>document.querySelector('#shopGift').click());await p.waitForTimeout(80);
let r=await ev(()=>({g:window.__G.S.gems,veil:!document.getElementById('veil').hidden}));T(lang+' bouton cadeau : direct',r.g>g0&&!r.veil,[g0,r]);
// achat via le détail (offre de la semaine)
g0=await ev(()=>window.__G.S.gems);await detail('wo');await ev(()=>document.querySelector('#modal [data-proxy]').click());await p.waitForTimeout(100);
r=await ev(()=>({g:window.__G.S.gems,wo:!!window.__G.S.week.wo,veil:!document.getElementById('veil').hidden}));T(lang+' achat semaine depuis le détail',r.wo&&r.g<g0&&!r.veil,[g0,r]);
// pack de départ : détail → confirmation → achat
await detail('of:starter');await ev(()=>document.querySelector('#modal [data-proxy]').click());await p.waitForTimeout(100);
let cf=await ev(()=>!!document.querySelector('#modal [data-confirm="starter"]'));T(lang+' départ : confirmation après détail',cf);
await ev(()=>document.querySelector('#modal [data-confirm]').click());await p.waitForTimeout(100);
r=await ev(()=>({st:window.__G.S.starter,keys:[...document.querySelectorAll('#panel [data-det]')].map(e=>e.dataset.det)}));T(lang+' départ acheté et retiré',r.st&&!r.keys.includes('of:starter'),r);
// onglet bonus
await open('shop','bonus');ks=await keys();T(lang+' bonus : lignes',ks.includes('adb')&&ks.includes('gb')&&ks.includes('ads')&&ks.includes('pk:0'),ks);
for(const k of ks){const d=await detail(k);T(lang+' détail '+k,d.open&&d.li.length>=2&&!/\{|undefined|NaN|det_/.test(d.raw),d);if(lang==='fr'&&k==='pk:2')await p.screenshot({path:'/tmp/det-pk.png'});await close();}
g0=await ev(()=>window.__G.S.gems);const sp0=await ev(()=>window.__G.S.run.sparks);await detail('pk:0');await ev(()=>document.querySelector('#modal [data-proxy]').click());await p.waitForTimeout(100);
r=await ev(()=>({g:window.__G.S.gems,sp:window.__G.S.run.sparks}));T(lang+' pack étincelles depuis le détail',r.g<g0&&r.sp>sp0,[g0,sp0,r]);
await detail('gb');await ev(()=>document.querySelector('#modal [data-proxy]').click());await p.waitForTimeout(100);T(lang+' boost gemmes depuis le détail',await ev(()=>window.__G.S.boostUntil>Date.now()));
// sans gemmes : bouton du détail suit la ligne
await ev(()=>{window.__G.S.gems=0;window.__G.renderTab();});const d0=await detail('pk:3');T(lang+' sans gemmes : bouton présent',d0.proxy);await close();
// quêtes : route des records + événement
await ev(()=>{const S=window.__G.S;S.road=3;S.bestStage=40;});await open('quests');ks=await keys();T(lang+' quêtes : route détaillable',ks.includes('road'),ks);
if(ks.includes('road')){const d=await detail('road');T(lang+' détail route',d.li.length===3&&!/\{|NaN|det_/.test(d.raw),d);if(lang==='fr')await p.screenshot({path:'/tmp/det-road.png'});await close();}
// clavier
await open('shop','offers');await ev(()=>{const r=document.querySelector('#panel [data-det="of:loot"]');r.focus();});await p.keyboard.press('Enter');await p.waitForTimeout(80);T(lang+' Entrée ouvre le détail',await ev(()=>!document.getElementById('veil').hidden));await p.keyboard.press('Escape');
await p.close();}
T('aucune erreur JS',errs.length===0,errs);
console.log(`${ok} OK, ${ko} KO`);await b.close();})();
