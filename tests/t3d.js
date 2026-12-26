// v16 : affichage 3D dans le vrai jeu (saisie, pièces, combat, mondes, réglage, repli en 2D, fuites). Horloge pas à pas, jamais le vrai serveur.
// node t3d.js [saisie|combat|mechant|repli|duree]  (sans argument : tout)
const {chromium}=require('playwright');
let ok=0,ko=0;const T=(n,c,x)=>{if(c)ok++;else{ko++;console.log('KO',n,x===undefined?'':JSON.stringify(x).slice(0,300));}};
const JOUR=process.env.JOUR==='1'; // décor de jour en réserve (r_3d.js, DAY_ON) : JOUR=1 node t3d.js combat
const errs=[];const ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
async function open(b,vp,pref='1',{manual=true}={}){
  const c=await b.newContext({viewport:vp,hasTouch:true,isMobile:true,locale:'fr-FR'}),p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|ERR_BLOCKED/.test(m.text()))errs.push('console '+m.text().slice(0,200));});
  await p.route(/supabase\.co/,r=>r.abort());
  await p.addInitScript(([v,man,jour])=>{if(jour)localStorage.setItem('pf-jour','1');if(v!=null&&!localStorage.t3d){localStorage.t3d=1;localStorage.setItem('pf-3d',v);}if(!man)return;
    const q=[];let now=performance.now();window.requestAnimationFrame=f=>{q.push(f);return q.length;};performance.now=()=>now;/* les dessins eux-mêmes sont sautés (rendu logiciel trop lent ici) : on teste la scène et la saisie, l'image se juge sur captures */
    for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])WebGL2RenderingContext.prototype[k]=()=>{};
    window.__run=(s,dt=1/30)=>{for(let t=0;t<s;t+=dt){now+=dt*1000;for(const f of q.splice(0))f(now);}};},[pref,manual,JOUR]);
  await p.goto('file:///home/claude/fusion/wrapped.html');await p.waitForTimeout(700);
  p.ev=(f,a)=>p.evaluate(f,a);p.run=(s,dt)=>p.evaluate(([s,dt])=>__run(s,dt),[s,dt]);
  if(manual){await p.run(.2);await p.ev(()=>{const G=__G,S=G.S;S.st.tuto=9;G.tutoStep=0;document.getElementById('hint').hidden=true;S.bestStage=S.maxStage=200;S.run.sparks=0;S.medals={};
    /* partie posée : n = taille du plateau, st = étape ; ennemi increvable et aucune gemme neuve */
    window.__set=(b,st,cells)=>{S.up.board=b;S.run.stage=S.run.max=st;S.run.fled=false;S.run.cells=null;S.run.tb.auto=0;G.startRun();const R=G.R;R.E.hp=R.E.max=1e90;R.cells.fill(null);cells&&Object.entries(cells).forEach(([i,c])=>{R.cells[i]=typeof c==='number'?{l:c}:c;});R.spawnT=-1e9;return R.N;};
    window.__pos=i=>{const N=G.R.N,p=G.G3.toScreen(i%N+.5,Math.floor(i/N)+.5);return [p.x,p.y];};window.__lv=()=>G.R.cells.map(c=>c?(c.l||c.k):0);});}
  return p;}
const S1={
async saisie(b){for(const vp of [{width:390,height:844},{width:360,height:640},{width:412,height:915},{width:1024,height:700}]){const p=await open(b,vp),L=vp.width+'×'+vp.height;
  T(L+' : 3D active',await p.ev(()=>!!__G.G3&&document.body.classList.contains('g3')));
  for(const bo of [0,1,2]){const N=await p.ev(b=>__set(b,3,{0:1}),bo);await p.run(.5);T(`${L} plateau ${N}×${N}`,N===4+bo&&await p.ev(()=>__G.G3.dbg.N)===N);
    /* chaque case se vise au centre et près des bords ; le plateau tient dans sa zone, sans passer sous les boutons */
    const r=await p.ev(()=>{const N=__G.R.N,g=__G.G3,bad=[];let out=0;const z=document.getElementById('bw').getBoundingClientRect();for(let i=0;i<N*N;i++)for(const [du,dv] of [[.5,.5],[.15,.5],[.85,.5],[.5,.15],[.5,.85]]){const s=g.toScreen(i%N+du,Math.floor(i/N)+dv),b=g.toBoard(s.x,s.y);if(Math.floor(b.u)!==i%N||Math.floor(b.v)!==Math.floor(i/N))bad.push(i);if(s.x<0||s.x>innerWidth||s.y<z.top-4||s.y>z.bottom+4)out++;}const a=g.toScreen(.5,.5),c=g.toScreen(1.5,.5),d=g.toScreen(.5,1.5);return {bad,out,w:c.x-a.x,h:d.y-a.y};});
    T(`${L} ${N}×${N} : toutes les cases se visent juste`,!r.bad.length,r.bad);T(`${L} ${N}×${N} : plateau dans sa zone`,r.out===0,r.out);T(`${L} ${N}×${N} : cases assez grandes (≥ 30 px)`,r.w>=30&&r.h>=26,r);}
  /* gestes réels à la souris */
  const drag=async(a,c,n=6)=>{const [x0,y0]=await p.ev(i=>__pos(i),a),[x1,y1]=typeof c==='number'?await p.ev(i=>__pos(i),c):c;await p.mouse.move(x0,y0);await p.mouse.down();for(let k=1;k<=n;k++){await p.mouse.move(x0+(x1-x0)*k/n,y0+(y1-y0)*k/n);await p.run(.05);}await p.mouse.up();await p.run(.4);};
  await p.ev(()=>__set(0,3,{0:1,5:1,10:3,3:{l:2,fog:1e9},12:{k:'lock',until:1e9},15:{k:'joker'}}));await p.run(.6);
  await drag(0,5);let l=await p.ev(()=>__lv());T(L+' : fusion au doigt',l[5]===2&&l[0]===0,l);
  await drag(5,6);l=await p.ev(()=>__lv());T(L+' : déplacement vers une case vide',l[6]===2&&l[5]===0,l);
  await drag(6,10);l=await p.ev(()=>__lv());T(L+' : gemmes différentes, retour',l[6]===2&&l[10]===3,l);
  await drag(12,13);l=await p.ev(()=>__lv());T(L+' : case verrouillée immobile',l[12]==='lock'&&l[13]===0,l);
  await drag(10,[5,vp.height-5]);l=await p.ev(()=>__lv());T(L+' : lâcher hors du plateau, retour',l[10]===3,l);
  await drag(15,6);l=await p.ev(()=>__lv());T(L+' : joker sur une gemme',l[6]===3&&l[15]===0,l);
  await drag(6,10);l=await p.ev(()=>__lv());T(L+' : fusion en chaîne',l[10]===4,l);
  const d=await p.ev(()=>{const G=__G.G3.dbg,c=__G.R.cells;return {same:c.every((x,i)=>!!x===!!G.slots[i]),n:G.vis,m:G.meshes,rest:G.slots.every(s=>!s||Math.abs(s.y-.63)<.2)};});T(L+' : pièces affichées = plateau du moteur',d.same&&d.n===d.m&&d.rest,d);
  await p.context().close();}},
async combat(b){const p=await open(b,{width:390,height:844});
  for(const [st,key] of [[1,'0mob'],[5,'0mini'],[10,'0boss'],[11,'1mob'],[20,'1boss'],[25,'2mini'],[30,'2boss'],[40,'3boss'],[50,'4boss'],[61,'1mob']]){await p.ev(s=>__set(0,s,{0:2,1:3,2:4}),st);await p.run(.6);const f=await p.ev(()=>[__G.G3.dbg.foe.key,__G.R.E.th+__G.R.E.type,__G.G3.dbg.world,__G.G3.foeScreen()]);T('étape '+st+' : bon ennemi affiché',f[0].startsWith(f[1])&&(st===61||f[1]===key),f);
    T('étape '+st+' : ennemi dans l\'arène',f[3].x>100&&f[3].x<290&&f[3].y>20&&f[3].y<190,f[3]);}
  /* tirs : chaque arme touche, les dégâts du moteur ne passent pas par la 3D */
  await p.ev(()=>{__set(0,3,{});for(let i=0;i<8;i++)__G.R.cells[i]={l:i+1};});const h0=await p.ev(()=>__G.R.E.hp=1e6);await p.run(3);let r=await p.ev(()=>({hp:__G.R.E.hp,calls:__G.G3.dbg.calls}));T('les 8 armes tirent',r.hp<h0,r);
  /* attaques de boss des 5 mondes */
  for(const [st,k] of [[10,'lock'],[20,'burn'],[30,'fog'],[40,'heal'],[50,'shuffle']]){await p.ev(s=>{__set(0,s,{0:2,1:3,2:4,3:5,5:6,6:7,9:2});__G.R.E.atkT=.4;},st);await p.run(.9);const s=await p.ev(()=>{const G=__G.G3.dbg,c=__G.R.cells;return {lv:__lv(),key:G.slots.map(x=>x&&x.key),same:c.every((x,i)=>!!x===!!G.slots[i]),fog:c.filter(x=>x&&x.fog).length,at:__G.R.E.atkT};});
    T('attaque '+k+' affichée',s.same&&s.at>1&&(k!=='lock'||s.key.includes('lock'))&&(k!=='fog'||s.key.filter(x=>x==='f').length===s.fog&&s.fog>0)&&(k!=='burn'||s.lv.filter(Boolean).length<7),s);}
  /* bouclier de mi-combat, gel, mort, butin */
  await p.ev(()=>{__set(0,30,{0:1});const E=__G.R.E;E.hp=E.max=100;E.hp=50.2;});await p.run(1.2);T('bouclier du boss visible',await p.ev(()=>__G.R.E.shieldL>0&&__G.G3.dbg.shield));
  await p.ev(()=>{__G.R.breakUntil=__G.R.t+5;});await p.run(.1);T('bouclier brisé : caché',await p.ev(()=>!__G.G3.dbg.shield));
  const k0=await p.ev(()=>__G.S.st.kills);await p.ev(()=>{__set(0,4,{0:3});__G.R.E.hp=.5;__G.R.E.max=10;});await p.run(2.2);r=await p.ev(k=>({k:__G.S.st.kills-k,sh:__G.G3.dbg.shards,hp:__G.R.E.max}),k0);T('ennemi vaincu : éclats puis ennemi suivant',r.k>0&&r.sh>0&&r.hp!==10,r);
  await p.ev(()=>{__set(0,10,{0:3});__G.R.E.hp=.5;__G.R.E.max=1e4;});await p.run(2.5);r=await p.ev(()=>[__G.S.run.stage,__G.G3.dbg.world]);T('boss vaincu : le monde change',r[0]===11&&r[1]==='1|22',r);
  /* décor de jour : monde 1 seulement ; il glisse vers la nuit au monde 2, et le premier monde des cycles suivants reste de nuit */
  const dec=()=>p.ev(()=>{const g=__G.G3.dbg;return {w:g.world,day:g.day,c:g.clouds,sky:g.sky,css:document.body.classList.contains('jour'),fp:getComputedStyle(document.getElementById('stgN')).webkitTextStrokeWidth};});
  for(const s of [1,5,10]){await p.ev(s=>__set(0,s,{0:1}),s);await p.run(1.8);const d=await dec();if(!JOUR)T('étape '+s+' : nuit dès le début',d.w==='0|188'&&d.day===0&&!d.c&&!d.css&&d.fp==='0px',d);else T('étape '+s+' : plein jour',d.w==='jour|188'&&d.day===1&&d.c&&d.sky==='#3fa9f5'&&d.css&&d.fp!=='0px',d);}
  await p.ev(()=>__set(0,11,{0:1}));await p.run(.6);if(JOUR){const d=await dec();T('jour vers nuit : transition progressive',d.day>0&&d.day<1&&!d.css,d);}
  for(const s of [11,21,31,41,51,101]){await p.ev(s=>__set(0,s,{0:1}),s);await p.run(1.8);const d=await dec();T('étape '+s+' : nuit',d.day===0&&!d.c&&d.sky!=='#3fa9f5'&&!d.css&&d.fp==='0px',d);}
  /* jokers, Titan, agrandissement, Réfraction */
  await p.ev(()=>{__set(0,12,{0:1,1:1,2:2,3:2,4:3});});await p.run(.5);
  await p.ev(()=>{const G=__G;G.S.up.board=1;G.growBoard&&G.growBoard();if(G.R.N===4){G.S.up.board=0;G.S.build=[];G.S.run.sparks=1e9;G.startBuild('board',0);G.S.build.forEach(b=>b.until=0);G.tickBuild(1);}});await p.run(.6);r=await p.ev(()=>({N:__G.R.N,g:__G.G3.dbg.N,n:__G.G3.dbg.vis,c:__G.R.cells.filter(Boolean).length}));T('plateau agrandi en direct',r.N===5&&r.g===5&&r.n===r.c&&r.c>=5,r);
  r=await p.ev(()=>{const G=__G;if(!G.startTitan)return null;const o=G.CFG.titan.days;G.CFG.titan.days=[0,1,2,3,4,5,6];const k=G.startTitan();G.CFG.titan.days=o;return k;});await p.run(1);if(r!==null){r=await p.ev(()=>[__G.R.mode,__G.G3.dbg.foe.key]);T('Titan affiché',r[0]==='titan'&&/titan/.test(r[1]),r);T('Titan : toujours de nuit',!(await dec()).css&&!/jour/.test((await dec()).w));T('Titan : le temps avance et le score s\'affiche',await p.ev(()=>__G.R.titanT<__G.CFG.titan.time-.5&&/·/.test(document.getElementById('tmr').textContent)));await p.ev(()=>{__G.R.titanT=.05;});await p.run(1);T('fin du Titan : retour au combat',await p.ev(()=>__G.R.mode==='farm'&&!/titan/.test(__G.G3.dbg.foe.key)));}else T('Titan testable',false);
  await p.ev(()=>{__set(0,60,{0:6,1:7});__G.S.up.board=0;});await p.run(.4);r=await p.ev(()=>{const g=__G.doPrestige&&__G.doPrestige();return {g,st:__G.S.run.stage};});await p.run(1.2);const s=await p.ev(()=>({st:__G.S.run.stage,ok:__G.R.cells.every((x,i)=>!!x===!!__G.G3.dbg.slots[i]),w:__G.G3.dbg.world}));T('Réfraction : retour à l\'étape 1, plateau neuf',s.st<=5&&s.ok&&s.w===(JOUR?'jour|188':'0|188'),[r,s]);
  await p.context().close();},
/* v17.1 : caractère des ennemis (gestes, blessure, couronne, sorties), sans effet sur les règles */
async mechant(b){const p=await open(b,{width:390,height:844}),d=()=>p.ev(()=>{const g=__G.G3.dbg;return {...g.foe,leaving:g.leaving,geo:g.geo,type:__G.R.E.type};});
  const until=async(f,n=120,s=.1)=>{for(let i=0;i<n;i++){const x=await d();if(f(x))return x;await p.run(s);}return null;};
  await p.ev(()=>{__set(0,3,{0:1});});await p.run(1);let f=await d();T('créature : pas de mains ni de couronne',f.hands.length===0&&f.crown===null,f);
  for(const [st,w] of [[5,0],[15,1],[25,2],[35,3],[45,4]]){await p.ev(s=>__set(0,s,{}),st);await p.run(1);f=await d();T('gardien du monde '+(w+1)+' : deux mains, sans couronne',f.key.startsWith(w+'mini')&&f.hands.length===2&&f.crown===null,f);}
  const rest=[];
  for(const [st,w,k] of [[10,0,'strike'],[20,1,'strike'],[30,2,'strike'],[40,3,'heal'],[50,4,'strike']]){const L='boss du monde '+(w+1)+' : ';
    await p.ev(()=>{__set(0,3,{});});await p.run(.5);await p.ev(s=>{__set(0,s,{0:2,1:3,5:4});__G.R.E.atkT=99;},st);await p.run(.2);f=await d();T(L+'entrée',f.act==='enter'&&f.hands.length===2,f);
    await p.run(2);f=await d();T(L+'couronne droite à pleine vie',f.act!=='enter'&&Math.abs(f.crown)<.02,f);await p.run(.6);rest.push(JSON.stringify((await d()).hands[1].map(x=>Math.round(x*2))));
    T(L+'provocation',!!await until(x=>x.act==='taunt'));await until(x=>!x.act);
    await p.ev(()=>{__G.R.E.atkT=3;});await p.run(2.7);f=await d();T(L+'élan, mains levées',f.hands[0][1]>.9&&f.hands[1][1]>.9,f);
    T(L+'attaque ('+k+')',!!await until(x=>x.act===k,20,.05));T(L+'rit après son attaque',!!await until(x=>x.act==='laugh',40,.05));
    await p.ev(()=>{const E=__G.R.E;E.phase=2;E.atkT=99;E.hp=E.max*.4;});await p.run(1);f=await d();T(L+'couronne de travers à 40 %',f.crown<-.05,f);
    await p.ev(()=>{const E=__G.R.E;E.hp=E.max*.15;});await p.run(1.5);f=await d();T(L+'couronne tombée à 15 %',f.crown==='tombée',f);}
  T('cinq postures de repos différentes',new Set(rest).size===5,rest);
  /* défaite : le boss éclate après un temps ; l'ennemi suivant attend puis se bat normalement */
  await p.ev(()=>{__set(0,10,{0:3});__G.R.E.hp=.5;__G.R.E.max=1e4;});f=await until(x=>x.leaving==='éclate',60,.05);T('boss vaincu : il se fissure',!!f&&f.type==='mob'&&f.wait>0,f);await p.run(.9);f=await d();T('boss vaincu : place au suivant',!f.leaving&&f.wait<=0,f);
  /* fuite du joueur, faute de temps */
  await p.ev(()=>__set(0,20,{}));await p.run(1.5);await p.ev(()=>{__G.R.bossT=.01;__G.R.extUsed=true;});f=await until(x=>x.leaving==='salue',20,.05);T('temps écoulé : le boss salue et s\'en va',!!f&&f.type!=='boss',f);await p.run(1.4);T('puis la créature arrive',!(await d()).leaving);
  /* gel : plus de gestes ; Titan : mains, couronne, départ */
  await p.ev(()=>{__set(0,20,{});__G.R.E.atkT=99;});await p.run(2.5);await until(x=>!x.act);await p.ev(()=>{__G.R.frostUntil=__G.R.t+60;});await p.run(10);T('gelé : il ne provoque plus',(await d()).act==='');
  await p.ev(()=>__set(0,12,{}));await p.run(.5);await p.ev(()=>{const G=__G,o=G.CFG.titan.days;G.CFG.titan.days=[0,1,2,3,4,5,6];G.startTitan();G.CFG.titan.days=o;});await p.run(2);f=await d();T('Titan : mains et couronne',/titan/.test(f.key)&&f.hands.length===2&&f.crown!==null&&f.crown!=='tombée',f);
  await p.ev(()=>{__G.R.titanT=.01;});T('Titan : il salue en partant',!!await until(x=>x.leaving==='salue',20,.05));await p.run(1.5);
  /* pas de fuite de mémoire au fil des boss */
  const cyc=async()=>{for(const s of [10,20,30,40,50]){await p.ev(s=>__set(0,s,{}),s);await p.run(.3);}await p.ev(()=>__set(0,3,{}));await p.run(1.2);return (await d()).geo;};await cyc();const g1=await cyc();await cyc();const g2=await cyc();T('20 boss affichés : aucune fuite',g2<=g1,[g1,g2]);
  await p.context().close();},
async repli(b){let p=await open(b,{width:390,height:844});
  /* réglage du Profil */
  const tab=n=>p.ev(n=>{__G.navReset();__G.navUnlock();__G.setTab(n);},n);
  await tab('profile');await p.run(.2);T('réglage « Affichage 3D » présent et coché',await p.ev(()=>document.getElementById('set3d').checked));
  await p.ev(()=>document.getElementById('set3d').click());await tab('home');await p.run(.5);T('coupée : textes de jour retirés en 2D',await p.ev(()=>!document.body.classList.contains('jour')));T('coupée : 2D, scène cachée',await p.ev(()=>!__G.G3&&!document.body.classList.contains('g3')&&getComputedStyle(document.getElementById('gl3')).display==='none'));
  const ink=()=>p.ev(()=>{const c=document.getElementById('board'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=16)if(d[i]>200)n++;return n/(d.length/16);});
  await p.waitForTimeout(200);await p.run(.2);{const k=await ink();T('2D : plateau dessiné',k>.6,k);}
  await p.ev(()=>{__set(0,3,{0:1,5:1});});await p.run(.3);let bb=await p.locator('#board').boundingBox();const c=bb.width/4;await p.mouse.move(bb.x+c*.5,bb.y+c*.5);await p.mouse.down();await p.mouse.move(bb.x+c*1.2,bb.y+c*1.2);await p.mouse.move(bb.x+c*1.5,bb.y+c*1.5);await p.mouse.up();T('2D : fusion au doigt',await p.ev(()=>__lv()[5]===2));
  T('2D : le Titan se lance sans figer le jeu',await p.ev(()=>{const G=__G,o=G.CFG.titan.days;G.CFG.titan.days=[0,1,2,3,4,5,6];const k=G.startTitan();G.CFG.titan.days=o;const t0=G.R.titanT;__run(1);const r=k&&G.R.titanT<t0-.5&&document.getElementById('stgN').textContent===G.R.E.name;G.R.titanT=.01;__run(.3);return r&&G.R.mode==='farm';}));
  /* le réglage survit au redémarrage. En file://, ce Chromium perd parfois le stockage au rechargement (vérifié sur une page vide) : contrôle fait sur une adresse http */
  {const c=await b.newContext({viewport:{width:390,height:844}}),w=await c.newPage();await w.route('**/*',r=>r.request().url()==='http://jeu.test/'?r.fulfill({path:'/home/claude/fusion/wrapped.html',contentType:'text/html'}):r.abort());await w.goto('http://jeu.test/');await w.waitForTimeout(500);
   await w.evaluate(()=>{localStorage.setItem('pf-3d','1');});await w.reload();await w.waitForTimeout(900);const on=await w.evaluate(()=>!!__G.G3);await w.evaluate(()=>{__G.setTab('profile');document.getElementById('set3d').click();});await w.reload();await w.waitForTimeout(900);const k=await w.evaluate(()=>[!!__G.G3,localStorage.getItem('pf-3d')]);T('réglage gardé au redémarrage',on&&!k[0]&&k[1]==='0',[on,k]);await c.close();}
  await p.ev(()=>{localStorage.setItem('pf-3d','1');return __G.g3Start();});await p.run(.4);T('réactivée en cours de partie',await p.ev(()=>!!__G.G3)&&await ink()<.2);
  /* contexte perdu (appli en arrière-plan) : 2D tout de suite, 3D de retour */
  await p.ev(()=>{const c=document.getElementById('gl3');c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();});await p.waitForTimeout(300);await p.run(.3);T('contexte perdu : le jeu continue en 2D',await p.ev(()=>!__G.G3)&&await ink()>.6);
  await p.waitForTimeout(1500);await p.run(.4);T('contexte perdu : la 3D revient seule',await p.ev(()=>!!__G.G3&&!!__G.G3.dbg.foe));
  /* rotation / redimensionnement, fenêtres */
  await p.setViewportSize({width:360,height:640});await p.waitForTimeout(200);await p.run(.3);T('redimensionnement : canvas à la taille de l\'écran',await p.ev(()=>{const c=document.getElementById('gl3');return c.width===innerWidth&&c.height===innerHeight;}));
  for(const q of [1,2,0])await p.ev(q=>__G.G3.quality(q),q).then(()=>p.run(.2)).then(async()=>T('qualité '+q,await p.ev(()=>__G.G3.q)===q));
  /* nombre de pièces, allers-retours d'onglets */
  for(const n of ['atelier','quests','clan','shop','profile','home'])await tab(n).then(()=>p.run(.1));T('onglets : retour au jeu en 3D',await p.ev(()=>__G.tab==='home'&&!!__G.G3));
  await p.context().close();
  /* appareil sans accélération graphique, en automatique : 2D, sans erreur */
  p=await open(b,{width:390,height:844},null);await p.ev(()=>1);const auto=await p.ev(()=>!!__G.G3);T('sans carte graphique : 2D automatique',auto===false);await p.context().close();},
async duree(b){const p=await open(b,{width:390,height:844});
  await p.ev(()=>{__set(2,33);__G.S.run.sparks=1e9;__G.R.spawnT=0;__G.S.run.tb.cad=20;__G.S.run.tb.auto=30;__G.R.E.hp=__G.R.E.max=50;});await p.run(4,1/15);const a=await p.ev(()=>__G.G3.dbg);
  for(let k=0;k<4;k++)await p.run(8,1/15);const z=await p.ev(()=>({...__G.G3.dbg,st:__G.S.run.stage,m:__G.S.st.merges}));
  T('partie de 36 s : le combat avance',z.st>33&&z.m>20,{st:z.st,m:z.m});T('pas de pièces oubliées',z.meshes<=z.vis+z.ghosts+1&&z.vis<=36,{m:z.meshes,v:z.vis,g:z.ghosts});T('mémoire graphique stable',z.geo<a.geo+90&&z.tex<a.tex+40,{a:[a.geo,a.tex],z:[z.geo,z.tex]});T('nombre d\'appels de dessin raisonnable',z.calls<480,z.calls);
  await p.context().close();}};
(async()=>{const b=await chromium.launch({args:ARGS});const L=process.argv.slice(2);for(const k of L.length?L:Object.keys(S1))await S1[k](b);await b.close();T('aucune erreur de page',!errs.length,errs);console.log(`t3d ${L.join(' ')} : ${ok} OK, ${ko} KO`);process.exit(ko?1:0);})().catch(e=>{console.log('KO plantage',e.stack.slice(0,600));process.exit(1);});
