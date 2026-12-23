// v16.1 : équilibre des étincelles : réserve d'absence, minutes de production, ralentissement des étapes 30 à 100
const {pfApply,pfMakeEngine}=require('./pf_core.js');const src=require('./pf_src.js')();
let ok=0,ko=0;const T=(n,c,x)=>{if(c)ok++;else{ko++;console.log('KO',n,x===undefined?'':JSON.stringify(x));}};
const near=(a,b)=>Math.abs(a-b)<1e-6*Math.max(1,Math.abs(b)),H=36e5,t0=Date.UTC(2026,10,18,12); // mercredi, sans événement
const eng=(t=t0)=>pfMakeEngine(src,t);
const mk=(o={})=>{const G=eng(),S=G.fresh();S.tz=60;S.lastSeen=t0;Object.assign(S.run,{sparks:1000,stage:20,max:20,brate:10,srate:999,res:5000},o);S.bestStage=20;return S;};
const act=(S,action,t,o={})=>pfApply(src,S,Object.assign({action,payload:{}},o),t);
// --- la réserve se remplit en jouant, jamais avec les cadeaux
for(const [nom,prep,part] of [['de base',()=>{},0.25],['Veille 4',S=>{S.up.off=4;},0.31],['Veille 10',S=>{S.up.off=10;},0.4],['Veille 30',S=>{S.up.off=30;},0.4],['pass',S=>{S.pass.prem=true;},0.35],['Veille 10 + pass',S=>{S.up.off=10;S.pass.prem=true;},0.5]]){
  const G=eng();G.S=G.fresh();G.passState();prep(G.S);G.S.run.stage=12;G.S.run.max=12;G.S.run.tb.auto=10;G.S.up.gold=20;G.newRun();const s0=G.S.run.sparks;for(let i=0;i<1200;i++)G.runTick(0.25);
  const g=G.S.run.sparks-s0;T(`réserve ${nom} : ${part*100} % des gains de jeu`,g>50&&near(G.S.run.res,g*part),{g,res:G.S.run.res});
  const r0=G.S.run.res;G.give({s:1e6});T(`réserve ${nom} : un cadeau ne la remplit pas`,G.S.run.res===r0);}
// --- versement
let r=act(mk(),'hello',t0+H);T('1 h : 10 % du débit hors boost (pas le débit boosté)',r.result.offline.sparks===3600&&near(r.state.run.res,1400),r.result.offline);
r=act(mk(),'hello',t0+9*H);T('9 h : jamais plus que la réserve',r.result.offline.sparks===5000&&r.state.run.res===0,r.result.offline);
{const r2=act(r.state,'hello',t0+18*H);T('réserve vide : plus rien',!r2.result.offline);
 const r3=act(r.state,'ad',t0+9*H+5000,{payload:{kind:'offline'}});T('pub : double le versement une fois, sans retoucher la réserve',r3.result.ok&&r3.result.sparks===5000&&r3.state.run.res===0);}
r=act(mk({res:1e9}),'hello',t0+9*H);T('sans Veille : 2 h comptées',r.result.offline.sparks===7200);
{const S=mk();S.skin='obsidienne';S.skins.push('obsidienne');const x=act(S,'hello',t0+9*H);T('Obsidienne : +10 % aussi quand la réserve limite',x.result.offline.sparks===5500&&x.state.run.res===0,x.result.offline);}
// --- anciennes parties et anciens clients
{const S=mk();delete S.run.res;const x=act(S,'hello',t0+9*H);T('partie d\'avant la v16.1 : une absence de base conservée',x.result.offline.sparks===7200&&x.state.run.res===0,x.result);}
{const S=mk();const x=act(S,'sync',t0+60e3,{sim:{run:{sparks:1400,stage:20,brate:10}}});T('ancien client (réserve absente) : remplie par le serveur',near(x.state.run.res,5100),x.state.run.res);}
{const S=mk();const x=act(S,'sync',t0+60e3,{sim:{run:{sparks:1400,stage:20,brate:10,res:5100}}});T('client à jour : réserve acceptée',x.state.run.res===5100);}
for(const v of [1e30,NaN,'9e9',-5,null]){const x=act(mk(),'sync',t0+60e3,{sim:{run:{sparks:1000,stage:20,brate:10,res:v}}});T('réserve trafiquée ('+v+') : bornée',isFinite(x.state.run.res)&&x.state.run.res>=0&&x.state.run.res<1e5,x.state.run.res);}
// --- Réfraction
{const S=mk({stage:35,max:35});S.bestStage=35;const x=act(S,'prestige',t0+1000);T('Réfraction : réserve vidée',x.result.ok&&x.state.run.res===0);}
{const G=eng();G.S=mk({stage:40,max:40});G.newRun();G.R.E.hp=G.R.E.max*0.1;G.R.bossT=0.01;G.runTick(0.05);const w=G.R.extWait>0;G.doPrestige();let e=null;try{for(let i=0;i<400;i++)G.runTick(0.05);}catch(x){e=x.message;}T('Réfraction pendant le choix « +10 s » : pas de plantage',w&&!e&&G.S.run.stage>=1&&!G.S.run.fled,{w,e});}
// --- quêtes : minutes de production
{const G=eng();G.S=mk();T('guilde : 7, 15, 30, 60, 120 min',G.CFG.guild.rewards.map(x=>x.min).join()==='7,15,30,60,120'&&G.CFG.guild.rewards.map(x=>x.g).join()==='5,10,20,35,60');
 T('pass gratuit : 5 min aux 40 paliers concernés, gemmes inchangées',G.PASS.filter(x=>x.f.m===5).length===40&&G.PASS.every(x=>!x.f.m||x.f.m===5)&&G.PASS.reduce((a,x)=>a+(x.f.g|0),0)===120);
 T('coffres du pass payant inchangés',G.PASS.filter(x=>x.p.m===120).length===10);}
// --- ralentissement
{const C=eng().CFG;const k=n=>C.enemy.hp(n+1)/C.enemy.hp(n);T('PV : ×1,6 avant 30, ×1,79 de 30 à 100, ×1,15 après',near(k(21),1.6)&&near(k(51),1.6*1.12)&&near(k(151),Math.pow(1.6,0.3)));}
console.log(`t7bal : ${ok} OK, ${ko} KO`);process.exit(ko?1:0);
