/* Prisme Fusion : rendu 3D du plateau et de l'arène (v16).
   Affichage seulement : aucune règle ici, le moteur (v7_engine.js) et le serveur ne changent pas.
   v7_ui.js / parts/r_3d.js donnent l'état à chaque image ; ce module renvoie des positions à l'écran.
   Compilé en un seul bloc par build.sh → parts/gfx3d.min.js, que build7.py place dans la page. */
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const HUES=[196,262,328,18,46,148,178,228,292,352,84,166], hueOf=l=>HUES[(l-1)%HUES.length], tierOf=l=>Math.floor((l-1)/8);
/* un décor par monde : ciel (h), accent (a), ennemi (f) ; b = teinte du monde dans le jeu, l'écart sert aux mondes infinis */
const DECOR=[{b:188,h:222,a:190,f:345},{b:22,h:268,a:22,f:8},{b:255,h:248,a:275,f:282},{b:145,h:188,a:145,f:158},{b:310,h:212,a:322,f:300}];
/* décor de jour du premier monde : le même que dans la pub (ciel bleu, nuages, cristaux roses, pierre lilas). Toute couleur changée ici est à reporter dans la pub. */
const DAY={top:'#3fa9f5',mid:'#8fd6ff',low:'#ffe3c2',st:'#a98be8',st2:'#c9b2ff',acc:'#ffd86b',accE:'#ffb52e',cr:'#ff9fd0',crE:'#ff7dbb',fog:'#bfe6ff',rim:'#38fa89',bd:'#6f8bff',hs:'#ffffff',hg:'#c79bff'}, DAYTILE=[.16,.22,.72], NIGHTTILE=[.022,.034,.13];
/* nuages (x, y, z, taille) : sous l'horizon, car la caméra du jeu plonge vers le plateau et ne voit pas le haut du ciel */
const CLOUDS=[[-3.1,-5.6,-19,.8],[2.3,-5.2,-20,.75],[6.6,-5.4,-19,1],[-7.2,-5.3,-20,1],[-4.6,-7,3,.9],[4.9,-7.2,3.4,1]];
const DAYSTAND={k:.38,y:-.85,c:.5,cy:-2.9};
const MAXN=36, MAXSHARD=70;
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a), clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), lerp=(a,b,t)=>a+(b-a)*t;
const back=x=>1+2.70158*Math.pow(x-1,3)+1.70158*Math.pow(x-1,2);
const hsl=(h,s,l)=>new T.Color().setHSL((((h%360)+360)%360)/360,s/100,l/100);
const INKC=new T.Color('#120c33'), CREAM=new T.Color('#fff6e4');
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

export function create(canvas,{force=false,onLost,onSlow}={}){
  /* sans carte graphique (rendu logiciel) la 3D serait injouable : on refuse, le jeu garde alors son affichage 2D */
  const R=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',failIfMajorPerformanceCaveat:!force});
  {const gl=R.getContext(),x=gl.getExtension('WEBGL_debug_renderer_info'),name=x?String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)):'';if(!force&&/swiftshader|llvmpipe|software|basic render/i.test(name)){R.dispose();R.forceContextLoss();throw new Error('rendu logiciel');}}
  R.toneMapping=T.NeutralToneMapping;R.toneMappingExposure=1.1;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFShadowMap;
  let dead=false;const lost=e=>{e.preventDefault();dead=true;onLost&&onLost();};canvas.addEventListener('webglcontextlost',lost);
  const scene=new T.Scene();scene.fog=new T.Fog(0x2a1f73,26,60);
  const cam=new T.PerspectiveCamera(30,1,1,160);
  const v1=V(),v2=V(),v3=V(),q1=new T.Quaternion(),m1=new T.Matrix4(),o3=new T.Object3D(),c1=new T.Color(),Z0=V(0,0,1),Y0=V(0,1,0),ZERO=new T.Matrix4().makeScale(0,0,0);
  /* le plateau garde la même taille ; ce sont les cases qui rétrécissent (4×4, 5×5, 6×6) */
  const BZ=1.35, BX=5.2, BD=6, TILT=-.8;
  let N=4,CX=BX/4,RZ=BD/4,GS=.53,REST=.63;
  const cellPos=(i,o=V())=>o.set((i%N-(N-1)/2)*CX,0,(Math.floor(i/N)-(N-1)/2)*RZ+BZ);
  const FOEP=V(0,2.4,-4.6);let foeS=1;

  const sun=new T.DirectionalLight(0xfff0d8,2.6);sun.position.set(-5,11,6);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.radius=4;sun.shadow.bias=-.002;sun.shadow.normalBias=.03;
  Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-6,near:1,far:26});scene.add(sun);
  const hemi=new T.HemisphereLight(0x9fb0ff,0x3a1f78,1);scene.add(hemi);
  const rim=new T.PointLight(0xff66cc,60,16,2);rim.position.set(0,3,-7.5);scene.add(rim);
  /* éclairage de studio coloré, pour les reflets du verre */
  {const e=new T.Scene();e.background=hsl(245,50,17);const p=(c,i,x,y,z,w,h)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);e.add(m)};
   p('#ffffff',9,-5,7,5,4,3);p('#fff2dc',3,3,8,2,6,2);p('#ff6ac8',4,8,1,-2,2,7);p('#5fd0ff',4,-8,0,-1,2,7);p('#8a6bff',3,0,-6,4,8,2);p('#ffffff',2,1,2,9,1,5);
   const g=new T.PMREMGenerator(R);scene.environment=g.fromScene(e,.03).texture;scene.environmentIntensity=.75;g.dispose()}

  /* ---- textures peintes ---- */
  const tex=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t};
  const glowT=tex(128,128,(c,w)=>{const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,w,w)});
  const starT=tex(128,128,(c)=>{c.translate(64,64);const g=c.createRadialGradient(0,0,0,0,0,30);g.addColorStop(0,'#fff');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(-64,-64,128,128);c.fillStyle='#fff';for(let k=0;k<4;k++){c.rotate(Math.PI/2);c.beginPath();c.moveTo(-5,0);c.lineTo(0,-62);c.lineTo(5,0);c.fill()}});
  const ringT=tex(256,256,(c)=>{const g=c.createRadialGradient(128,128,80,128,128,127);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.75,'rgba(255,255,255,1)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,256,256)});

  /* ---- ciel ---- */
  const U={top:{value:hsl(240,60,14)},mid:{value:hsl(262,62,34)},low:{value:hsl(310,70,56)},t:{value:0},night:{value:1}};
  const sky=new T.Mesh(new T.SphereGeometry(90,32,20),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:U,
   vertexShader:'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec3 p;uniform vec3 top,mid,low;uniform float t,night;
   float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5);}
   void main(){vec3 d=normalize(p);float y=d.y+.42*(1.-night);vec3 c=mix(low,mid,smoothstep(-.85,-.5,y));c=mix(c,top,smoothstep(-.55,-.12,y));
   vec2 g=vec2(atan(d.x,-d.z)*26.,y*30.);vec2 i=floor(g),f=fract(g)-.5;float r=h(i);vec2 o=(vec2(h(i+7.),h(i+3.))-.5)*.6;float s=smoothstep(.09*r,.0,length(f-o))*step(.62,r);
   c+=night*s*(.55+.45*sin(t*2.+r*40.))*smoothstep(-.6,-.3,y);
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
   }`}));sky.renderOrder=-10;scene.add(sky);

  /* ---- géométrie utilitaire ---- */
  const paint=(g,col)=>{g=g.index?g.toNonIndexed():g;const n=g.attributes.position.count,a=new Float32Array(n*3),c=new T.Color(col);for(let i=0;i<n;i++){a[i*3]=c.r;a[i*3+1]=c.g;a[i*3+2]=c.b}g.setAttribute('color',new T.BufferAttribute(a,3));g.deleteAttribute('uv');return g};
  const put=(g,x=0,y=0,z=0,sx=1,sy=sx,sz=sx,rx=0,ry=0,rz=0)=>{o3.position.set(x,y,z);o3.scale.set(sx,sy,sz);o3.rotation.set(rx,ry,rz);o3.updateMatrix();return g.applyMatrix4(o3.matrix)};
  const polyPts=(n,r,off=0)=>Array.from({length:n},(_,k)=>{const a=Math.PI/2+off-k*2*Math.PI/n;return [Math.cos(a)*r,Math.sin(a)*r]});
  /* gemme taillée : table, couronne, ceinture, culasse. Teintes de facettes de la maquette (lumière en haut à gauche). */
  function cutGem(n,grow=1,depth=1,rot=0){
    const O=polyPts(n,grow,rot),I=polyPts(n,.56*grow,rot),B=polyPts(n,.5*grow,rot),zt=.4*depth,zg=.1*depth,P=[],K=[],E=[];
    const tri=(a,b,c,k)=>{P.push(...a,...b,...c);for(let i=0;i<3;i++)K.push(k,k,k)},at=(p,z)=>[p[0],p[1],z],quad=(a,b,c,d,k)=>{tri(a,b,c,k);tri(a,c,d,k)};
    for(let k=0;k<n;k++){const j=(k+1)%n,mid=Math.atan2(O[k][1]+O[j][1],O[k][0]+O[j][0]),sh=.5+.5*Math.cos(mid-2.35),f=.5+.75*sh;
      tri([0,0,zt],at(I[j],zt),at(I[k],zt),1.12);
      quad(at(I[k],zt),at(I[j],zt),at(O[j],zg),at(O[k],zg),f);
      quad(at(O[k],zg),at(O[j],zg),at(O[j],-zg),at(O[k],-zg),f*.7);
      quad(at(O[k],-zg),at(O[j],-zg),at(B[j],-zt),at(B[k],-zt),f*.6);
      tri([0,0,-zt],at(B[k],-zt),at(B[j],-zt),.6);
      E.push(...at(I[k],zt+.004),...at(I[j],zt+.004),...at(I[k],zt+.004),...at(O[k],zg+.004));}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(K,3));g.computeVertexNormals();
    const e=new T.BufferGeometry();e.setAttribute('position',new T.Float32BufferAttribute(E,3));return {g,e};
  }
  const memo=f=>{const m=new Map();return (...a)=>{const k=a.join();if(!m.has(k))m.set(k,f(...a));return m.get(k)}};
  const shapeOf=memo(n=>{const b=cutGem(n);return {...b,hull:cutGem(n,1.09,1.12).g}});

  /* ---- visages en relief ---- */
  const EXPR=[{e:'open',m:'o'},{e:'open',m:'smile'},{e:'happy',m:'open'},{e:'lid',m:'smirk'},{e:'open',m:'D'},{e:'open',m:'flat',brow:1},{e:'wink',m:'smile'},{e:'happy',m:'D',blush:1}];
  const JOY={e:'happy',m:'D',blush:1};
  const SPH=(a=14,b=9)=>new T.SphereGeometry(1,a,b), tube=(pts,r)=>new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>V(...p))),14,r,7);
  const faceOf=memo((key,h)=>{
    const ex=key==='joy'?JOY:EXPR[key],ink=hsl(h,70,11),s=.215,dx=.33,eyes=[],pup=[],mo=[];
    [-1,1].forEach(k=>{let e=ex.e;if(e==='wink')e=k<0?'shut':'open';const x=k*dx;
      if(e==='happy')eyes.push(paint(tube([[x-s*.8,-.04,.07],[x-s*.45,s*.52,.1],[x,s*.74,.11],[x+s*.45,s*.52,.1],[x+s*.8,-.04,.07]],s*.21),ink));
      else if(e==='shut')eyes.push(paint(tube([[x-s*.8,.05,.07],[x,-s*.32,.11],[x+s*.8,.05,.07]],s*.21),ink));
      else{const ry=e==='lid'?s*.98:s*1.14,rx=s*.92;
        eyes.push(paint(put(SPH(),x,0,-.02,rx,ry,.13),CREAM),paint(put(SPH(),x,0,-.045,rx*1.18,ry*1.15,.12),ink));
        if(e==='lid')eyes.push(paint(put(new T.SphereGeometry(1,20,8,0,Math.PI*2,0,Math.PI*.44),x,0,-.01,rx*1.1,ry*1.1,.165),hsl(h,75,40)));
        pup.push(paint(put(SPH(),x,0,.075,s*.56,s*.6,.055),ink),paint(put(SPH(),x-s*.2,s*.25,.122,s*.2,s*.2,.03),'#ffffff'));}
      if(ex.brow)eyes.push(paint(tube([[x+k*s*.95,s*1.75,.05],[x-k*s*.75,s*1.25,.1]],s*.21),ink));
      if(ex.blush)mo.push(paint(put(SPH(),k*dx*1.62,-s*1.25,-.02,s*.7,s*.4,.05),'#ff7fa6'));});
    const y=-s*1.55;
    if(ex.m==='o')mo.push(paint(put(SPH(),0,y,0,s*.33,s*.42,.05),ink));
    else if(ex.m==='smile')mo.push(paint(tube([[-s*.6,y+.05,.02],[0,y-.05,.04],[s*.6,y+.05,.02]],s*.16),ink));
    else if(ex.m==='smirk')mo.push(paint(tube([[-s*.5,y-.02,.02],[s*.15,y-.05,.04],[s*.7,y+.06,.02]],s*.16),ink));
    else if(ex.m==='flat')mo.push(paint(tube([[-s*.45,y-.01,.03],[s*.45,y+.01,.03]],s*.17),ink));
    else{const w=ex.m==='D'?s*.85:s*.62,sh=new T.Shape();sh.moveTo(-w,0);sh.quadraticCurveTo(0,.03,w,0);sh.bezierCurveTo(w*.75,-w*1.25,-w*.75,-w*1.25,-w,0);
      mo.push(paint(put(new T.ExtrudeGeometry(sh,{depth:.04,bevelEnabled:true,bevelSize:.018,bevelThickness:.015,bevelSegments:2,curveSegments:10}),0,y+.09,-.01),ink),paint(put(SPH(),0,y+.09-w*.66,.045,w*.42,w*.22,.022),'#ff7a93'));}
    return {eyes:mergeGeometries(eyes),pup:pup.length?mergeGeometries(pup):null,mouth:mergeGeometries(mo)};
  });
  const faceM=new T.MeshStandardMaterial({vertexColors:true,roughness:.22,metalness:0,envMapIntensity:.6});
  const edgeM=new T.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.42});
  const glass=(h,s=84,l=52,op=.8)=>({
    front:new T.MeshPhysicalMaterial({color:hsl(h,s,l),vertexColors:true,flatShading:true,roughness:.07,metalness:0,clearcoat:1,clearcoatRoughness:.04,iridescence:.55,iridescenceIOR:1.6,emissive:hsl(h,90,45),emissiveIntensity:.22,transparent:true,opacity:op}),
    back:new T.MeshStandardMaterial({color:hsl(h+14,90,62),vertexColors:true,flatShading:true,roughness:.3,emissive:hsl(h+14,95,50),emissiveIntensity:.5,side:T.BackSide})});
  const gemMat=memo(h=>({...glass(h),hull:new T.MeshBasicMaterial({color:hsl(h,72,15),side:T.BackSide})}));
  const badgeM=memo((l,h)=>new T.MeshBasicMaterial({transparent:true,toneMapped:false,depthWrite:false,map:tex(96,96,c=>{c.fillStyle=`hsl(${h} 70% 15%)`;c.beginPath();c.arc(48,48,42,0,7);c.fill();c.lineWidth=6;c.strokeStyle=`hsl(${h} 90% 84%)`;c.stroke();c.font=`${l>9?46:56}px "Lilita One",sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.fillText(l,48,51)})}));
  const badgeG=new T.PlaneGeometry(.52,.52), haloG=new T.TorusGeometry(1.2,.045,8,40), goldM=new T.MeshStandardMaterial({color:'#ffcf5e',metalness:.7,roughness:.22,emissive:'#a85c00',emissiveIntensity:.5});

  /* ---- île, plateau, gradins ---- */
  const stoneM=new T.MeshStandardMaterial({color:hsl(245,42,34),roughness:.75,flatShading:true}), stone2=new T.MeshStandardMaterial({color:hsl(250,45,45),roughness:.7,flatShading:true});
  const accM=new T.MeshStandardMaterial({color:hsl(190,90,60),emissive:hsl(190,95,55),emissiveIntensity:1.1,roughness:.4});
  const crysM=new T.MeshPhysicalMaterial({color:hsl(200,80,60),vertexColors:true,flatShading:true,roughness:.1,clearcoat:1,iridescence:.6,emissive:hsl(200,90,45),emissiveIntensity:.35});
  const add=(g,m,o={})=>{const x=new T.Mesh(g,m);x.castShadow=!!o.c;x.receiveShadow=o.r!==false;if(o.p)x.position.set(...o.p);(o.to||scene).add(x);return x};
  const world=new T.Group();scene.add(world);
  add(new T.CylinderGeometry(7.1,6.7,.6,40),stoneM,{p:[0,-.3,-.9],to:world});
  {const rk=new T.CylinderGeometry(6.6,1.2,6.5,18,5),p=rk.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i);if(y<3&&y>-3.2){const a=Math.atan2(p.getZ(i),p.getX(i)),k=1+.16*Math.sin(a*5+y*2)+.1*Math.sin(a*9);p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k)}}add(rk.toNonIndexed(),stoneM,{p:[0,-3.85,-.9],r:false,to:world}).geometry.computeVertexNormals()}
  for(const [r,w] of [[6.75,.07],[4.95,.045]]){const t=add(new T.TorusGeometry(r,w,6,72),accM,{p:[0,.02,-.9],to:world});t.rotation.x=Math.PI/2}
  /* plateau */
  const boardM=new T.MeshStandardMaterial({color:'#3a51ad',roughness:.45});
  add(new RoundedBoxGeometry(5.65,.5,6.4,4,.2),boardM,{p:[0,.05,BZ],c:1,to:world});
  const rimM=new T.MeshStandardMaterial({color:'#ffcf6e',roughness:.35,metalness:.25,emissive:'#ffb84d',emissiveIntensity:0});
  add(new RoundedBoxGeometry(5.85,.3,6.6,3,.15),rimM,{p:[0,-.02,BZ],to:world});
  const tiles=new T.InstancedMesh(new RoundedBoxGeometry(1.16,.16,1.35,3,.075),new T.MeshStandardMaterial({color:0xffffff,roughness:.5}),MAXN);tiles.receiveShadow=true;world.add(tiles);
  const tileS=Array.from({length:MAXN},()=>({y:0,v:0,g:0}));
  /* gradins + public */
  const stands=new T.Group();world.add(stands);
  const CROWD=[], SZ=1.5; // SZ : gradins avancés, pour que le public reste visible en portrait
  for(let k=0;k<3;k++){const r0=7.0+k*.95,a0=Math.PI*.93,sh=new T.Shape(),st=Math.PI/2-a0/2;sh.absarc(0,0,r0+.95,st,st+a0,false);sh.absarc(0,0,r0,st+a0,st,true);
    const g=new T.ExtrudeGeometry(sh,{depth:.55+k*.6,bevelEnabled:true,bevelSize:.05,bevelThickness:.05,bevelSegments:1,curveSegments:26});g.rotateX(-Math.PI/2);add(g,k%2?stoneM:stone2,{p:[0,-.1,SZ-.9],to:stands});
    const n=15+k*3;for(let i=0;i<n;i++){const a=st+a0*(i+.5+rnd(-.18,.18))/n;CROWD.push({x:Math.cos(a)*(r0+.5),y:.55+k*.6+.02,z:SZ-.9-Math.sin(a)*(r0+.5),a,ph:rnd(6.3),s:rnd(.32,.44),j:0,v:0})}}
  const crowdB=new T.InstancedMesh(put(new T.OctahedronGeometry(1,0),0,1,0,.9,1.05,.7),new T.MeshPhysicalMaterial({flatShading:true,roughness:.12,clearcoat:1,emissive:0x442266,emissiveIntensity:.4}),CROWD.length);
  {const e=[];for(const k of [-1,1])e.push(paint(put(SPH(8,6),k*.27,1.12,.5,.21,.26,.13),CREAM),paint(put(SPH(7,5),k*.27,1.12,.6,.11,.13,.07),INKC));var crowdE=new T.InstancedMesh(mergeGeometries(e),faceM,CROWD.length)}
  CROWD.forEach((c,i)=>crowdB.setColorAt(i,hsl(HUES[i%8],85,60)));crowdB.frustumCulled=crowdE.frustumCulled=false;world.add(crowdB,crowdE);
  /* cristaux géants */
  {const G=[];const spike=(x,y,z,h,r,tx,tz,k)=>{const a=paint(new T.CylinderGeometry(r,r*.8,h,6),new T.Color(k,k,k)),b=paint(new T.ConeGeometry(r,h*.38,6),new T.Color(k*1.2,k*1.2,k*1.2));a.translate(0,h/2,0);b.translate(0,h*1.19,0);const m=mergeGeometries([a,b]);G.push(put(m,x,y,z,1,1,1,tx,rnd(3),tz))};
   for(let i=0;i<13;i++){const a=.08+i*(Math.PI-.16)/12,r=11.2+(i%3)*.9,h=(1.2+1.6*Math.abs(Math.sin(i*2.4)))*(.55+1.9*Math.abs(Math.cos(a)))+.6;spike(Math.cos(a)*r,-.8,-.9-Math.sin(a)*r,h,.75,-.08,-Math.cos(a)*.22,.75+.25*(i%2));if(i%2)spike(Math.cos(a)*(r-.9)+.5,-.8,-.9-Math.sin(a)*(r-.9),h*.5,.42,0,-Math.cos(a)*.5,1)}
   var spikes=new T.Mesh(mergeGeometries(G),crysM);world.add(spikes)}
  /* îlots flottants */
  const islets=[[-9,3.5,-17,1.5],[10,6,-20,1.9],[-14,8.5,-26,2.2],[5,10,-30,1.6],[14,1,-13,1.1],[-12,-3,-7,1.2]].map(([x,y,z,s])=>{const g=new T.Group();const r=add(new T.ConeGeometry(1,1.6,7,1),stoneM,{to:g,r:false});r.rotation.x=Math.PI;r.position.y=-.8;add(new T.CylinderGeometry(1.02,1,.18,7),stone2,{to:g,r:false});
    for(const [a,b,h] of [[0,0,1.3],[.45,.2,.8],[-.4,.3,.65]]){const c=add(paint(new T.ConeGeometry(.22,h,5),'#ffffff'),crysM,{to:g,r:false,p:[a,.09+h/2,b]});c.rotation.z=-a*.5}
    g.position.set(x,y,z);g.scale.setScalar(s);g.userData={y,p:rnd(6)};scene.add(g);return g});
  /* nuages du décor de jour : un seul objet, caché la nuit */
  const cloudM=new T.MeshBasicMaterial({color:'#ffffff',fog:false,toneMapped:false,transparent:true,opacity:0}), clouds=(()=>{const G=[];
    for(const [x,y,z,k] of CLOUDS)for(const [a,b,r] of [[0,0,1.2],[1.3,-.2,.9],[-1.3,-.25,.85],[.6,.6,.9],[-.6,.45,.8],[2.1,-.45,.5],[-2,-.5,.5]])G.push(put(new T.SphereGeometry(r,16,10),x+a*k,y+b*k,z,k,k,k*.3));
    const m=new T.Mesh(mergeGeometries(G),cloudM);m.visible=false;scene.add(m);return m;})();
  const RAIN=['#ff5e7e','#ffb347','#ffe66d','#6cf0c2','#5ec8ff','#9d7bff'];

  /* ============ particules, éclats physiques ============ */
  const glows=[];for(let i=0;i<46;i++){const s=new T.Sprite(new T.SpriteMaterial({map:glowT,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false}));s.visible=false;scene.add(s);glows.push({s,t:1,d:1})}
  let gi=0;
  function glow(p,col,size,dur,map=glowT,grow=1){const g=glows[gi=(gi+1)%glows.length];Object.assign(g,{t:0,d:dur,size,grow});g.s.material.map=map;g.s.material.color.set(col);g.s.position.copy(p);g.s.visible=true;g.s.material.rotation=map===starT?rnd(.6):0;g.s.scale.setScalar(size);return g}
  const PN=260, bits=new T.InstancedMesh(new T.OctahedronGeometry(1,0),new T.MeshBasicMaterial({toneMapped:false}),PN);bits.frustumCulled=false;scene.add(bits);
  const B=Array.from({length:PN},()=>({t:1,d:1,p:V(),v:V(),s:0}));let bi=0;for(let i=0;i<PN;i++)bits.setColorAt(i,c1.set(0xffffff));
  function burst(p,col,n,sp,size=.07,up=1){for(let i=0;i<n;i++){const k=bi=(bi+1)%PN,b=B[k];b.t=0;b.d=rnd(.45,1);b.p.copy(p);b.v.set(rnd(-1,1),rnd(-.5,1)*up,rnd(-1,1)).normalize().multiplyScalar(sp*rnd(.4,1.1));b.v.y+=sp*.35*up;b.s=size*rnd(.6,1.4);bits.setColorAt(k,c1.set(Array.isArray(col)?col[i%col.length]:col))}bits.instanceColor.needsUpdate=true}

  /* ============ ennemis cyclopes ============ */
  function makeFoe(th,type,h){
    const g=new T.Group(),bd=new T.Group();g.add(bd);const mt=glass(h,86,54,1).front;mt.transparent=false;mt.side=T.FrontSide;const mt2=mt.clone();mt2.color=hsl(h+25,88,66);mt2.emissive=hsl(h+25,90,50);const ol=new T.MeshBasicMaterial({color:hsl(h,95,86),side:T.BackSide}),spin=[];
    const part=(geo,m,to=bd,o=1.09)=>{if(!geo.attributes.color)geo=paint(geo,'#ffffff');if(!geo.attributes.normal)geo.computeVertexNormals();const a=new T.Mesh(geo,m);a.castShadow=true;to.add(a);if(o){const b=new T.Mesh(geo,ol);b.scale.setScalar(o);a.add(b)}return a};
    let ez=.42,tent=[];
    if(th===0){const s=cutGem(3,1.25,1.3);part(s.g,mt);bd.children[0].position.y=-.12;const n=type==='boss'?5:3;for(let k=0;k<n;k++){const p=part(new T.TetrahedronGeometry(.26),mt2,g,1.2);spin.push({m:p,a:k*6.283/n,r:1.55,y:.25,s:.9})}ez=.5}
    else if(th===1){part(new T.IcosahedronGeometry(.8,0),mt);const g0=[];for(let k=0;k<12;k++){const a=k*Math.PI/6,c=paint(new T.ConeGeometry(.24,k%2?.62:.85,5),'#ffffff');c.translate(0,.95,0);c.rotateZ(a);g0.push(c)}const s=part(mergeGeometries(g0),mt2,bd,0);spin.push({m:s,roll:.5});ez=.68}
    else if(th===2){part(put(new T.SphereGeometry(1,9,7),0,0,0,1,.92,.95),mt);for(let k=0;k<6;k++){const seg=[];let par=bd;for(let j=0;j<4;j++){const c=part(put(new T.OctahedronGeometry(.2-.035*j,0),0,-.2,0,1,1.5,1),mt2,par,0);c.position.set(...(j?[0,-.36,0]:[(k-2.5)*.3,-.68,(k%2)*.3-.15]));par=c;seg.push(c)}tent.push(seg)}ez=.8}
    else if(th===3){const s=cutGem(6,1.05,1.5);part(s.g,mt);for(let k=0;k<8;k++){const p=part(new T.SphereGeometry(.13,8,6),mt2,g,1.25);spin.push({m:p,a:k*.785,r:1.5,y:.12,s:.7})}const t=part(new T.TorusGeometry(1.3,.06,6,6),mt2,bd,0);spin.push({m:t,roll:-.4});ez=.6}
    else{const s=cutGem(6,1.05,1.3);part(s.g,mt);for(const k of [1,-1]){const c=part(cutGem(3,1.35,.8,k>0?0:Math.PI).g,mt2,bd,1.06);c.position.z=-.25;spin.push({m:c,roll:.45*k})}ez=.52}
    if(type==='mini')for(const k of [-1,1]){const c=part(tube([[k*.5,.6,0],[k*1.05,.95,0],[k*.98,1.55,0]],.13),mt2,bd,0);const t=part(new T.ConeGeometry(.17,.45,6),mt2,bd,0);t.position.set(k*.93,1.7,0);t.rotation.z=k*.15}
    if(type==='boss'){const cr=new T.Group(),G=[paint(new T.CylinderGeometry(.62,.55,.26,10,1,true),'#ffffff')];for(let k=0;k<7;k++){const a=k*6.283/7,c=paint(new T.ConeGeometry(.15,.55,4),'#ffffff');c.translate(Math.cos(a)*.58,.36,Math.sin(a)*.58);G.push(c)}const gm=goldM.clone();gm.side=T.DoubleSide;const m=new T.Mesh(mergeGeometries(G),gm);m.castShadow=true;cr.add(m);for(let k=0;k<7;k++){const a=k*6.283/7,b=new T.Mesh(new T.SphereGeometry(.07,8,6),new T.MeshBasicMaterial({color:RAIN[k%6]}));b.position.set(Math.cos(a)*.58,.68,Math.sin(a)*.58);cr.add(b)}cr.position.set(0,th===0?1.1:.98,.05);cr.rotation.x=.22;bd.add(cr)}
    const eye=new T.Group();eye.position.set(0,th===0?-.05:.02,ez);bd.add(eye);
    const white=new T.Mesh(mergeGeometries([paint(put(SPH(),0,0,0,.42,.33,.2),CREAM),paint(put(SPH(),0,0,-.04,.5,.41,.19),hsl(h,70,14))]),faceM);
    const irisG=new T.Group(),ir=new T.Mesh(SPH(),new T.MeshStandardMaterial({color:hsl(h+180,80,50),roughness:.15}));ir.scale.set(.2,.2,.07);const pu=new T.Mesh(SPH(),new T.MeshBasicMaterial({color:'#0b0a26'}));pu.scale.set(.12,.13,.05);pu.position.z=.04;const gl=new T.Mesh(SPH(),new T.MeshBasicMaterial({color:'#fff'}));gl.scale.set(.05,.05,.02);gl.position.set(-.06,.07,.085);irisG.add(ir,pu,gl);irisG.position.z=.16;eye.add(white,irisG);
    const brow=new T.Mesh(paint(tube([[-.5,.62,.02],[0,.42,.12],[.5,.62,.02]],.07),hsl(h,70,12)),faceM);if(type!=='mob')eye.add(brow);eye.scale.setScalar(1.12);
      return {g,bd,eye,irisG,ir,mats:[mt,mt2],spin,tent}
  }

  /* socle de l'ennemi : il se place sous l'ennemi, là où l'écran le demande */
  const ped=new T.Group();world.add(ped);
  add(new T.CylinderGeometry(1.55,1.75,.3,8),stone2,{p:[0,.15,0],c:1,to:ped});{const t=add(new T.TorusGeometry(1.32,.05,6,8),accM,{p:[0,.31,0],to:ped});t.rotation.x=Math.PI/2;t.rotation.z=Math.PI/8;}

  const rings=Array.from({length:7},()=>{const m=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:ringT,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false}));m.visible=false;scene.add(m);return {m,t:1,d:.5,s:1};});let ri=0;
  function ring(p,c,s){const r=rings[ri=(ri+1)%7];r.t=0;r.s=s;r.m.position.copy(p);r.m.material.color.set(c);r.m.visible=true;}
  const wave=pow=>CROWD.forEach(c=>{if(Math.random()<pow)c.v=Math.max(c.v,rnd(1.6,3.4));});

  /* ---- éclats de verre : chute, rebonds sur le plateau et sur l'île, puis disparition ---- */
  const shards=new T.InstancedMesh(new T.TetrahedronGeometry(1,0).scale(1,1.25,.7),new T.MeshPhysicalMaterial({flatShading:true,roughness:.08,clearcoat:1,emissive:0xffffff,emissiveIntensity:.08}),MAXSHARD);shards.frustumCulled=false;shards.castShadow=true;scene.add(shards);
  const SH=Array.from({length:MAXSHARD},(_,i)=>{shards.setColorAt(i,c1.set(0xffffff));return {on:false,z:1,t:0,life:1,s:.2,p:V(),v:V(),ax:V(),w:0,q:new T.Quaternion()};});let si=0;
  function shatter(p,h,n,pow,coins=0,size=1){for(let i=0;i<n+coins;i++){si=(si+1)%MAXSHARD;const s=SH[si],coin=i>=n,a=rnd(6.28),r=rnd(.2,.7)*size;Object.assign(s,{on:true,t:0,s:coin?.13:rnd(.13,.28)*size,life:coin?rnd(.8,1.3):rnd(1.8,3.2),coin,w:rnd(6,14)});
    s.p.set(p.x+Math.cos(a)*r,p.y+rnd(-.4,.5)*size,p.z+Math.sin(a)*r);s.v.set(Math.cos(a)*pow*rnd(.4,1),rnd(1.5,6.5)*(.4+.6*size),Math.sin(a)*pow*rnd(.4,1)+pow*.45);s.ax.set(rnd(-1,1),rnd(-1,1),rnd(-1,1)).normalize();
    shards.setColorAt(si,coin?c1.set('#ffd257'):h==null?hsl(HUES[i%8],70,62):hsl(h+rnd(-14,14),h===240?14:85,rnd(48,72)));}shards.instanceColor.needsUpdate=true;}
  const floorAt=(x,z)=>Math.abs(x)<2.85&&Math.abs(z-BZ)<3.2?.36:Math.hypot(x,z+.9)<7?.05:-99;

  /* ---- gemmes et pièces spéciales ---- */
  const gemsG=new T.Group();scene.add(gemsG);
  const GOLD=44;
  const starG=(()=>{const sh=new T.Shape();for(let k=0;k<10;k++){const a=Math.PI/2+k*Math.PI/5,r=k%2?.115:.26;sh[k?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r);}sh.closePath();const g=[];for(const k of [-1,1])for(const [s,z,c] of [[1.25,0,hsl(GOLD,70,14)],[.95,.05,CREAM]])g.push(paint(put(new T.ExtrudeGeometry(sh,{depth:.05,bevelEnabled:false}),k*.33,0,z,s,s,1),c));return mergeGeometries(g);})();
  const auraM=new T.MeshBasicMaterial({color:'#d48cff',transparent:true,opacity:.7,toneMapped:false}), auraG=new T.TorusGeometry(1.3,.05,6,32);
  const decal=memo((k,cap)=>new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false,map:tex(128,128,c=>{c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
    if(k==='lock'){c.fillStyle='#1c1d40';c.beginPath();c.roundRect(34,60,60,44,9);c.fill();c.strokeStyle='#1c1d40';c.lineWidth=13;c.beginPath();c.arc(64,60,20,Math.PI,0);c.stroke();c.fillStyle='#9aa0d6';c.beginPath();c.arc(64,78,7,0,7);c.fill();c.fillRect(61,80,6,14);return;}
    const s=k==='fog'?'?':'≤'+cap;c.font=`${k==='fog'?92:s.length>3?44:54}px "Lilita One",sans-serif`;c.lineWidth=14;c.strokeStyle='#1c1d40';c.strokeText(s,64,66);c.fillStyle='#fff';c.fillText(s,64,66);})}));
  const decalG=new T.PlaneGeometry(1.25,1.25);
  const jokerG=(()=>{const s=shapeOf(3).g.clone(),p=s.attributes.position,a=s.attributes.color;for(let i=0;i<p.count;i+=3){const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,y=(p.getY(i)+p.getY(i+1)+p.getY(i+2))/3,k=Math.floor(((Math.atan2(y,x)/6.2832+1)%1)*6);c1.set(RAIN[k]);for(let j=0;j<3;j++)a.setXYZ(i+j,c1.r*1.1,c1.g*1.1,c1.b*1.1);}return s;})();
  const jokerM=new T.MeshPhysicalMaterial({color:0xffffff,vertexColors:true,flatShading:true,roughness:.1,clearcoat:1,emissive:0xffffff,emissiveIntensity:.12}), whiteM=new T.MeshBasicMaterial({color:'#fff',side:T.BackSide});
  const lockM=new T.MeshStandardMaterial({color:'#7d83c4',roughness:.6}), lockG=new RoundedBoxGeometry(1.7,1.7,.9,2,.2);
  const keyOf=C=>C.l?(C.fog?'f':C.k==='gold'?'g'+C.l:'l'+C.l):C.k==='joker'?'j'+st.jokerCap:C.k||'x';
  const parts3=(b,sh,front,hull,bk)=>{const n3=sh.n===3,o=[new T.Mesh(sh.hull,hull)];o[0].castShadow=true;if(bk){const x=new T.Mesh(sh.g,bk);x.userData.back=1;o.push(x);}const f=new T.Mesh(sh.g,front);f.renderOrder=2;o.push(f);const e=new T.LineSegments(sh.e,edgeM);e.renderOrder=3;e.userData.back=1;o.push(e);if(n3)o.forEach(x=>{x.scale.set(1.14,1.14,1);x.position.y=-.14;});b.add(...o);};
  function makeMesh(C){const g=new T.Group(),b=new T.Group();g.add(b);b.rotation.order='YXZ';const M={g,b,fk:0,h:0,eyes:null,pup:null,mouth:null,aura:null};
    const stick=(mt,y=0,s=1)=>{const d=new T.Mesh(decalG,mt);d.position.set(0,y,.46);d.scale.setScalar(s);d.renderOrder=5;b.add(d);};
    if(C.l&&!C.fog){const gold=C.k==='gold',n=3+(C.l-1)%8,h=M.h=gold?GOLD:hueOf(C.l),m=gemMat(h);parts3(b,{...shapeOf(n),n},m.front,m.hull,m.back);
      const f=new T.Group();f.position.set(0,n===3?-.2:.06,.41);if(n===3)f.scale.setScalar(.86);b.add(f);M.fk=gold?'joy':(C.l-1)%8;M.gold=gold;const fc=faceOf(M.fk,h);
      M.eyes=new T.Mesh(gold?starG:fc.eyes,faceM);M.pup=new T.Mesh(fc.pup||fc.mouth,faceM);M.mouth=new T.Mesh(fc.mouth,faceM);M.pup.visible=!!fc.pup;for(const x of [M.eyes,M.pup,M.mouth])x.renderOrder=4;f.add(M.eyes,M.pup,M.mouth);
      const bd=new T.Mesh(badgeG,badgeM(C.l,h));bd.position.set(.66,-.66,.5);bd.renderOrder=6;bd.scale.setScalar(N>4?1.2:1.05);b.add(bd);
      for(let k=0;k<Math.min(tierOf(C.l),3);k++){const t=new T.Mesh(haloG,goldM);t.scale.setScalar(1+k*.12);b.add(t);}
      M.aura=new T.Mesh(auraG,auraM);M.aura.visible=false;b.add(M.aura);}
    else if(C.l){const m=fogM;parts3(b,{...shapeOf(6),n:6},m.front,m.hull,m.back);M.h=240;stick(decal('fog',0));}
    else if(C.k==='joker'){parts3(b,{...shapeOf(3),g:jokerG,n:3},jokerM,whiteM);stick(decal('joker',st.jokerCap),-.12,.9);M.h=null;}
    else if(C.k==='lock'){const m=new T.Mesh(lockG,lockM);m.castShadow=true;b.add(m);stick(decal('lock',0),0,1.25);M.h=240;}
    else{const m=gemMat(350);parts3(b,{...shapeOf(8),n:8},m.front,m.hull,m.back);M.h=350;}
    if(q>1)lite(b,true);return M;}
  const fogM=(()=>{const m=glass(240,12,40,.92);m.front.emissiveIntensity=.05;m.back.emissiveIntensity=.1;m.front.iridescence=0;return {...m,hull:new T.MeshBasicMaterial({color:'#1c1d40',side:T.BackSide})};})();
  const lite=(b,on)=>b.traverse(x=>{if(x.userData.back)x.visible=!on;});
  function setFace(g,k){const M=g.m;if(!M.eyes||M.gold||M.fk===k)return;M.fk=k;const f=faceOf(k,M.h);M.eyes.geometry=f.eyes;M.mouth.geometry=f.mouth;M.pup.visible=!!f.pup;if(f.pup)M.pup.geometry=f.pup;}

  let st={cells:[],N:4,jokerCap:0}, vis=new Map(), slots=[], ghosts=[], merges=[], time=0, real=0;
  function visual(C,i,how){const m=makeMesh(C),p=cellPos(i);gemsG.add(m.g);const g={C,i,m,key:keyOf(C),p:V(p.x,how==='sky'?REST+rnd(2,2.6):REST,p.z),v:V(),sq:how==='pop'?-.7:0,sv:0,blink:rnd(1,4),joy:0,ph:rnd(6),rx:0,rz:0,spin:0,air:how==='sky',grow:how==='still'?1:.25};vis.set(C,g);return g;}
  function remesh(g){gemsG.remove(g.m.g);g.m=makeMesh(g.C);gemsG.add(g.m.g);g.key=keyOf(g.C);}
  /* rapproche l'état du moteur et les pièces affichées : une pièce qui bouge garde son visage, une fusion aspire ses deux gemmes */
  function sync(){
    if(st.N!==N)setN(st.N);
    const cells=st.cells,alive=new Set(cells),first=!slots.length,next=Array(cells.length).fill(null);
    for(let i=0;i<cells.length;i++){const C=cells[i];if(!C)continue;const key=keyOf(C);let g=vis.get(C);
      if(!g){const o=slots[i];
        if(o&&o.key===key&&!alive.has(o.C)&&!merges.some(m=>m.i===i)){vis.delete(o.C);o.C=C;vis.set(C,o);g=o;} // plateau rechargé depuis le serveur : même pièce, même place
        else g=visual(C,i,first?'still':merges.some(m=>m.i===i)?'pop':C.k==='lock'?'pop':'sky');}
      else if(g.key!==key){remesh(g);g.sq=.4;}
      g.i=i;next[i]=g;}
    for(const [C,g] of vis)if(!alive.has(C)){vis.delete(C);
      const m=C.k!=='lock'&&merges.find(m=>m.i===g.i||(C.l===m.l-1||C.k==='joker')&&(m.n=(m.n||0)+1)<2);
      if(m){const c=cellPos(m.i);c.y=REST+.2;if(m.i===g.i)gemsG.remove(g.m.g);else ghosts.push({g,c,a:g.p.clone(),t:0});}
      else{gemsG.remove(g.m.g);if(!first&&ghosts.length<8)shatter(g.p,C.k==='lock'?240:g.m.h,5,2.2,0,.8);}}
    for(const m of merges)mergeFx(m,next[m.i]);
    merges.length=0;slots=next;
  }
  function mergeFx(m,g){if(!g)return;const h=g.m.h==null?300:g.m.h,col=hsl(h,95,66),k=m.manual?1:.55;g.sq=.5*k;g.sv=0;g.v.y=m.manual?2.6:1.2;g.spin=m.manual?Math.PI*2:0;g.joy=m.manual?1.1:.5;g.air=false;
    v3.copy(cellPos(g.i));v3.y=REST+.2;glow(v3,'#ffffff',2.4*k*CX/1.3,.2);glow(v3,col,3.2*k*CX/1.3,.4);burst(v3,[col,CREAM,...RAIN],Math.round((12+Math.min(m.l*2,14))*k),5.5*k+1,.06);
    if(m.manual){glow(v3,'#ffffff',3,.4,starT);ring(v3,col,3.8);wave(.25+Math.min(m.combo||0,8)*.08);}
    const x=g.i%N,y=Math.floor(g.i/N);for(let j=0;j<N*N;j++){const d=Math.hypot(j%N-x,Math.floor(j/N)-y);tileS[j].v-=1.8*k/(1+d);tileS[j].g=Math.max(tileS[j].g,k/(1+d));}}
  function setN(n){N=n;CX=BX/N;RZ=BD/N;GS=.53*4/N*(N>4?1.04:1);REST=.36+.27*4/N;tiles.count=N*N;slots.forEach(g=>g&&gemsG.remove(g.m.g));vis.forEach(g=>gemsG.remove(g.m.g));vis.clear();slots=[];tileS.forEach(t=>{t.y=.1;t.v=0;t.g=1;});}

  /* ---- monde : le ciel, la pierre et les cristaux glissent d'une palette à l'autre ---- */
  let wkey='',wcur=null,wfrom=null,wt=1;
  const decorOf=(k,h)=>{const d=DECOR[k],s=h-d.b;return {h:d.h+s,a:d.a+s,f:d.f+s,k};};
  const nightPal=d=>{const acc=hsl(d.a,95,60),cr=hsl(d.a,82,60);return {top:hsl(d.h+14,66,9),mid:hsl(d.h+24,66,25),low:hsl(d.a+(d.k===1?0:20),62,27),st:hsl(d.h+18,52,19),st2:hsl(d.h+24,55,27),acc,accE:acc,cr,crE:cr,fog:hsl(d.h+24,62,22),rim:acc,bd:new T.Color('#3a51ad'),hs:new T.Color(0x9fb0ff),hg:new T.Color(0x3a1f78),tile:new T.Color().setRGB(...NIGHTTILE),hemi:1,glow:1.1,day:0};};
  const dayPal=()=>{const o={tile:new T.Color().setRGB(...DAYTILE),hemi:1.7,glow:.5,day:1};for(const k in DAY)o[k]=new T.Color(DAY[k]);return o;};
  const tileC=new T.Color();let day=0;
  function applyPal(p){U.top.value.copy(p.top);U.mid.value.copy(p.mid);U.low.value.copy(p.low);U.night.value=1-p.day;stoneM.color.copy(p.st);stone2.color.copy(p.st2);accM.color.copy(p.acc);accM.emissive.copy(p.accE);accM.emissiveIntensity=p.glow;crysM.color.copy(p.cr);crysM.emissive.copy(p.crE);scene.fog.color.copy(p.fog);rim.color.copy(p.rim);
    boardM.color.copy(p.bd);tileC.copy(p.tile);hemi.color.copy(p.hs);hemi.groundColor.copy(p.hg);hemi.intensity=p.hemi;day=p.day;clouds.visible=day>.01;islets.forEach(g=>{g.visible=day<.5;});cloudM.opacity=day*.95;
    /* de jour, les gradins s'abaissent et les cristaux raccourcissent : le ciel et les nuages entrent dans le cadre du jeu */
    stands.scale.y=lerp(1,DAYSTAND.k,day);stands.position.y=DAYSTAND.y*day;spikes.scale.y=lerp(1,DAYSTAND.c,day);spikes.position.y=DAYSTAND.cy*day;}
  function setWorld(k,h,d){const key=(d?'jour':k)+'|'+h;if(key===wkey)return;const first=!wkey;wkey=key;const p=d?dayPal():nightPal(decorOf(k,h));if(first){wcur=p;applyPal(p);return;}wfrom=wcur;if(wt<1)wfrom=lerpPal(wfrom,wcur,wt);wcur=p;wt=0;}
  const lerpPal=(a,b,t)=>{const o={};for(const k in b)o[k]=b[k].isColor?a[k].clone().lerp(b[k],t):lerp(a[k],b[k],t);return o;};

  /* ---- ennemi ---- */
  let foe=null;
  function setFoe(E,h){const d=decorOf(E.th,h),key=E.th+E.type+Math.round(h);if(foe&&foe.key===key)return;if(foe)dropFoe();const m=makeFoe(E.th,E.type==='titan'?'boss':E.type,d.f);scene.add(m.g);foe={key,m,h:d.f,type:E.type,kx:V(),kv:V(),sq:0,t:rnd(9),blink:2,shot:0};}
  function dropFoe(){const m=foe.m;scene.remove(m.g);m.g.traverse(x=>{if(x.isMesh){x.geometry.dispose();if(x.material!==faceM&&x.material!==goldM)x.material.dispose();}});foe=null;}
  const foePos=o=>foe?o.copy(foe.m.g.position):o.copy(FOEP);
  function stepFoe(dt){
    setFoe(st.E,st.foeHue);const f=foe,m=f.m,S0=foeS*({mob:.92,mini:.9,boss:1.02,titan:1.08}[f.type]||1);f.t+=dt;
    const pop=Math.max(.01,back(clamp(st.popT,0,1)));f.kv.addScaledVector(f.kx,-95*dt);f.kv.multiplyScalar(Math.exp(-9*dt));f.kv.clampLength(0,5);f.kx.addScaledVector(f.kv,dt);f.kx.clampLength(0,.4);
    const w=st.windup,frozen=st.frost?.15:1,tt=f.t*frozen;
    m.g.position.set(FOEP.x+(Math.sin(f.t*.9)*.16*frozen+f.kx.x)*foeS+(w?rnd(-1,1)*w*.05:0),FOEP.y+Math.sin(f.t*1.9)*.1*foeS*frozen+(1-Math.min(1,st.popT))*2,FOEP.z+f.kx.z*foeS+w*.35);
    f.sq=lerp(f.sq,0,1-Math.exp(-9*dt));const s=S0*pop*(1+w*.1);m.g.scale.set(s*(1+f.sq*.5),s*(1-f.sq*.6),s*(1+f.sq*.5));
    m.bd.rotation.set(-.42+f.kx.z*.5,Math.sin(f.t*.8)*.16*frozen,f.kx.x*.4+Math.sin(f.t*1.3)*.05);
    const rage=Math.max(w,st.phase);m.mats.forEach((x,i)=>{x.emissiveIntensity=.22+st.hit*.6+rage*(.35+.25*Math.sin(f.t*14));if(st.frost!==f.fz){(x.userData.c||(x.userData.c=x.color.clone()));x.color.copy(x.userData.c);if(st.frost)x.color.lerp(c1.set('#bfeaff'),.65);}});f.fz=st.frost;
    for(const p of m.spin)if(p.roll)p.m.rotation.z+=p.roll*dt*frozen;else{const a=p.a+tt*p.s;p.m.position.set(Math.cos(a)*p.r,p.y+Math.sin(a*2)*.25,Math.sin(a)*p.r*.7);p.m.rotation.set(tt*2+p.a,tt*1.5,0);}
    m.tent.forEach((sg,k)=>sg.forEach((c,j)=>{c.rotation.z=Math.sin(tt*3+k*1.1-j*.8)*.28;}));
    if((f.blink-=dt)<-.13)f.blink=rnd(1.8,4.5);m.eye.scale.y=1.12*(f.blink<0?.12:st.hit>.6?.75:1);
    const dg=st.drag&&slots[st.drag.from],lx=dg?clamp(dg.p.x*.35,-1,1):Math.sin(f.t*1.1)*.6,ly=dg?-.8:-.35;m.irisG.position.x=lerp(m.irisG.position.x,lx*.14,.12);m.irisG.position.y=lerp(m.irisG.position.y,ly*.09,.12);m.ir.material.color.lerp(rage>.1?c1.set('#ff2f4e'):hsl(f.h+180,80,50),.2);
    shieldM.visible=st.shield>0;if(shieldM.visible){shieldM.position.copy(m.g.position);shieldM.scale.setScalar(S0*pop);shieldM.rotation.y+=dt*.6;shieldM.material.opacity=.18+st.hit*.25;}
    if(st.burn&&Math.random()<dt*18){v3.copy(m.g.position);v3.x+=rnd(-.7,.7)*foeS;v3.y+=rnd(-.3,.6)*foeS;v3.z+=.6;burst(v3,'#ff9a3d',1,1.6,.07);}
    if(st.frost&&Math.random()<dt*10){v3.copy(m.g.position);v3.x+=rnd(-.9,.9)*foeS;v3.z+=.5;burst(v3,'#d6f3ff',1,1,.05);}
    ped.position.set(FOEP.x,0,FOEP.z);ped.scale.setScalar(clamp(foeS*1.05,.5,1.25));
  }
  const shieldM=new T.Mesh(new T.IcosahedronGeometry(1.75,1),new T.MeshPhysicalMaterial({color:'#8fe6ff',transparent:true,opacity:.2,roughness:0,flatShading:true,emissive:'#4ac8ff',emissiveIntensity:.5,depthWrite:false}));shieldM.visible=false;scene.add(shieldM);

  /* ---- tirs et rayons du boss ---- */
  const PS=90, shotI=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial({toneMapped:false}),PS), shotH=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial({transparent:true,opacity:.22,blending:T.AdditiveBlending,depthWrite:false}),PS);
  for(const s of [shotI,shotH]){s.frustumCulled=false;s.count=0;for(let i=0;i<PS;i++)s.setColorAt(i,c1.set(0xffffff));scene.add(s);}
  const colOf=memo(c=>{const [r,g,b]=c.split(',').map(x=>x/255);return new T.Color().setRGB(r,g,b,T.SRGBColorSpace);});
  const shotCol=s=>s.col?colOf(s.col):c1.set(RAIN[Math.floor(s.t*60)%6]);
  function stepShots(){let n=0;for(const s of st.shots){if(n>=PS)break;
      if(!s.a3){const g=slots[s.i];s.a3=g?g.p.clone():cellPos(0).set(0,REST,BZ);s.a3.y+=.3;s.c3=V(rnd(-.45,.45)*foeS,rnd(-.35,.4)*foeS,.5*foeS);s.b3=s.a3.clone().add(FOEP).multiplyScalar(.5);s.b3.x+=rnd(-1.3,1.3);s.b3.y+=rnd(.6,1.5);if(g){g.sv-=1.3;}}
      const u=clamp(s.t/.22,0,1),w=1-u,e=foePos(v3).add(s.c3);v1.set(0,0,0).addScaledVector(s.a3,w*w).addScaledVector(s.b3,2*w*u).addScaledVector(e,u*u);v2.copy(s.b3).sub(s.a3).multiplyScalar(w).addScaledVector(e.sub(s.b3),u).normalize();q1.setFromUnitVectors(Z0,v2);
      const r=(s.crit?.11:.065)*(s.blocked?.8:1);m1.compose(v1,q1,v2.set(r,r,r*3.6));shotI.setMatrixAt(n,m1);m1.scale(v2.set(2.1,2.1,1.35));shotH.setMatrixAt(n,m1);const c=shotCol(s);shotH.setColorAt(n,c);c1.copy(c).lerp(CREAM,.25);shotI.setColorAt(n,c1);n++;}
    shotI.count=shotH.count=n;if(n)for(const s of [shotI,shotH])s.instanceMatrix.needsUpdate=s.instanceColor.needsUpdate=true;}
  const beamG=new T.CylinderGeometry(1,1,1,8,1,true).translate(0,.5,0).rotateX(Math.PI/2);
  const beams=Array.from({length:8},()=>{const m=new T.Mesh(beamG,new T.MeshBasicMaterial({color:'#ff4d68',transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,fog:false,toneMapped:false}));m.visible=false;m.frustumCulled=false;scene.add(m);return m;});
  function stepBeams(){beams.forEach((m,k)=>{const b=st.beams[k];m.visible=!!b;if(!b)return;const a=1-b.t/.5;foePos(m.position);cellPos(b.i,v2);v2.y=REST;if(!b.hit3){b.hit3=1;burst(v2,'#ff5a6e',8,4,.06);glow(v2,'#ff5a6e',2.6,.4);}v2.sub(m.position);const r=.02+.06*a;m.scale.set(r,r,v2.length());m.quaternion.setFromUnitVectors(Z0,v2.normalize());m.material.opacity=a;});}

  /* ---- cadrage : le plateau remplit sa zone, l'ennemi se place au centre de l'arène ---- */
  const basePos=V(),baseQ=new T.Quaternion();let W=0,H=0,q=0,bd=null,lay=null,scaleDpr=1;
  const scr=(p,o={})=>{v1.copy(p).project(cam);o.x=(v1.x*.5+.5)*W;o.y=(-v1.y*.5+.5)*H;return o;};
  const rayC=new T.Raycaster(),plane=new T.Plane(Y0.clone(),0),ndc=new T.Vector2();
  const hitPlane=(x,y,h,o)=>{ndc.set(x/W*2-1,-(y/H*2-1));rayC.setFromCamera(ndc,cam);plane.constant=-h;return rayC.ray.intersectPlane(plane,o);};
  const atRest=f=>{const p=cam.position.clone(),r=cam.quaternion.clone();cam.position.copy(basePos);cam.quaternion.copy(baseQ);cam.updateMatrixWorld();const o=f();cam.position.copy(p);cam.quaternion.copy(r);cam.updateMatrixWorld();return o;};
  function layout(l){lay=l;W=l.w;H=l.h;if(!W||!H)return;const pr=Math.min(l.dpr||1,[2,1.4,1][q]);if(R.getPixelRatio()!==pr)R.setPixelRatio(pr);R.setSize(W,H,false);
    cam.aspect=W/H;cam.clearViewOffset();cam.updateProjectionMatrix();
    const b=l.board,bw=b.r-b.l,bh=b.b-b.t,el=clamp(.7+(bh/bw-.78)*.6,.7,.9),dir=V(0,Math.sin(el),Math.cos(el)),tgt=V(0,.3,BZ),pts=[];for(const x of [-2.93,2.93])for(const z of [BZ-3.3,BZ+3.3])pts.push(V(x,.1,z));pts.push(V(0,1.1*GS*2,BZ-2.3));
    const meas=d=>{cam.position.copy(tgt).addScaledVector(dir,d);cam.lookAt(tgt);cam.updateMatrixWorld();let a=9,c=-9,e=9,f=-9;for(const p of pts){v1.copy(p).project(cam);a=Math.min(a,v1.x);c=Math.max(c,v1.x);e=Math.min(e,v1.y);f=Math.max(f,v1.y);}return {x0:(a*.5+.5)*W,x1:(c*.5+.5)*W,y0:(-f*.5+.5)*H,y1:(-e*.5+.5)*H};};
    let lo=4,hi=120,m;for(let i=0;i<26;i++){const d=(lo+hi)/2;m=meas(d);if(m.x1-m.x0<=bw&&m.y1-m.y0<=bh)hi=d;else lo=d;}m=meas(hi);
    cam.setViewOffset(W,H,(m.x0+m.x1)/2-(b.l+b.r)/2,(m.y0+m.y1)/2-(b.t+b.b)/2-Math.min(26,(bh-(m.y1-m.y0))*.3),W,H);cam.updateMatrixWorld();basePos.copy(cam.position);baseQ.copy(cam.quaternion);scene.fog.near=hi+7;scene.fog.far=hi+48;bd=hi;
    /* ennemi : rayon voulu en pixels, puis point du socle sur la même ligne de visée */
    const f=l.foe;foeS=1;for(let i=0;i<4;i++){hitPlane(f.x,f.y,.3+1.45*foeS,FOEP);FOEP.z=clamp(FOEP.z,-8,-3.4);ndc.set(f.x/W*2-1,-(f.y/H*2-1));rayC.setFromCamera(ndc,cam);rayC.ray.at((FOEP.z-rayC.ray.origin.z)/rayC.ray.direction.z,FOEP);const a=scr(FOEP).x,c=scr(v2.copy(FOEP).setX(FOEP.x+1)).x;foeS=clamp(f.r/Math.max(1,c-a),.25,2.2);}
    rim.position.set(FOEP.x,3,FOEP.z-2.5);}

  function quality(n){q=n;const sh=q<2;if(sun.castShadow!==sh)sun.castShadow=sh;for(const m of glassy()){m.iridescence=q?0:.55;m.clearcoat=q>1?0:1;m.needsUpdate=true;}vis.forEach(g=>lite(g.m.b,q>1));if(lay)layout(lay);}
  const glassy=()=>{const s=new Set();scene.traverse(x=>{if(x.material&&x.material.isMeshPhysicalMaterial)s.add(x.material);});return s;};
  /* la qualité baisse toute seule si l'appareil peine ; si même le réglage léger ne suffit pas, le jeu repasse en 2D */
  let ft=0,fn=0,bad=0;
  function watch(raw){if(force||raw>.5)return;ft+=raw;if(++fn>=90||ft>2.5){const a=ft/fn;ft=fn=0;if(a>.026&&q<2)quality(q+1);else if(a>.062&&q===2){if(++bad>=3&&onSlow)onSlow();}else bad=0;}}

  function stepGems(dt){
    const dg=st.drag,dc=dg&&slots[dg.from],dl=dc&&dc.C.l&&!dc.C.fog?dc.C.l:0;
    for(const g of slots){if(!g)continue;const M=g.m,dr=dc===g,t=cellPos(g.i,v2);let ty=REST;
      if(dr){if(hitPlane(dg.x,dg.y-10,1.25,v3)){t.copy(v3);t.x=clamp(t.x,-3.6,3.6);t.z=clamp(t.z,BZ-4,BZ+4);}if(dg.snap!=null)t.lerp(cellPos(dg.snap,v3),.45);ty=1.25;}
      const k=dr?700:170,c=dr?46:22;g.v.x+=((t.x-g.p.x)*k-g.v.x*c)*dt;g.v.z+=((t.z-g.p.z)*k-g.v.z*c)*dt;
      if(dr)g.v.y+=((ty-g.p.y)*200-g.v.y*24)*dt;else g.v.y-=30*dt;g.p.addScaledVector(g.v,dt);
      if(!dr&&g.p.y<REST){g.p.y=REST;if(g.v.y<-1.6){const imp=-g.v.y;g.sq=clamp(imp*.045,0,.4);g.v.y=imp>3?imp*.28:0;tileS[g.i].v-=imp*.24;if(g.air&&imp>3)burst(v3.set(g.p.x,.45,g.p.z),M.h==null?'#ffffff':hsl(M.h,80,75),5,2.2,.045);g.air=false;}else g.v.y=0;}
      g.sv+=(-g.sq*320-g.sv*17)*dt;g.sq=clamp(g.sq+g.sv*dt,-.9,.6);g.grow=Math.min(1,g.grow+dt*6);g.joy=Math.max(0,g.joy-dt);
      const twin=!!dl&&g.C.l===dl&&!g.C.fog&&!dr,idle=Math.sin(time*2.2+g.ph);let lx=0,ly=.6;
      if(M.eyes){setFace(g,g.joy>0||dg&&dg.snap===g.i||dr&&dg.snap!=null?'joy':(g.C.l-1)%8);if((g.blink-=dt)<-.12)g.blink=rnd(1.6,5);const bl=g.blink<0;M.eyes.scale.y=bl&&M.pup.visible?.12:1;M.pup.scale.y=bl?.12:1;
        if(dc&&!dr){lx=clamp((dc.p.x-g.p.x)*.5,-1,1);ly=clamp((g.p.z-dc.p.z)*.5,-1,1);}else lx=clamp((FOEP.x-g.p.x)*.22,-.6,.6);
        M.pup.position.x=lerp(M.pup.position.x,lx*.075,.18);M.pup.position.y=lerp(M.pup.position.y,ly*.085,.18);M.aura.visible=st.aura.has(g.i);}
      M.g.position.set(g.p.x,g.p.y+idle*.018+(twin?Math.abs(Math.sin(time*9+g.ph))*.16:0),g.p.z);
      g.spin*=Math.exp(-7*dt);g.rz=lerp(g.rz,clamp(-g.v.x*.045,-.5,.5),.25);g.rx=lerp(g.rx,clamp(g.v.z*.04,-.4,.4),.25);
      M.b.rotation.set(TILT+g.rx,g.spin+lx*.12+idle*.03,g.rz+(twin?Math.sin(time*18+g.ph)*.06:g.C.k==='joker'?Math.sin(time*1.6)*.2:g.C.k==='lock'?0:idle*.02));
      const e=GS*(dr?1.15:1)*back(g.grow)*(g.C.k==='lock'?.95:1);M.g.scale.setScalar(Math.max(.01,e));M.b.scale.set(1+g.sq*.7,1-g.sq,1+g.sq*.4);}
    for(let i=ghosts.length-1;i>=0;i--){const h=ghosts[i];h.t+=dt;const u=Math.min(h.t/.16,1),e=u*u;h.g.m.g.position.lerpVectors(h.a,h.c,e);h.g.m.g.position.y+=Math.sin(u*Math.PI)*.5;h.g.m.g.scale.setScalar(GS*(1-.5*e));if(u>=1){gemsG.remove(h.g.m.g);ghosts.splice(i,1);}}
    const acc=accM.color;
    for(let i=0;i<N*N;i++){const t=tileS[i],g=slots[i];t.v+=(-t.y*260-t.v*15)*dt;t.y=clamp(t.y+t.v*dt,-.12,.1);t.g=Math.max(0,t.g-dt*2.2);cellPos(i,v2);o3.position.set(v2.x,.3+t.y,v2.z);o3.rotation.set(0,0,0);o3.scale.set(CX/1.3,1,RZ/1.5);o3.updateMatrix();tiles.setMatrixAt(i,o3.matrix);
      c1.copy(tileC);if(dl&&g&&g!==dc&&g.C.l===dl&&!g.C.fog)c1.lerp(hsl(g.m.h,90,55),.55+.2*Math.sin(time*8));if(dg&&(dg.snap===i||dg.snap==null&&dg.over===i&&dg.from!==i&&!g))c1.lerp(CREAM,.4);if(t.g>0)c1.lerp(acc,t.g*.8);tiles.setColorAt(i,c1);}
    tiles.instanceMatrix.needsUpdate=true;tiles.instanceColor.needsUpdate=true;
  }
  function stepFx(dt,rdt){
    let any=false;for(let i=0;i<MAXSHARD;i++){const s=SH[i];if(s.on){any=true;s.t+=dt;s.v.y-=15*dt;s.p.addScaledVector(s.v,dt);const fl=floorAt(s.p.x,s.p.z)+s.s*.7;if(s.p.y<fl&&s.v.y<0&&s.p.y>fl-.6){s.p.y=fl;s.v.y*=-.45;if(s.v.y<.5)s.v.y=0;s.v.x*=.7;s.v.z*=.7;s.w*=.55;}
        if(s.t>s.life||s.p.y<-7){s.on=false;if(s.coin&&s.p.y>-7)glow(s.p,'#ffd257',1.5,.3,starT);shards.setMatrixAt(i,ZERO);s.z=0;continue;}
        s.q.premultiply(q1.setFromAxisAngle(s.ax,s.w*dt));m1.compose(s.p,s.q,v2.setScalar(s.s*clamp((s.life-s.t)/.4,0,1)));shards.setMatrixAt(i,m1);}
      else if(s.z){shards.setMatrixAt(i,ZERO);s.z=0;any=true;}}if(any)shards.instanceMatrix.needsUpdate=true;
    for(let i=0;i<PN;i++){const b=B[i];if(b.t<b.d){b.t+=dt;b.v.y-=9*dt;b.p.addScaledVector(b.v,dt);const fl=floorAt(b.p.x,b.p.z);if(b.p.y<fl&&b.v.y<0&&b.p.y>fl-.6){b.p.y=fl;b.v.y*=-.45;b.v.x*=.7;b.v.z*=.7;}o3.position.copy(b.p);o3.rotation.set(b.t*7+i,b.t*5,0);o3.scale.setScalar(Math.max(0,b.s*(1-b.t/b.d)));o3.updateMatrix();bits.setMatrixAt(i,o3.matrix);b.z=1;}else if(b.z!==0){bits.setMatrixAt(i,ZERO);b.z=0;}}bits.instanceMatrix.needsUpdate=true;
    const fl=(st.motion?1:.35)*lerp(1,.45,day); // de jour, les halos additifs brûleraient l'image
    for(const g of glows)if(g.t<g.d){g.t+=rdt;const u=g.t/g.d;if(u>=1){g.s.visible=false;continue;}g.s.material.opacity=(1-u)*(1-u)*fl;g.s.scale.setScalar(g.size*(1+u*.5*g.grow));}
    for(const r of rings)if(r.m.visible){r.t+=rdt;const u=r.t/r.d;if(u>=1){r.m.visible=false;continue;}r.m.quaternion.copy(baseQ);r.m.scale.setScalar(r.s*(1-(1-u)**3)+.2);r.m.material.opacity=(1-u)*.8*fl;}
    CROWD.forEach((c,i)=>{c.v-=11*dt;c.j+=c.v*dt;if(c.j<0){c.j=0;c.v=st.motion&&Math.random()<dt*.35?rnd(.8,1.6):0;}const sq=1+Math.sin(time*3+c.ph)*.04;o3.position.set(c.x,c.y*stands.scale.y+stands.position.y+c.j,c.z);o3.rotation.set(0,Math.atan2(-c.x,-c.z+1),Math.sin(time*1.6+c.ph)*.09);o3.scale.set(c.s*(2-sq),c.s*sq,c.s);o3.updateMatrix();crowdB.setMatrixAt(i,o3.matrix);crowdE.setMatrixAt(i,o3.matrix);});crowdB.instanceMatrix.needsUpdate=crowdE.instanceMatrix.needsUpdate=true;
    islets.forEach(g=>{g.position.y=g.userData.y+Math.sin(time*.6+g.userData.p)*.35;g.rotation.y=time*.07+g.userData.p;});U.t.value=time;
    /* liseré du plateau : s'allume avec les fusions en chaîne */
    rimM.emissiveIntensity=lerp(rimM.emissiveIntensity,st.glow*1.4,.2);
  }
  function camera(rdt){real+=rdt;const s=st.trauma*st.trauma,t=real*30,m=st.motion?1:0;v1.set(Math.sin(real*.35)*.1*m+Math.sin(t*1.7)*.24*s,Math.sin(t*2.3)*.2*s,0);cam.position.copy(basePos).add(v1);cam.quaternion.copy(baseQ);cam.quaternion.premultiply(q1.setFromAxisAngle(Y0,v1.x/basePos.length()*.9));cam.quaternion.multiply(q1.setFromAxisAngle(Z0,Math.sin(t*1.1)*.012*s));cam.updateMatrixWorld();}

  let sinceR=1;
  return {
    get dead(){return dead;}, get q(){return q;}, quality, layout, info:R.info,
    /* une image : s = état du jeu, dt = temps du jeu (ralenti compris), raw = temps réel */
    frame(s,dt,raw){if(dead||!lay)return;st=s;const rdt=Math.min(raw,.05);dt=Math.min(dt,.05);time+=dt;watch(raw);setWorld(s.world.k,s.world.h,s.world.day);if(wt<1){wt=Math.min(1,wt+dt/1.4);applyPal(lerpPal(wfrom,wcur,wt));}
      sync();stepGems(dt);stepFoe(dt);stepShots();stepBeams();stepFx(dt,rdt);camera(rdt);
      sinceR+=raw;if(sinceR>.0125||force){sinceR=0;R.render(scene,cam);}},
    /* écran ↔ plateau : u et v en cases (0…N) ; le toucher vise la gemme, pas la dalle */
    toBoard(x,y){return atRest(()=>{if(!hitPlane(x,y,REST,v3))return null;return {u:v3.x/CX+N/2,v:(v3.z-BZ)/RZ+N/2};});},
    toScreen(u,v,h=0){v3.set((u-N/2)*CX,REST+h,(v-N/2)*RZ+BZ);return scr(v3);},
    foeScreen(){const a=scr(foePos(v3));const c=scr(v2.copy(v3).setX(v3.x+foeS)).x;return {x:a.x,y:a.y,r:Math.abs(c-a.x)};},
    merge(m){merges.push(m);},
    burst(i,h,n){cellPos(i,v3);v3.y=REST+.1;burst(v3,h==null?RAIN:hsl(h,95,68),Math.min(n,24),4,.055);},
    impact(s,big){if(!foe)return;foePos(v3).add(s.c3||v2.set(0,0,.5));const c=s.col?colOf(s.col):RAIN;burst(v3,c,big?10:2,3.5,.05);glow(v3,s.col?c:'#ffffff',big?2:.7,.14);foe.kv.z-=.7;foe.kv.x+=rnd(-.6,.6);if(s.crit)foe.sq=.3;},
    block(s){foePos(v3).add(s.c3||v2.set(0,0,.5));glow(v3,'#8fe6ff',1,.18);},
    kill(type){if(!foe)return;const b=type==='boss'||type==='titan',m=type==='mini';foePos(v3);shatter(v3,foe.h,b?30:m?18:10,b?6:4,b?10:m?5:1,foeS);burst(v3,[...RAIN,'#ffffff'],b?70:m?36:18,b?9:6,b?.09:.065);glow(v3,'#ffffff',(b?8:4)*foeS,.32);ring(v3,hsl(foe.h,95,70),(b?9:5)*foeS);wave(b?1:m?.7:.2);if(b)slots.forEach(g=>{if(g){g.joy=1.6+rnd(.3);g.v.y=rnd(1.4,2.4);}});},
    shield(){foePos(v3);ring(v3,'#8fe6ff',6*foeS);burst(v3,['#8fe6ff','#ffffff'],24,6);},
    party(){wave(1);slots.forEach(g=>{if(g)g.joy=1.5;});},
    /* état lisible par les tests */
    get dbg(){return {N,slots:slots.map(g=>g&&{key:g.key,x:g.p.x,y:g.p.y,z:g.p.z,face:g.m.fk,vis:g.m.g.visible}),vis:vis.size,meshes:gemsG.children.length,ghosts:ghosts.length,foe:foe&&{key:foe.key,y:foe.m.g.position.y},foeS,shards:SH.filter(s=>s.on).length,world:wkey,day,clouds:clouds.visible,sky:'#'+U.top.value.getHexString(),shield:shieldM.visible,calls:R.info.render.calls,tris:R.info.render.triangles,geo:R.info.memory.geometries,tex:R.info.memory.textures,dist:bd};},
    dispose(){canvas.removeEventListener('webglcontextlost',lost);dead=true;scene.traverse(x=>{if(x.geometry)x.geometry.dispose();const m=x.material;if(m)(Array.isArray(m)?m:[m]).forEach(y=>{if(y.map)y.map.dispose();y.dispose();});});scene.environment&&scene.environment.dispose();R.dispose();R.forceContextLoss();}
  };
}
export const version=T.REVISION;
