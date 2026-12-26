/* ================= v16 : affichage 3D (gfx3d/) =================
   Affichage seulement : le moteur, les règles et le serveur sont les mêmes. Les deux canvas 2D restent en place, transparents,
   pour les chiffres et la saisie. Sans accélération graphique (ou si le téléphone peine trop), le jeu garde l'affichage 2D. */
let G3=null,g3Last=0,g3Lost=0,g3Day=false;
/* décor de jour de la pub pour le premier monde (étapes 1 à 10) : en réserve depuis la v16.3, la nuit est revenue dès le début.
   Pour le remettre : DAY_ON=true. localStorage pf-jour='1' l'allume sur un seul appareil (tests). */
const DAY_ON=false, dayPref=(()=>{try{return localStorage.getItem('pf-jour')==='1';}catch(e){return false;}})();
const dayWorld=E=>(DAY_ON||dayPref)&&E.type!=='titan'&&worldOf(E.stage)===1;
function g3SetDay(on){if(on!==g3Day){g3Day=on;document.body.classList.toggle('jour',on);}}
const g3Pref=()=>{try{return localStorage.getItem('pf-3d');}catch(e){return null;}}; // '0' = coupée dans les réglages, '1' = forcée (tests), absent = automatique
function g3SetPref(on){try{if(on)localStorage.removeItem('pf-3d');else localStorage.setItem('pf-3d','0');}catch(e){}}
function g3Start(){
  if(G3||typeof PF3D==='undefined'||g3Pref()==='0')return !!G3;
  const old=$('gl3'),c=old.cloneNode();old.replaceWith(c); // un canvas neuf : un contexte perdu ou refusé ne se réutilise pas
  try{G3=PF3D.create(c,{force:g3Pref()==='1',onLost:()=>{g3Stop();if(++g3Lost<=3)setTimeout(g3Start,1200);},onSlow:()=>{g3Stop();toast(t('g3_slow'));}});}catch(e){G3=null;}
  document.body.classList.toggle('g3',!!G3);resize();return !!G3;
}
function g3Stop(){const g=G3;G3=null;g3SetDay(false);document.body.classList.remove('g3');if(g)try{g.dispose();}catch(e){}resize();}
/* zones de l'écran où la scène doit placer le plateau et l'ennemi (le canvas 3D couvre toute la page) */
function g3Layout(){const b=$('bw').getBoundingClientRect(),a=bcv.getBoundingClientRect();if(b.height<40||a.height<20)return;
  G3.layout({w:innerWidth,h:innerHeight,dpr:window.devicePixelRatio||1,board:{l:b.left-10,r:b.right+10,t:b.top+2,b:b.bottom-2},foe:{x:a.left+a.width/2,y:a.top+a.height*.56,r:a.height*.28}});}
function drawScene3D(dt,now){
  const pn=performance.now(),raw=g3Last?Math.min(1,(pn-g3Last)/1000):.016;g3Last=pn;const E=R.E;
  fx.trauma=Math.max(0,fx.trauma-1.7*dt);fx.glow*=Math.pow(0.22,dt);if(fx.flash>0)fx.flash=Math.max(0,fx.flash-dt*1.5);
  fx.pop={};fx.sq={};fx.back=null;
  bfx.hitT=Math.max(0,bfx.hitT-dt*5);bfx.phaseT=Math.max(0,bfx.phaseT-dt*0.7);bfx.popT=Math.min(1,bfx.popT+dt*3.5);
  fx.beams=fx.beams.filter(b=>(b.t+=dt)<=0.5);
  const boss=R.mode==='boss',frost=R.t<R.frostUntil,windup=boss&&!frost&&E.atkT<=CFG.enemy.windup?1-E.atkT/CFG.enemy.windup:0;
  const aura=new Set();for(let i=0;i<R.cells.length;i++){const C=R.cells[i];if(C&&C.l&&weaponOf(C.l).id==='dia')for(const j of nb(i))if(R.cells[j]&&R.cells[j].l)aura.add(j);}
  if(drag&&!R.cells[drag.from])drag=null; // la gemme tenue a disparu (attaque du boss)
  let snap=null,over=-1;if(drag){snap=snapTarget(drag.from,drag.x,drag.y);over=cellIdx(drag.x,drag.y);}
  g3SetDay(dayWorld(E));
  G3.frame({cells:R.cells,N:R.N,jokerCap:jokerCap(),aura,E,foeHue:enemyHue(),world:{k:E.th,h:enemyHue(),day:g3Day},drag:drag?{from:drag.from,x:drag.cx,y:drag.cy,snap,over}:null,
    shots:fx.shots,beams:fx.beams,hit:bfx.hitT,phase:bfx.phaseT,popT:bfx.popT,windup,frost,burn:!!(R.burn&&R.burn.until>R.t),shield:!!E.shieldL&&R.t>=R.breakUntil,trauma:fx.trauma,glow:fx.glow,motion:motionOK()},dt,raw);
  fx.shots=fx.shots.filter(s=>{s.t+=dt;if(s.t>=0.22){shotLanded(s);return false;}return true;});
  /* par-dessus : chiffres du plateau et guide du tutoriel */
  const c=cx,r=cv.getBoundingClientRect(),at=(x,y,h)=>{const p=G3.toScreen(x/cell,y/cell,h);return [p.x-r.left,p.y-r.top];};
  c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,r.width,r.height);
  fx.floats=fx.floats.filter(f=>{const [x,y]=at(f.x,f.y);return drawFloat(c,f,dt,x,y);});
  if(tutoStep===1&&!drag){const pair=findPair();if(pair){const [a,b]=pair.map(i=>at(...fx.at(i),.5));drawGuide(c,a,b,now);}}
  /* arène : minuteur d'attaque du boss et dégâts */
  const d=bxc,q=bcv.getBoundingClientRect();d.setTransform(dpr,0,0,dpr,0,0);d.clearRect(0,0,BW,BH);
  if(boss){const p=G3.foeScreen();bossRing(d,p.x-q.left,p.y-q.top,Math.min(p.r*1.75,BH*.46),E,windup,now);}
  drawNums(d,dt);
}
