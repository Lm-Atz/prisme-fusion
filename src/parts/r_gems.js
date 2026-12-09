/* ================= pièces en verre taillé (pièce de référence + famille) ================= */
const HUES=[196,262,328,18,46,148,178,228,292,352,84,166];
const hueOf=l=>HUES[(l-1)%HUES.length];
const SPEC=['255,94,126','255,179,71','255,230,109','108,240,194','94,200,255','157,123,255'];
function poly(c,x,y,r,sides,rot){c.beginPath();const n=sides||16;for(let k=0;k<n;k++){const a=rot+k*2*Math.PI/n-Math.PI/2,px=x+r*Math.cos(a),py=y+r*Math.sin(a);k?c.lineTo(px,py):c.moveTo(px,py);}c.closePath();}
function vtx(r,n,rot){const p=[];for(let k=0;k<n;k++){const a=rot+k*2*Math.PI/n-Math.PI/2;p.push([r*Math.cos(a),r*Math.sin(a)]);}return p;}
function spark(c,x,y,s){
  c.save();c.translate(x,y);c.globalCompositeOperation='lighter';
  SPEC.slice(0,4).forEach((col,i)=>{const o=(i-1.5)*0.7;c.strokeStyle=`rgba(${col},.6)`;c.lineWidth=1.3;c.beginPath();c.moveTo(-s+o,o);c.lineTo(s+o,o);c.moveTo(o,-s+o);c.lineTo(o,s+o);c.stroke();});
  c.fillStyle='#fff';c.beginPath();c.arc(0,0,s*0.2,0,7);c.fill();c.restore();
}
/* Une gemme : couronne de facettes éclairées en haut à gauche, table claire, contour sombre, reflet, étincelle spectrale. */
function gemBody(c,r,n,h,sat,L0,t,seed,rot=0){
  const out=vtx(r,n,rot),inn=vtx(r*0.54,n,rot),LA=-2.35;
  for(let k=0;k<n;k++){const a=out[k],b=out[(k+1)%n],ia=inn[k],ib=inn[(k+1)%n];
    const mid=Math.atan2((a[1]+b[1])/2,(a[0]+b[0])/2),sh=0.5+0.5*Math.cos(mid-LA);
    c.fillStyle=`hsl(${h} ${sat}% ${L0-20+sh*36}%)`;c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.lineTo(ib[0],ib[1]);c.lineTo(ia[0],ia[1]);c.closePath();c.fill();}
  const g=c.createLinearGradient(-r*.5,-r*.5,r*.45,r*.5);g.addColorStop(0,`hsl(${h} ${sat}% ${Math.min(92,L0+30)}%)`);g.addColorStop(1,`hsl(${h} ${sat}% ${L0+2}%)`);
  c.fillStyle=g;c.beginPath();inn.forEach((p,k)=>k?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath();c.fill();
  c.lineWidth=1;c.strokeStyle=`hsla(${h},90%,92%,.32)`;c.beginPath();for(let k=0;k<n;k++){c.moveTo(out[k][0],out[k][1]);c.lineTo(inn[k][0],inn[k][1]);}c.stroke();
  c.beginPath();out.forEach((p,k)=>k?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath();c.lineWidth=Math.max(1.6,r*0.07);c.strokeStyle=`hsl(${h} 70% 16%)`;c.stroke();
  c.fillStyle='rgba(255,255,255,.6)';c.beginPath();c.ellipse(-r*.2,-r*.25,r*.17,r*.07,-0.6,0,7);c.fill();
  const tw=0.5+0.5*Math.sin(t*2.6+seed*1.7);if(tw>0.55){const p=out[(seed*3)%n];spark(c,p[0]*0.92,p[1]*0.92,r*0.22*tw);}
}
/* v15 « Prismes vivants » : chaque gemme a un visage. Deux yeux pour les héros (les ennemis n'en ont qu'un), une humeur par niveau, clignement de temps en temps. */
function eye(c,x,y,s,kind,look,h){
  const ink=`hsl(${h} 70% 14%)`;c.lineCap='round';c.lineJoin='round';
  if(kind==='happy'){c.strokeStyle=ink;c.lineWidth=s*0.42;c.beginPath();c.arc(x,y+s*0.25,s*0.75,Math.PI*1.15,Math.PI*1.85);c.stroke();return;}
  if(kind==='wink'){c.strokeStyle=ink;c.lineWidth=s*0.42;c.beginPath();c.moveTo(x-s*0.7,y);c.quadraticCurveTo(x,y+s*0.45,x+s*0.7,y);c.stroke();return;}
  if(kind==='star'){c.fillStyle='#fff6e4';c.beginPath();for(let k=0;k<10;k++){const a=-Math.PI/2+k*Math.PI/5,rr=k%2?s*0.5:s*1.15;c.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr);}c.closePath();c.fill();c.strokeStyle=ink;c.lineWidth=s*0.22;c.stroke();return;}
  const ry=kind==='lid'?s*0.62:s*1.05,rx=s*0.82;
  c.fillStyle='#fff6e4';c.beginPath();c.ellipse(x,y,rx,ry,0,0,7);c.fill();c.strokeStyle=ink;c.lineWidth=s*0.22;c.stroke();
  const px=x+look[0]*rx*0.35,py=y+look[1]*ry*0.3+(kind==='lid'?s*0.12:0);
  c.fillStyle=ink;c.beginPath();c.arc(px,py,Math.min(rx,ry)*0.58,0,7);c.fill();
  c.fillStyle='#fff';c.beginPath();c.arc(px-s*0.2,py-s*0.25,s*0.2,0,7);c.fill();
  if(kind==='lid'){c.fillStyle=`hsl(${h} 75% 42%)`;c.beginPath();c.ellipse(x,y-ry*0.55,rx*1.1,ry*0.7,0,Math.PI,0);c.fill();c.strokeStyle=ink;c.beginPath();c.moveTo(x-rx*1.05,y-ry*0.35);c.lineTo(x+rx*1.05,y-ry*0.35);c.stroke();}
}
const EXPR=[
 {e:'open',m:'o',look:[0,0]},          //1 curieux
 {e:'open',m:'smile',look:[0.3,0]},    //2 content
 {e:'happy',m:'open',look:[0,0]},      //3 ravi
 {e:'lid',m:'smirk',look:[0.4,0]},     //4 sûr de lui
 {e:'open',m:'D',look:[0,-0.4],spark:1},//5 émerveillé
 {e:'open',m:'flat',look:[0.5,0.2],brow:1},//6 déterminé
 {e:'wink',m:'smile',look:[0,0],e2:'open'},//7 complice
 {e:'happy',m:'D',look:[0,0],blush:1}, //8 fier
];
function drawFace(c,r,l,h,opt={}){
  let ex=opt.gold?{e:'star',m:'D',look:[0,0],blush:1}:(opt.expr||EXPR[(l-1)%8]);
  if(opt.t!=null&&!opt.gold&&((opt.t+(opt.seed||0)*1.37)%4.3)<0.13)ex=Object.assign({},ex,{e:'wink',e2:'wink',spark:0});
  const n=3+((l-1)%8),oy=n===3?r*(0.18-((opt.fs||1)-1)*0.35):n===4?r*0.05:r*0.06,fs=opt.fs||1,s=r*0.18*fs,dx=r*0.3*fs;
  c.save();c.translate(0,oy);
  if(ex.blush){c.fillStyle='rgba(255,120,150,.45)';[-1,1].forEach(k=>{c.beginPath();c.ellipse(k*dx*1.55,s*1.3,s*0.75,s*0.42,0,0,7);c.fill();});}
  eye(c,-dx,-s*0.3,s,ex.e,ex.look,h);eye(c,dx,-s*0.3,s,ex.e2||ex.e,ex.look,h);
  if(ex.brow){c.strokeStyle=`hsl(${h} 70% 14%)`;c.lineWidth=s*0.4;c.lineCap='round';[-1,1].forEach(k=>{c.beginPath();c.moveTo(k*dx*1.55,-s*1.75);c.lineTo(k*dx*0.45,-s*1.35);c.stroke();});}
  const ink=`hsl(${h} 70% 14%)`,my=s*1.15;c.strokeStyle=ink;c.fillStyle=ink;c.lineWidth=s*0.32;c.lineCap='round';
  if(ex.m==='o'){c.beginPath();c.ellipse(0,my+s*0.1,s*0.28,s*0.36,0,0,7);c.fill();}
  else if(ex.m==='smile'){c.beginPath();c.arc(0,my-s*0.35,s*0.55,Math.PI*0.2,Math.PI*0.8);c.stroke();}
  else if(ex.m==='smirk'){c.beginPath();c.moveTo(-s*0.45,my);c.quadraticCurveTo(s*0.2,my+s*0.3,s*0.6,my-s*0.25);c.stroke();}
  else if(ex.m==='flat'){c.beginPath();c.moveTo(-s*0.4,my+s*0.05);c.lineTo(s*0.4,my-s*0.05);c.stroke();}
  else{c.beginPath();c.moveTo(-s*0.65,my-s*0.15);c.quadraticCurveTo(0,my+s*1.0,s*0.65,my-s*0.15);c.closePath();c.fill();c.fillStyle='#ff7a93';c.beginPath();c.ellipse(0,my+s*0.38,s*0.3,s*0.16,0,0,7);c.fill();}
  if(ex.spark){spark(c,dx*1.9,-s*1.8,s*1.1);}
  c.restore();
}
function drawGem(c,x,y,r,l,sx,sy,gold,t){
  const n=3+((l-1)%8),tier=Math.floor((l-1)/8),h=gold?44:hueOf(l);
  c.save();c.translate(x,y);
  c.fillStyle='rgba(6,3,22,.5)';c.beginPath();c.ellipse(0,r*0.95,r*0.78*sx,r*0.16,0,0,7);c.fill();
  c.scale(sx,sy);
  for(let k=0;k<tier;k++){c.beginPath();c.arc(0,0,r*1.12+k*5,0,7);c.lineWidth=3;c.strokeStyle=k%2?`hsla(${h},70%,80%,.75)`:'rgba(255,226,160,.85)';c.stroke();}
  gemBody(c,r,n,h,gold?95:80,gold?55:50,t,l);
  if(gold){c.globalCompositeOperation='lighter';c.fillStyle=`rgba(255,220,120,${0.25+0.2*Math.sin(t*5)})`;c.beginPath();c.arc(0,0,r*0.5,0,7);c.fill();c.globalCompositeOperation='source-over';}
  drawFace(c,r,l,h,{gold,t,seed:l+(x*7+y*13)%11});
  /* le chiffre devient une petite pastille : la forme et la couleur portent le niveau */
  const bx=r*0.62,by=r*0.72,br=Math.max(7,r*0.26);c.fillStyle=`hsl(${h} 70% 16%)`;c.beginPath();c.arc(bx,by,br,0,7);c.fill();c.lineWidth=Math.max(1.5,r*0.05);c.strokeStyle=`hsla(${h},90%,85%,.9)`;c.stroke();
  c.font=`${Math.round(br*(l>9?1.05:1.3))}px "Lilita One",system-ui,sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.fillText(l,bx,by+1);
  c.restore();
}
function drawSpecial(c,x,y,r,k,t,sc=1){
  c.save();c.translate(x,y);
  c.fillStyle='rgba(6,3,22,.5)';c.beginPath();c.ellipse(0,r*0.95,r*0.78,r*0.16,0,0,7);c.fill();
  c.scale(sc,sc);
  if(k==='lock'){
    const g=c.createLinearGradient(0,-r,0,r);g.addColorStop(0,'#9aa0d6');g.addColorStop(1,'#3b3e73');
    c.fillStyle=g;c.beginPath();c.roundRect(-r*.92,-r*.92,r*1.84,r*1.84,r*.3);c.fill();c.lineWidth=2;c.strokeStyle='#1c1d40';c.stroke();
    c.strokeStyle='rgba(255,255,255,.3)';c.lineWidth=1.2;c.beginPath();c.moveTo(-r*.9,-r*.15);c.lineTo(-r*.15,-r*.9);c.moveTo(r*.25,r*.9);c.lineTo(r*.9,r*.25);c.stroke();
    c.fillStyle='#1c1d40';c.beginPath();c.roundRect(-r*.34,-r*.02,r*.68,r*.5,r*.1);c.fill();
    c.strokeStyle='#1c1d40';c.lineWidth=r*.15;c.beginPath();c.arc(0,-r*.04,r*.22,Math.PI,0);c.stroke();
  }else if(k==='bomb'){
    const p=0.5+0.5*Math.sin(t*9);
    gemBody(c,r*0.92,8,350,30,22,t,5);
    c.globalCompositeOperation='lighter';const g=c.createRadialGradient(0,0,0,0,0,r*.7);g.addColorStop(0,`rgba(255,90,110,${0.5+0.4*p})`);g.addColorStop(1,'rgba(255,90,110,0)');c.fillStyle=g;c.beginPath();c.arc(0,0,r*.7,0,7);c.fill();c.globalCompositeOperation='source-over';
    spark(c,r*.1,-r*1.0,r*(0.28+0.12*p));
  }else if(k==='fog'){
    gemBody(c,r,6,240,10,34,t,2);
    c.font=`${Math.round(r*0.8)}px "Lilita One",system-ui`;c.textAlign='center';c.textBaseline='middle';c.lineWidth=4;c.strokeStyle='#1c1d40';c.strokeText('?',0,2);c.fillStyle='#e8e6ff';c.fillText('?',0,2);
  }else if(k==='joker'){
    c.save();c.rotate(Math.sin(t*1.6)*0.25);const out=vtx(r,3,0);
    SPEC.forEach((col,i)=>{const a=out[i%3],b=out[(i+1)%3];c.fillStyle=`rgb(${col})`;c.beginPath();c.moveTo(0,0);
      const f0=i<3?0:0.5,f1=i<3?0.5:1;c.lineTo(a[0]+(b[0]-a[0])*f0,a[1]+(b[1]-a[1])*f0);c.lineTo(a[0]+(b[0]-a[0])*f1,a[1]+(b[1]-a[1])*f1);c.closePath();c.fill();});
    poly(c,0,0,r,3,0);c.lineWidth=2.5;c.strokeStyle='#fff';c.stroke();c.restore();
    c.font=`${Math.round(r*0.5)}px "Lilita One",system-ui`;c.textAlign='center';c.textBaseline='middle';c.lineWidth=4;c.strokeStyle='#1c1d40';c.strokeText('≤'+jokerCap(),0,r*.2);c.fillStyle='#fff';c.fillText('≤'+jokerCap(),0,r*.2);
  }
  c.restore();
}
