/* Prisme Fusion : rendu 3D du plateau et de l'arène (v16 ; style « Cristal pur » en v17 : pierres taillées, aucun visage).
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
const DAY={top:'#3fa9f5',mid:'#8fd6ff',low:'#ffe3c2',st:'#a98be8',st2:'#c9b2ff',acc:'#ffd86b',accE:'#ffb52e',cr:'#ff9fd0',crE:'#ff7dbb',fog:'#bfe6ff',rim:'#38fa89',bd:'#6f8bff',hs:'#ffffff',hg:'#c79bff'}, DAYTILE=[.16,.22,.72], NIGHTTILE=[.009,.012,.045];
/* nuages (x, y, z, taille) : sous l'horizon, car la caméra du jeu plonge vers le plateau et ne voit pas le haut du ciel */
const CLOUDS=[[-3.1,-5.6,-19,.8],[2.3,-5.2,-20,.75],[6.6,-5.4,-19,1],[-7.2,-5.3,-20,1],[-4.6,-7,3,.9],[4.9,-7.2,3.4,1]];
const DAYSTAND={k:.38,y:-.85,c:.5,cy:-2.9};
const MAXN=36, MAXSHARD=70;
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a), clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), lerp=(a,b,t)=>a+(b-a)*t;
const back=x=>1+2.70158*Math.pow(x-1,3)+1.70158*Math.pow(x-1,2);
const hsl=(h,s,l)=>new T.Color().setHSL((((h%360)+360)%360)/360,s/100,l/100);
const CREAM=new T.Color('#fff6e4');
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

  const sun=new T.DirectionalLight(0xfff0d8,2.3);sun.position.set(-5,11,6);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.radius=4;sun.shadow.bias=-.002;sun.shadow.normalBias=.03;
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
  /* gemme taillée en brillant : table, couronne à trois facettes par côté, ceinture, culasse (lumière en haut à gauche) */
  function cutGem(n,grow=1,depth=1,rot=0){
    const O=polyPts(n,grow,rot),I=polyPts(n,.56*grow,rot),B=polyPts(n,.5*grow,rot),zt=.4*depth,zg=.1*depth,P=[],K=[],E=[];
    const tri=(a,b,c,k)=>{P.push(...a,...b,...c);for(let i=0;i<3;i++)K.push(k,k,k)},at=(p,z)=>[p[0],p[1],z],quad=(a,b,c,d,k)=>{tri(a,b,c,k);tri(a,c,d,k)};
    for(let k=0;k<n;k++){const j=(k+1)%n,mid=Math.atan2(O[k][1]+O[j][1],O[k][0]+O[j][0]),sh=.5+.5*Math.cos(mid-2.35),f=.5+.75*sh;
      tri([0,0,zt+.05],at(I[j],zt),at(I[k],zt),.8+.35*sh);
      const om=[(O[k][0]+O[j][0])/2,(O[k][1]+O[j][1])/2];tri(at(I[k],zt),at(I[j],zt),at(om,zg+.05),f*1.12);tri(at(I[k],zt),at(om,zg+.05),at(O[k],zg),f*.72);tri(at(I[j],zt),at(O[j],zg),at(om,zg+.05),f*.9);
      quad(at(O[k],zg),at(O[j],zg),at(O[j],-zg),at(O[k],-zg),f*.7);
      quad(at(O[k],-zg),at(O[j],-zg),at(B[j],-zt),at(B[k],-zt),f*.6);
      tri([0,0,-zt],at(B[k],-zt),at(B[j],-zt),.6);
      E.push(...at(I[k],zt+.004),...at(I[j],zt+.004),...at(I[k],zt+.004),...at(O[k],zg+.004));}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(K,3));g.computeVertexNormals();
    const e=new T.BufferGeometry();e.setAttribute('position',new T.Float32BufferAttribute(E,3));return {g,e};
  }
  const memo=f=>{const m=new Map();return (...a)=>{const k=a.join();if(!m.has(k))m.set(k,f(...a));return m.get(k)}};
  const shapeOf=memo(n=>{const b=cutGem(n);return {...b,hull:cutGem(n,1.035,1.04).g}});

  const SPH=(a=14,b=9)=>new T.SphereGeometry(1,a,b);
  const edgeM=new T.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.42});
  const glass=(h,s=88,l=41,op=.88)=>({
    front:new T.MeshPhysicalMaterial({color:hsl(h,s,l),vertexColors:true,flatShading:true,roughness:.07,metalness:0,clearcoat:1,clearcoatRoughness:.04,iridescence:.55,iridescenceIOR:1.6,emissive:hsl(h,90,45),emissiveIntensity:.12,transparent:true,opacity:op}),
    back:new T.MeshStandardMaterial({color:hsl(h+14,90,62),vertexColors:true,flatShading:true,roughness:.3,emissive:hsl(h+14,95,50),emissiveIntensity:.5,side:T.BackSide})});
  const gemMat=memo(h=>({...glass(h),hull:new T.MeshBasicMaterial({color:hsl(h,75,50),side:T.BackSide})}));
  /* gemme dorée : métal plein, pour ne pas la confondre avec la gemme jaune du niveau 5 */
  const goldMat={front:new T.MeshPhysicalMaterial({color:'#ffce4f',vertexColors:true,flatShading:true,metalness:.35,roughness:.22,clearcoat:1,emissive:'#d8930f',emissiveIntensity:.45}),back:null,hull:new T.MeshBasicMaterial({color:'#fff0c0',side:T.BackSide})};
  /* niveau gravé au centre de la table */
  const levelM=memo((l,h)=>new T.MeshBasicMaterial({transparent:true,toneMapped:false,depthWrite:false,map:tex(128,128,c=>{c.font=`${l>99?48:l>9?64:78}px "Outfit Display",sans-serif`;c.textAlign='center';c.textBaseline='middle';c.shadowColor=`hsl(${h} 90% 10%)`;c.shadowBlur=14;c.fillStyle='#fff';for(let k=0;k<3;k++)c.fillText(l,64,67);})}));
  const levelG=new T.PlaneGeometry(.92,.92), haloG=new T.TorusGeometry(1.2,.03,6,48), goldM=new T.MeshStandardMaterial({color:'#ffcf5e',metalness:.7,roughness:.22,emissive:'#a85c00',emissiveIntensity:.5});

  /* ---- île, plateau, gradins ---- */
  const stoneM=new T.MeshStandardMaterial({color:hsl(245,42,34),roughness:.75,flatShading:true}), stone2=new T.MeshStandardMaterial({color:hsl(250,45,45),roughness:.7,flatShading:true});
  const accM=new T.MeshStandardMaterial({color:hsl(190,90,60),emissive:hsl(190,95,55),emissiveIntensity:1.1,roughness:.4});
  const crysM=new T.MeshPhysicalMaterial({color:hsl(200,80,60),vertexColors:true,flatShading:true,roughness:.1,clearcoat:1,iridescence:.6,emissive:hsl(200,90,45),emissiveIntensity:.35});
  const add=(g,m,o={})=>{const x=new T.Mesh(g,m);x.castShadow=!!o.c;x.receiveShadow=o.r!==false;if(o.p)x.position.set(...o.p);(o.to||scene).add(x);return x};
  const world=new T.Group();scene.add(world);
  add(new T.CylinderGeometry(7.1,6.7,.6,40),stoneM,{p:[0,-.3,-.9],to:world});
  {const rk=new T.CylinderGeometry(6.6,1.2,6.5,18,5),p=rk.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i);if(y<3&&y>-3.2){const a=Math.atan2(p.getZ(i),p.getX(i)),k=1+.16*Math.sin(a*5+y*2)+.1*Math.sin(a*9);p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k)}}add(rk.toNonIndexed(),stoneM,{p:[0,-3.85,-.9],r:false,to:world}).geometry.computeVertexNormals()}
  for(const [r,w] of [[6.75,.035],[4.95,.02]]){const t=add(new T.TorusGeometry(r,w,6,72),accM,{p:[0,.02,-.9],to:world});t.rotation.x=Math.PI/2}
  /* plateau */
  const boardM=new T.MeshStandardMaterial({color:'#1d2350',roughness:.4});
  add(new RoundedBoxGeometry(5.65,.5,6.4,2,.07),boardM,{p:[0,.05,BZ],c:1,to:world});
  const rimM=new T.MeshStandardMaterial({color:'#c9a25c',roughness:.35,metalness:.8,emissive:'#ffb84d',emissiveIntensity:0});
  add(new RoundedBoxGeometry(5.85,.3,6.6,2,.05),rimM,{p:[0,-.02,BZ],to:world});
  const tiles=new T.InstancedMesh(new RoundedBoxGeometry(1.16,.16,1.35,2,.03),new T.MeshStandardMaterial({color:0xffffff,roughness:.5}),MAXN);tiles.receiveShadow=true;world.add(tiles);
  const tileS=Array.from({length:MAXN},()=>({y:0,v:0,g:0}));
  /* gradins + public : des éclats de cristal qui montent quand l'arène s'anime */
  const stands=new T.Group();world.add(stands);
  const CROWD=[], SZ=1.5; // SZ : gradins avancés, pour que le public reste visible en portrait
  for(let k=0;k<3;k++){const r0=7.0+k*.95,a0=Math.PI*.93,sh=new T.Shape(),st=Math.PI/2-a0/2;sh.absarc(0,0,r0+.95,st,st+a0,false);sh.absarc(0,0,r0,st+a0,st,true);
    const g=new T.ExtrudeGeometry(sh,{depth:.55+k*.6,bevelEnabled:true,bevelSize:.05,bevelThickness:.05,bevelSegments:1,curveSegments:26});g.rotateX(-Math.PI/2);add(g,k%2?stoneM:stone2,{p:[0,-.1,SZ-.9],to:stands});
    const n=15+k*3;for(let i=0;i<n;i++){const a=st+a0*(i+.5+rnd(-.18,.18))/n;CROWD.push({x:Math.cos(a)*(r0+.5),y:.55+k*.6+.02,z:SZ-.9-Math.sin(a)*(r0+.5),a,ph:rnd(6.3),s:rnd(.2,.27),j:0,v:0})}}
  const crowdB=new T.InstancedMesh(put(new T.OctahedronGeometry(1,0),0,1,0,.9,1.05,.7),new T.MeshPhysicalMaterial({flatShading:true,roughness:.12,clearcoat:1,emissive:0x442266,emissiveIntensity:.9}),CROWD.length);
  CROWD.forEach((c,i)=>crowdB.setColorAt(i,hsl([222,250,280,200][i%4],55,62)));crowdB.frustumCulled=false;world.add(crowdB);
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

  /* ============ ennemis ============
     Les créatures (mob) sont de simples cristaux. Les gardiens, les boss et le Titan sont des seigneurs sans visage : une tête taillée,
     un buste avec un cœur de lumière, des épaules et deux mains flottantes. Le caractère passe par la silhouette et les gestes :
     0 le noble brisé, 1 la brute, 2 le sournois, 3 la sentinelle, 4 l'illusionniste. */
  function makeFoe(th,type,h){
    const lord=type!=='mob',big=type==='boss'||type==='titan',g=new T.Group(),bd=new T.Group(),hd=new T.Group();g.add(bd);bd.add(hd);
    const mt=glass(h,72,40,1).front;mt.transparent=false;mt.side=T.FrontSide;const mt2=mt.clone();mt2.color=hsl(h+25,88,66);mt2.emissive=hsl(h+25,90,50);
    const mt3=mt.clone();mt3.color=hsl(h-14,48,11);mt3.emissive=hsl(h,80,16);mt3.iridescence=.15;mt3.userData.e=.45;
    const ol=new T.MeshBasicMaterial({color:hsl(h,70,72),side:T.BackSide}),spin=[],flames=[],halves=[],wings=[],tent=[],hands=[];
    const white=G=>mergeGeometries(G.map(x=>paint(x,'#ffffff')));
    const part=(geo,m,to=hd,o=1.025)=>{if(!geo.attributes.color)geo=paint(geo,'#ffffff');if(!geo.attributes.normal)geo.computeVertexNormals();const a=new T.Mesh(geo,m);a.castShadow=true;to.add(a);if(o){const b=new T.Mesh(geo,ol);b.scale.setScalar(o);a.add(b)}return a};
    const slab=(pts,d=.34)=>{const sh=new T.Shape(pts.map(p=>new T.Vector2(p[0],p[1]))),x=new T.ExtrudeGeometry(sh,{depth:d,bevelEnabled:true,bevelSize:.1,bevelThickness:.16,bevelSegments:1,steps:1});return x.translate(0,0,-d/2);};
    let top=1.1,ez=.5;
    /* tête */
    if(th===0){ // prisme fendu : deux moitiés que la lumière sépare
      const L=[[-.05,1.15],[-1,-.55],[-.14,-.55],[.02,-.16],[-.13,.2],[.03,.55]],Q=[[.09,1.0],[.17,.52],[.01,.18],[.16,-.18],[.02,-.55],[1,-.55]];
      if(lord)halves.push(part(slab(L),mt));halves.push(part(slab(Q),lord?mt2:mt));halves.forEach(m=>{m.userData.s=m.material===mt&&lord?-1:1;});
      if(!lord){halves[0].position.set(-.38,-.1,0);halves[0].rotation.z=.25;halves[0].scale.setScalar(1.15);halves.length=0;}
      for(let k=0;k<(lord?big?5:3:4);k++){const p=part(new T.TetrahedronGeometry(lord?.17:.25),mt2,g);spin.push({m:p,a:k*6.283/(lord?big?5:3:4),r:lord?1.75:1.25,y:lord?.75:.1,s:.9})}top=1.22;ez=.45}
    else if(th===1){ // braise ; la Forge est un heaume épais, avec une crinière de flammes
      const fl=(x,y,h,r,z=0)=>{const c=new T.ConeGeometry(r,h,5);c.translate(0,h/2,0);const m=part(c,mt2,hd,0);m.position.set(x,y,z);m.rotation.z=-x*.55;flames.push({m,p:rnd(6.3)});};
      if(lord){part(put(new T.CylinderGeometry(.62,.92,1.15,6),0,0,0,1,1,.8,0,Math.PI/6),mt3);part(put(new T.BoxGeometry(1.5,.24,.3),0,.12,.62),mt);for(const [x,h] of [[-.5,.7],[-.2,1],[.2,1],[.5,.7]])fl(x,.45,h,.2,-.15);top=.92;}
      else{part(new T.IcosahedronGeometry(.78,0),mt);for(const [x,h] of [[-.62,.6],[-.34,.95],[0,1.3],[.34,.95],[.62,.6]])fl(x,.25,h,.24,-.1);}ez=.68}
    else if(th===2){ // cloche des abysses
      part(new T.SphereGeometry(1.05,9,5,0,6.2832,0,Math.PI*.56),mt);const skirt=new T.ConeGeometry(1.12,.42,9,1,true);skirt.translate(0,-.02,0);const m2=mt2.clone();m2.side=T.DoubleSide;part(skirt,m2,hd,0);part(put(new T.IcosahedronGeometry(.6,0),0,-.1,0),mt3,hd,0);
      top=1.14;ez=.62}
    else if(th===3){ // hexagone de garde et son auréole
      part(cutGem(6,lord?.92:1.02,1.4).g,mt);const t=part(new T.TorusGeometry(1.32,.05,4,6),mt2,hd,0);t.position.z=-.3;spin.push({m:t,roll:-.4});
      if(!lord)for(let k=0;k<6;k++){const p=part(new T.OctahedronGeometry(.15,0),mt2,g);spin.push({m:p,a:k*1.047,r:1.5,y:.12,s:.7})}ez=.6}
    else{ // kaléidoscope : triangles qui tournent à contresens
      part(cutGem(6,.95,1.3).g,mt);for(const k of [1,-1]){const c=part(cutGem(3,1.32,.7,k>0?0:Math.PI).g,k>0?mt2:mt3,hd);c.position.z=-.25;spin.push({m:c,roll:.45*k})}ez=.55}
    const tentacle=(x,y,z,n,w,to)=>{const seg=[];let par=to;for(let j=0;j<n;j++){const c=part(put(new T.OctahedronGeometry(w*(1-.17*j),0),0,-w,0,1,1.5,1),mt2,par,0);c.position.set(...(j?[0,-w*1.75,0]:[x,y,z]));par=c;seg.push(c)}tent.push(seg)};
    const core=new T.Group();
    if(!lord){hd.position.y=th===0?.05:-.05;if(th===2)for(let k=0;k<6;k++)tentacle((k-2.5)*.3,-.2,(k%2)*.3-.15,4,.2,hd);core.position.set(0,.02,ez+.12);bd.add(core);if(th===1)core.position.y=-.05;}
    else{
      hd.scale.setScalar([.82,.86,.78,.8,.76][th]);hd.position.set(0,[.86,.95,.95,1.0,1.0][th],.05);
      /* buste, qui s'effile vers le socle */
      const B=[[.74,.1,1.75,6],[1.02,.5,1.35,6],[.7,.3,.9,8],[.66,.3,1.65,6],[.68,.06,1.8,4]][th],chest=new T.CylinderGeometry(B[0],B[1],B[2],B[3]);put(chest,0,-B[2]/2+.42,0,1,1,.62,0,B[3]===4?Math.PI/4:0);
      const tc=paint(chest,'#ffffff');if(th===4){const a=tc.attributes.color;for(let i=0;i<a.count;i+=3){const c=hsl(h+(i/3%6)*55,85,70);for(let j=0;j<3;j++)a.setXYZ(i+j,c.r*1.6,c.g*1.6,c.b*1.6);}}part(tc,th===4?mt:mt3,bd);
      part(put(new T.TorusGeometry(B[0]*.86,.055,4,B[3]===4?8:B[3]*2),0,.42,0,1,.66,1,Math.PI/2),goldM,bd,0);
      /* épaules */
      for(const s of [-1,1]){let m;
        if(th===0)m=part(slab([[-.05,-.2],[.1,.42],[.75,-.12]].map(([x,y])=>[x*s,y]),.3),mt,bd);
        else if(th===1){m=part(put(new T.DodecahedronGeometry(.5,0),0,0,0,1.1,.85,1),mt,bd);const c=part(put(new T.ConeGeometry(.16,.5,5),s*.3,.5,0,1,1,1,0,0,-s*.5),mt2,bd,0);c.position.set(s*1.0,.3,0);}
        else if(th===2)m=part(put(new T.OctahedronGeometry(.4,0),0,0,0,1.2,.7,.9),mt,bd);
        else if(th===3){m=part(cutGem(6,.44,1).g,mt,bd);const w=new T.Group();w.position.set(s*.45,.25,-.45);bd.add(w);for(let k=0;k<3;k++){const b=new T.Group();w.add(b);const c=part(put(new T.OctahedronGeometry(.2,0),0,1.0-k*.12,0,.75,4.6-k*.7,.35),k%2?mt:mt2,b,0);b.userData.k=k;}wings.push({w,s});}
        else m=part(cutGem(4,.42,1).g,s>0?mt2:mt,bd);
        m.position.set(s*[.62,1.02,.68,.74,.68][th],[.3,.3,.28,.36,.34][th],0);if(big&&th!==0)m.scale.setScalar(1.15);}
      if(th===2)for(let k=0;k<5;k++)tentacle((k-2)*.27,-.35,(k%2)*.22-.1,4,.21,bd);
      /* mains flottantes : paume et doigts qui se replient */
      const hs=(th===1?1.5:1)*(big?1.12:.95);
      for(const s of [-1,1]){const q=new T.Group();g.add(q);part(put(new T.OctahedronGeometry(.27,1),0,0,0,1,1.05,.62),th===1?mt:mt3,q,1.05);const fg=new T.Group();fg.position.y=.17;q.add(fg);
        part(white([-1,0,1].map(k=>put(new T.CylinderGeometry(.05,.095,.34,5),k*.17,.17-Math.abs(k)*.04,0,1,1,1,0,0,-k*.2))),th===1?mt3:mt,fg,0);part(put(new T.CylinderGeometry(.045,.085,.28,5),-s*.3,.06,.04,1,1,1,0,0,s*.75),th===1?mt3:mt,q,0);
        part(put(new T.TorusGeometry(.2,.045,4,8),0,-.24,0,1,1,1,Math.PI/2),goldM,q,0);q.scale.setScalar(hs);hands.push({g:q,f:fg,s,p:[1.3,-.4,.5,0,2.6,.3]});}
      if(type==='titan')for(let k=0;k<6;k++){const p=part(new T.OctahedronGeometry(.17,0),mt2,g);spin.push({m:p,a:k*1.047,r:2.05,y:-.2,s:-.6})}
      core.position.set(0,-.08,.62*B[0]*.86+.1);bd.add(core);
    }
    if(type==='mini')for(const k of [-1,1]){const c=part(new T.ConeGeometry(.2,1.05,5),mt2,hd);c.position.set(k*.8,top-.1,0);c.rotation.z=-k*.42;}
    let crown=null;
    if(big){crown=new T.Group();const G=[new T.CylinderGeometry(.62,.55,.26,10,1,true)];for(let k=0;k<7;k++){const a=k*6.283/7,c=new T.ConeGeometry(.15,k%2?.5:.72,4);c.translate(Math.cos(a)*.58,.36,Math.sin(a)*.58);G.push(c)}const gm=goldM.clone();gm.side=T.DoubleSide;const m=new T.Mesh(white(G),gm);m.castShadow=true;crown.add(m);crown.position.set(0,top,.05);crown.rotation.x=.12;crown.scale.setScalar(.8);hd.add(crown)}
    const heart=new T.Mesh(new T.OctahedronGeometry(.2,0),new T.MeshBasicMaterial({color:'#fff3e0',toneMapped:false}));heart.scale.set(.75,1.35,.5);
    const halo=new T.Sprite(new T.SpriteMaterial({map:glowT,color:hsl(h+20,100,66),transparent:true,opacity:.95,blending:T.AdditiveBlending,depthWrite:false}));halo.position.z=.1;core.add(heart,halo);
    return {g,bd,hd,core,heart,halo,mats:[mt,mt2,mt3],spin,tent,flames,halves,wings,hands,crown,lord,big,th,cx:core.position.x,hy:hd.position.y};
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
  const auraM=new T.MeshBasicMaterial({color:'#d48cff',transparent:true,opacity:.7,toneMapped:false}), auraG=new T.TorusGeometry(1.3,.05,6,32);
  const decal=memo((k,cap)=>new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false,map:tex(128,128,c=>{c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
    if(k==='lock'){c.fillStyle='#1c1d40';c.beginPath();c.roundRect(34,60,60,44,9);c.fill();c.strokeStyle='#1c1d40';c.lineWidth=13;c.beginPath();c.arc(64,60,20,Math.PI,0);c.stroke();c.fillStyle='#9aa0d6';c.beginPath();c.arc(64,78,7,0,7);c.fill();c.fillRect(61,80,6,14);return;}
    const s=k==='fog'?'?':'≤'+cap;c.font=`${k==='fog'?92:s.length>3?44:54}px "Outfit Display",sans-serif`;c.lineWidth=14;c.strokeStyle='#1c1d40';c.strokeText(s,64,66);c.fillStyle='#fff';c.fillText(s,64,66);})}));
  const decalG=new T.PlaneGeometry(1.25,1.25);
  const jokerG=(()=>{const s=shapeOf(3).g.clone(),p=s.attributes.position,a=s.attributes.color;for(let i=0;i<p.count;i+=3){const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,y=(p.getY(i)+p.getY(i+1)+p.getY(i+2))/3,k=Math.floor(((Math.atan2(y,x)/6.2832+1)%1)*6);c1.set(RAIN[k]);for(let j=0;j<3;j++)a.setXYZ(i+j,c1.r*1.1,c1.g*1.1,c1.b*1.1);}return s;})();
  const jokerM=new T.MeshPhysicalMaterial({color:0xffffff,vertexColors:true,flatShading:true,roughness:.1,clearcoat:1,emissive:0xffffff,emissiveIntensity:.12}), whiteM=new T.MeshBasicMaterial({color:'#fff',side:T.BackSide});
  const lockM=new T.MeshStandardMaterial({color:'#4b5080',roughness:.45,metalness:.3}), lockG=new RoundedBoxGeometry(1.7,1.7,.9,1,.07);
  const keyOf=C=>C.l?(C.fog?'f':C.k==='gold'?'g'+C.l:'l'+C.l):C.k==='joker'?'j'+st.jokerCap:C.k||'x';
  const parts3=(b,sh,front,hull,bk)=>{const n3=sh.n===3,o=[new T.Mesh(sh.hull,hull)];o[0].castShadow=true;if(bk){const x=new T.Mesh(sh.g,bk);x.userData.back=1;o.push(x);}const f=new T.Mesh(sh.g,front);f.renderOrder=2;o.push(f);const e=new T.LineSegments(sh.e,edgeM);e.renderOrder=3;e.userData.back=1;o.push(e);if(n3)o.forEach(x=>{x.scale.set(1.14,1.14,1);x.position.y=-.14;});b.add(...o);};
  function makeMesh(C){const g=new T.Group(),b=new T.Group();g.add(b);b.rotation.order='YXZ';const M={g,b,h:0,aura:null};
    const stick=(mt,y=0,s=1)=>{const d=new T.Mesh(decalG,mt);d.position.set(0,y,.46);d.scale.setScalar(s);d.renderOrder=5;b.add(d);};
    if(C.l&&!C.fog){const gold=C.k==='gold',n=3+(C.l-1)%8,h=M.h=gold?GOLD:hueOf(C.l),m=gold?goldMat:gemMat(h);parts3(b,{...shapeOf(n),n},m.front,m.hull,m.back);
      const lv=new T.Mesh(levelG,levelM(C.l,gold?30:h));lv.position.set(0,n===3?-.16:0,.5);lv.renderOrder=6;lv.scale.setScalar(N>4?1.12:1);b.add(lv);
      if(gold){const t=new T.Mesh(haloG,goldM);t.rotation.z=.4;b.add(t);}
      for(let k=0;k<Math.min(tierOf(C.l),3);k++){const t=new T.Mesh(haloG,goldM);t.scale.setScalar(1+(k+(gold?1:0))*.12);b.add(t);}
      M.aura=new T.Mesh(auraG,auraM);M.aura.visible=false;b.add(M.aura);}
    else if(C.l){const m=fogM;parts3(b,{...shapeOf(6),n:6},m.front,m.hull,m.back);M.h=240;stick(decal('fog',0));}
    else if(C.k==='joker'){parts3(b,{...shapeOf(3),g:jokerG,n:3},jokerM,whiteM);stick(decal('joker',st.jokerCap),-.12,.9);M.h=null;}
    else if(C.k==='lock'){const m=new T.Mesh(lockG,lockM);m.castShadow=true;b.add(m);stick(decal('lock',0),0,1.25);M.h=240;}
    else{const m=gemMat(350);parts3(b,{...shapeOf(8),n:8},m.front,m.hull,m.back);M.h=350;}
    if(q>1)lite(b,true);return M;}
  const fogM=(()=>{const m=glass(240,12,40,.92);m.front.emissiveIntensity=.05;m.back.emissiveIntensity=.1;m.front.iridescence=0;return {...m,hull:new T.MeshBasicMaterial({color:'#6a6f9c',side:T.BackSide})};})();
  const lite=(b,on)=>b.traverse(x=>{if(x.userData.back)x.visible=!on;});

  let st={cells:[],N:4,jokerCap:0}, vis=new Map(), slots=[], ghosts=[], merges=[], time=0, real=0;
  function visual(C,i,how){const m=makeMesh(C),p=cellPos(i);gemsG.add(m.g);const g={C,i,m,key:keyOf(C),p:V(p.x,how==='sky'?REST+rnd(2,2.6):REST,p.z),v:V(),sq:how==='pop'?-.7:0,sv:0,ph:rnd(6),rx:0,rz:0,spin:0,air:how==='sky',grow:how==='still'?1:.25};vis.set(C,g);return g;}
  function remesh(g){gemsG.remove(g.m.g);g.m=makeMesh(g.C);gemsG.add(g.m.g);g.key=keyOf(g.C);}
  /* rapproche l'état du moteur et les pièces affichées : une pièce qui bouge garde son objet, une fusion aspire ses deux gemmes */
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
  function mergeFx(m,g){if(!g)return;const h=g.m.h==null?300:g.m.h,col=hsl(h,95,66),k=m.manual?1:.55;g.sq=.5*k;g.sv=0;g.v.y=m.manual?2.6:1.2;g.spin=m.manual?Math.PI*2:0;g.air=false;
    v3.copy(cellPos(g.i));v3.y=REST+.2;glow(v3,'#ffffff',2.4*k*CX/1.3,.2);glow(v3,col,3.2*k*CX/1.3,.4);burst(v3,[col,CREAM,...RAIN],Math.round((12+Math.min(m.l*2,14))*k),5.5*k+1,.06);
    if(m.manual){glow(v3,'#ffffff',3,.4,starT);ring(v3,col,3.8);wave(.25+Math.min(m.combo||0,8)*.08);}
    const x=g.i%N,y=Math.floor(g.i/N);for(let j=0;j<N*N;j++){const d=Math.hypot(j%N-x,Math.floor(j/N)-y);tileS[j].v-=1.8*k/(1+d);tileS[j].g=Math.max(tileS[j].g,k/(1+d));}}
  function setN(n){N=n;CX=BX/N;RZ=BD/N;GS=.53*4/N*(N>4?1.04:1);REST=.36+.27*4/N;tiles.count=N*N;slots.forEach(g=>g&&gemsG.remove(g.m.g));vis.forEach(g=>gemsG.remove(g.m.g));vis.clear();slots=[];tileS.forEach(t=>{t.y=.1;t.v=0;t.g=1;});}

  /* ---- monde : le ciel, la pierre et les cristaux glissent d'une palette à l'autre ---- */
  let wkey='',wcur=null,wfrom=null,wt=1;
  const decorOf=(k,h)=>{const d=DECOR[k],s=h-d.b;return {h:d.h+s,a:d.a+s,f:d.f+s,k};};
  const nightPal=d=>{const acc=hsl(d.a,95,60),cr=hsl(d.a,82,60);return {top:hsl(d.h+14,66,9),mid:hsl(d.h+24,66,25),low:hsl(d.h+20,55,8),st:hsl(d.h+18,52,8.5),st2:hsl(d.h+20,48,13),acc,accE:acc,cr,crE:cr,fog:hsl(d.h+24,62,22),rim:acc,bd:new T.Color('#1d2350'),hs:new T.Color(0x9fb0ff),hg:new T.Color(0x3a1f78),tile:new T.Color().setRGB(...NIGHTTILE),hemi:.7,glow:.35,day:0};};
  const dayPal=()=>{const o={tile:new T.Color().setRGB(...DAYTILE),hemi:1.7,glow:.5,day:1};for(const k in DAY)o[k]=new T.Color(DAY[k]);return o;};
  const tileC=new T.Color();let day=0;
  function applyPal(p){U.top.value.copy(p.top);U.mid.value.copy(p.mid);U.low.value.copy(p.low);U.night.value=1-p.day;stoneM.color.copy(p.st);stone2.color.copy(p.st2);accM.color.copy(p.acc);accM.emissive.copy(p.accE);accM.emissiveIntensity=p.glow;crysM.color.copy(p.cr);crysM.emissive.copy(p.crE);scene.fog.color.copy(p.fog);rim.color.copy(p.rim);
    boardM.color.copy(p.bd);tileC.copy(p.tile);hemi.color.copy(p.hs);hemi.groundColor.copy(p.hg);hemi.intensity=p.hemi;day=p.day;clouds.visible=day>.01;islets.forEach(g=>{g.visible=day<.5;});cloudM.opacity=day*.95;
    /* de jour, les gradins s'abaissent et les cristaux raccourcissent : le ciel et les nuages entrent dans le cadre du jeu */
    stands.scale.y=lerp(1,DAYSTAND.k,day);stands.position.y=DAYSTAND.y*day;spikes.scale.y=lerp(1,DAYSTAND.c,day);spikes.position.y=DAYSTAND.cy*day;}
  function setWorld(k,h,d){const key=(d?'jour':k)+'|'+h;if(key===wkey)return;const first=!wkey;wkey=key;const p=d?dayPal():nightPal(decorOf(k,h));if(first){wcur=p;applyPal(p);return;}wfrom=wcur;if(wt<1)wfrom=lerpPal(wfrom,wcur,wt);wcur=p;wt=0;}
  const lerpPal=(a,b,t)=>{const o={};for(const k in b)o[k]=b[k].isColor?a[k].clone().lerp(b[k],t):lerp(a[k],b[k],t);return o;};

  /* ---- ennemi ----
     Une pose de main : [x, y, z, bascule, rotation, doigts repliés], pour la main droite ; la gauche est son miroir. */
  const REST_P=[
    [[1.12,-.5,.45,0,2.5,.35],[1.32,-.15,.5,-.3,.5,.55]],       // noble : une main basse, l'autre levée avec dédain
    [[1.55,-.45,.6,0,.25,1.5],[1.55,-.45,.6,0,.25,1.5]],         // brute : poings serrés
    [[.4,-.02,1.0,-.35,-.5,.35],[.4,-.02,1.0,-.35,-.5,.35]],     // sournois : mains jointes
    [[1.12,-.72,.3,0,2.95,.1],[1.12,-.72,.3,0,2.95,.1]],         // sentinelle : au garde-à-vous
    [[1.35,-.2,.65,-.9,.2,.15],[1.35,-.2,.65,-.9,.2,.15]]];      // illusionniste : paumes ouvertes
  const both=p=>[p,p];
  const GEST={
    enter:()=>both([1.65,.75,.5,0,-.35,0]), wind:()=>both([1.0,1.45,.3,.25,.25,.75]), strike:()=>both([.75,-.35,1.75,1.35,0,0]),
    heal:()=>both([.3,-.05,1.0,-.2,-.75,.2]), laugh:th=>th===1?both([1.25,-.55,.75,0,.4,1.5]):both([.95,-.45,.7,0,1.9,.5]),
    guard:()=>both([.42,.25,1.25,-.2,-.3,.1]), worry:()=>both([1.2,.65,.7,-.2,-.15,0]), bye:()=>[[1.0,-.4,.5,0,2.3,.4],[1.45,.95,.6,0,-.2,0]],
    hurt:()=>[[1.2,-.95,.4,0,2.8,.2],[.22,-.12,1.0,-.2,-1.1,.5]],
    taunt:(th,u,t)=>th===0?[[1.05,-.5,.4,0,2.4,.4],[.95,.1,1.35,-.95,0,.7+.8*Math.sin(t*9)]]:th===1?both([.3+.75*Math.abs(Math.cos(u*9.42)),.05,1.1,0,-.9,1.5]):
      th===2?both([1.5,.55+.12*Math.sin(t*7),.7,.1,-.1+.18*Math.sin(t*8),.3+.3*Math.sin(t*10)]):th===3?[[1.12,-.72,.3,0,2.95,.1],[.75,.45,1.35,-.1,0,0]]:both([1.6,.2,.5,-.5,-.6,0])};
  const DUR={enter:1.15,strike:.5,heal:1.1,laugh:1.3,guard:.45,worry:.8,taunt:1.7,bye:.9};
  let foe=null,dying=null;
  function setFoe(E,h){const d=decorOf(E.th,h),key=E.th+E.type+Math.round(h);if(foe&&foe.key===key)return;if(foe)dropFoe(foe.m);const m=makeFoe(E.th,E.type,d.f);scene.add(m.g);
    foe={key,m,h:d.f,type:E.type,kx:V(),kv:V(),sq:0,t:rnd(9),shot:0,act:m.big?'enter':'',at:0,next:rnd(2.5,5),hp:1,wait:dying?dying.d:0,pop:0,spin:0,lean:0,lift:0,crown:0,cv:V(),guardT:0,slam:false};}
  function dropFoe(m){scene.remove(m.g);m.g.traverse(x=>{if(x.isSprite)x.material.dispose();else if(x.isMesh){x.geometry.dispose();if(x.material!==goldM)x.material.dispose();}});}
  const foePos=o=>foe?o.copy(foe.m.g.position):o.copy(FOEP);
  /* un geste en cours n'est coupé que par un geste plus important */
  const PRIO={'':0,taunt:1,worry:2,laugh:2,guard:3,enter:4,strike:5,heal:5};
  function act(a){const f=foe;if(!f||f.wait>0||(PRIO[a]||0)<(PRIO[f.act]||0))return;f.act=a;f.at=0;}
  /* applique les poses aux mains ; k : vivacité */
  function moveHands(m,P,k,sh){m.hands.forEach((q,i)=>{const T0=P[i],p=q.p;for(let j=0;j<6;j++)p[j]+=(T0[j]-p[j])*k;q.g.position.set(q.s*p[0]+sh*rnd(-1,1),p[1]+sh*rnd(-1,1),p[2]);q.g.rotation.set(p[3],0,-q.s*p[4]);q.f.rotation.x=p[5];});}
  function stepFoe(dt){
    setFoe(st.E,st.foeHue);if(dying)stepDying(dt);const f=foe,m=f.m,th=m.th,S0=foeS*({mob:.92,mini:.82,boss:.85,titan:.9}[f.type]||1),mo=st.motion?1:.35;
    /* l'ennemi suivant attend la fin de la chute du boss */
    if(f.wait>0){f.wait-=dt;m.g.visible=false;m.g.position.copy(FOEP);shieldM.visible=false;return;}
    m.g.visible=true;f.t+=dt;f.pop=Math.min(1,f.pop+dt*3.5);const pp=Math.min(st.popT,f.pop),pop=Math.max(.01,back(clamp(pp,0,1)));
    f.kv.addScaledVector(f.kx,-95*dt);f.kv.multiplyScalar(Math.exp(-9*dt));f.kv.clampLength(0,5);f.kx.addScaledVector(f.kv,dt);f.kx.clampLength(0,.4);
    const E=st.E,w=st.windup,frozen=st.frost?.15:1,tt=f.t*frozen,hp=E.max>0&&isFinite(E.max)?clamp(E.hp/E.max,0,1):1,weak=m.lord&&hp<.3?1:0;f.hp=hp;f.guardT-=dt;
    /* gestes : provocation de temps en temps, élan avant l'attaque */
    if(f.act){f.at+=dt*frozen;if(f.at>=DUR[f.act]){const was=f.act;f.act='';f.at=0;if(was==='strike'||was==='heal')act('laugh');}}
    else if(!st.frost&&!w){f.next-=dt;if(f.next<=0){f.next=rnd(5,8.5);if(!weak)act('taunt');}}
    const a=w&&!f.act?'wind':f.act,u=a&&a!=='wind'?f.at/DUR[a]:w,env=a?Math.sin(Math.PI*clamp(u,0,1)):0;
    let dy=0,dx=0,dz=0,rx=0,ry=0,rz=0,lift=0;
    if(a==='enter'){const k=clamp(u/.35,0,1);dy=(1-k*k)*2.2;if(k>=1&&!f.slam){f.slam=true;v3.set(FOEP.x,.5,FOEP.z);ring(v3,hsl(f.h,95,70),6*foeS);burst(v3,hsl(f.h,90,70),20,4,.07);wave(.6);f.sq=.3;}rx=-.12*env;}
    else if(a==='wind'){rx=-.28*w;dy=.22*w;}
    else if(a==='strike'){const k=Math.sin(Math.PI*Math.min(1,u*1.3));rx=.5*k;dz=.75*k;dy=-.15*k;}
    else if(a==='heal'){dy=.3*env;}
    else if(a==='laugh'){dy=Math.abs(Math.sin(f.at*13))*.13*mo;rx=-.2*env;rz=Math.sin(f.at*6.5)*.06*mo;}
    else if(a==='guard'){rx=-.2*env;dz=-.35*env;}
    else if(a==='worry'){rx=-.22*env;dz=-.3*env;rz=.08*Math.sin(f.at*22)*mo;}
    else if(a==='taunt'){
      if(th===0){rx=-.16*env;rz=-.12*env;if(!m.lord)ry=env*2.4;}
      else if(th===1){dy=Math.abs(Math.sin(u*9.42))*.16*mo;const b=Math.floor(u*3+.5);if(m.lord&&b!==f.beat&&u>.1&&u<.95){f.beat=b;v3.copy(m.g.position);v3.z+=1.1*foeS;v3.y+=.05;burst(v3,['#ffd36b','#ff8a3d'],9,3,.05);}}
      else if(th===2){dy=.3*env;dx=Math.sin(u*6.283)*.35;dz=.3*env;}
      else if(th===3){dz=.25*env;}
      else{ry=6.2832*(u<.5?2*u*u:1-2*(1-u)*(1-u));dy=.25*env;}}
    /* attitude au repos, propre à chaque monde */
    let bx=0,by=Math.sin(tt*1.9)*.1,yaw=Math.sin(tt*.8)*.16,roll=Math.sin(tt*1.3)*.05;
    if(th===1){by=Math.abs(Math.sin(tt*2.4))*.1;roll=Math.sin(tt*2.4)*.05;}else if(th===2){bx=Math.sin(tt*.7)*.3;by=Math.sin(tt*1.4)*.16;roll=-Math.cos(tt*.7)*.1;}else if(th===3){by=Math.sin(tt*1.2)*.05;yaw=0;roll=0;}else if(th===4){bx=Math.sin(tt*1.1)*.18;by=Math.abs(Math.sin(tt*2.2))*.13;roll=Math.sin(tt*2.2)*.09;}
    if(weak){by*=.4;rx+=.22;rz+=Math.sin(tt*2)*.07;}
    m.g.position.set(FOEP.x+(bx*frozen+f.kx.x+dx)*foeS+(w?rnd(-1,1)*w*.04*mo:0),FOEP.y+(by*frozen+dy-(m.lord?.24:0))*foeS+(1-Math.min(1,pp))*(m.big?0:2),FOEP.z+(f.kx.z+dz)*foeS+w*.2);
    f.sq=lerp(f.sq,0,1-Math.exp(-9*dt));const s=S0*pop*(1+w*.06);m.g.scale.set(s*(1+f.sq*.5),s*(1-f.sq*.6),s*(1+f.sq*.5));
    m.g.rotation.set(-.36,0,0);m.bd.rotation.set(rx+f.kx.z*.5,yaw*frozen+ry,rz+roll*frozen+f.kx.x*.4);
    const rage=Math.max(w,st.phase);m.mats.forEach(x=>{x.emissiveIntensity=(x.userData.e||1)*(.22+st.hit*(m.lord?.3:.6))+rage*(m.lord?.6:1)*(.35+.25*Math.sin(f.t*14));if(st.frost!==f.fz){(x.userData.c||(x.userData.c=x.color.clone()));x.color.copy(x.userData.c);if(st.frost)x.color.lerp(c1.set('#bfeaff'),.65);}});f.fz=st.frost;
    for(const p of m.spin)if(p.roll)p.m.rotation.z+=p.roll*dt*frozen*(a==='taunt'?5:1);else{const q=p.a+tt*p.s;p.m.position.set(Math.cos(q)*p.r,p.y+Math.sin(q*2)*.2,Math.sin(q)*p.r*.7);p.m.rotation.set(tt*2+p.a,tt*1.5,0);}
    m.tent.forEach((sg,k)=>sg.forEach((c,j)=>{c.rotation.z=Math.sin(tt*3+k*1.1-j*.8)*.28;}));
    m.flames.forEach(q=>{q.m.scale.y=(.85+.25*Math.sin(tt*9+q.p)+.1*Math.sin(tt*17+q.p*2))*(1+rage*.5+(a==='taunt'?.25*env:0));});
    {const gap=.02+st.hit*.1+rage*.1+(1-hp)*.13;m.halves.forEach(q=>{q.position.x=q.userData.s*gap;q.rotation.z=-q.userData.s*gap*.5;});}
    {const o=a==='heal'?-.35*env:a==='wind'?.35*w:a==='enter'||a==='taunt'?.3*env:0;m.wings.forEach(({w:q,s})=>q.children.forEach(b=>{b.rotation.z=-s*(.42+b.userData.k*(.4+o*.5)+o+(weak?.35:0)+Math.sin(tt*1.6+b.userData.k)*.03);}));}
    /* la tête suit la gemme tenue par le joueur, et se redresse quand il parade */
    const dg=st.drag&&slots[st.drag.from],lx=dg?clamp(dg.p.x*.4,-1,1):Math.sin(tt*(th===3?.5:1.1))*(th===3?.55:.35);f.lean=lerp(f.lean,lx,.1);
    if(m.lord){m.hd.rotation.set((dg?.3:.05)+(weak?.3:0)+(a==='laugh'||a==='wind'?-.35:0)+(a==='strike'?.3:0),f.lean*.6,f.lean*-.12+(th===4?Math.sin(tt*2.2)*.14:0)+(th===0?.1:0));m.hd.position.y=m.hy+(a==='laugh'?Math.abs(Math.sin(f.at*13+.6))*.09*mo:0);}
    else m.core.position.x=lerp(m.core.position.x,lx*.07,.12);
    if(m.lord){const P=a?GEST[a](th,u,f.at):weak?GEST.hurt():REST_P[th],k=1-Math.exp(-(a==='strike'?26:a==='guard'?22:10)*dt*frozen);
      if(!a&&!weak){const q=th===2?Math.sin(tt*5)*.07:0;moveHands(m,P.map((p,i)=>{const z=p.slice();if(th===2)z[1]+=i?q:-q;else if(th===4)z[1]+=Math.sin(tt*4.4+i*Math.PI)*.22;else z[1]+=Math.sin(tt*1.9+.7+i*.5)*.05;return z;}),k,0);}
      else moveHands(m,P,k,a==='wind'?w*.025*mo:0);}
    /* la couronne glisse quand le boss faiblit, puis tombe */
    if(m.crown){const c=m.crown;if(!f.crown){c.rotation.z=lerp(c.rotation.z,hp<.5?-.32*clamp((.5-hp)/.2,.35,1):0,.08);if(hp<.2&&f.pop>=1){f.crown=1;f.cv.set(.9,2.6,1.2);act('worry');}}
      else if(c.visible){f.cv.y-=9*dt;c.position.addScaledVector(f.cv,dt);c.rotation.z-=6*dt;c.rotation.x+=3*dt;if(c.position.y<-3.4){c.visible=false;c.getWorldPosition(v3);glow(v3,'#ffd257',2,.35,starT);burst(v3,'#ffd257',8,2.5,.05);}}}
    /* le cœur bat plus vite quand il a peur, et rougit avant une attaque */
    const beat=1+(.08+weak*.1)*Math.sin(f.t*(weak?9:3))+st.hit*.25+rage*.3;m.heart.rotation.y+=dt*(1.2+rage*4)*frozen;m.halo.scale.setScalar((m.lord?1.25:1.7)*beat);m.halo.material.color.lerp(a==='heal'?c1.set('#7dffb8'):rage>.1?c1.set('#ff2f4e'):hsl(f.h+20,100,66),.2);
    shieldM.visible=st.shield>0;if(shieldM.visible){shieldM.position.copy(m.g.position);shieldM.scale.setScalar(S0*pop*(m.lord?1.1:1));shieldM.rotation.y+=dt*.6;shieldM.material.opacity=.18+st.hit*.25;}
    if(st.burn&&Math.random()<dt*18){v3.copy(m.g.position);v3.x+=rnd(-.7,.7)*foeS;v3.y+=rnd(-.3,.6)*foeS;v3.z+=.6;burst(v3,'#ff9a3d',1,1.6,.07);}
    if(st.frost&&Math.random()<dt*10){v3.copy(m.g.position);v3.x+=rnd(-.9,.9)*foeS;v3.z+=.5;burst(v3,'#d6f3ff',1,1,.05);}
    if(weak&&Math.random()<dt*5){v3.copy(m.g.position);v3.x+=rnd(-.5,.5)*foeS;v3.z+=.5;burst(v3,hsl(f.h,90,75),1,1.2,.05);}
    ped.position.set(FOEP.x,0,FOEP.z);ped.scale.setScalar(clamp(foeS*1.05,.5,1.25));
  }
  /* sortie d'un boss : vaincu, il se fissure puis éclate ; vainqueur, il salue et s'en va */
  function stepDying(dt){const y=dying,m=y.m;y.t+=dt;const u=clamp(y.t/y.d,0,1),mo=st.motion?1:.35;
    if(y.won){m.g.position.y=y.y+u*u*u*5;moveHands(m,GEST.bye(),1-Math.exp(-14*dt),0);if(m.hands[1])m.hands[1].g.rotation.z+=Math.sin(y.t*18)*.35;m.bd.rotation.x=.25*Math.sin(Math.min(1,u*1.6)*Math.PI);}
    else{m.g.position.x=y.x+rnd(-1,1)*.07*u*mo;m.bd.rotation.x=-.35*u;m.hd.rotation.x=-.5*u;moveHands(m,GEST.worry(),1-Math.exp(-12*dt),.04*u*mo);m.mats.forEach(x=>{x.emissiveIntensity=.3+u*u*1.6;});m.halves.forEach(q=>{q.position.x=q.userData.s*(.1+u*.35);});m.halo.scale.setScalar(1.3+u*2.6);}
    if(u>=1){if(!y.won)boom(m.g.position,y.h,true,false);dropFoe(m);dying=null;}}
  function boom(p,h,b,mini){v3.copy(p);shatter(v3,h,b?30:mini?18:10,b?6:4,b?10:mini?5:1,foeS);burst(v3,[...RAIN,'#ffffff'],b?70:mini?36:18,b?9:6,b?.09:.065);glow(v3,'#ffffff',(b?8:4)*foeS,.32);ring(v3,hsl(h,95,70),(b?9:5)*foeS);wave(b?1:mini?.7:.2);if(b)slots.forEach(g=>{if(g)g.v.y=rnd(1.4,2.4);});}
  function leave(won){const f=foe;if(!f)return;if(dying)dropFoe(dying.m);const p=f.m.g.position;dying={m:f.m,h:f.h,t:0,d:won?.9:.6,won,x:p.x,y:p.y};foe=null;}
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
      g.sv+=(-g.sq*320-g.sv*17)*dt;g.sq=clamp(g.sq+g.sv*dt,-.9,.6);g.grow=Math.min(1,g.grow+dt*6);
      const twin=!!dl&&g.C.l===dl&&!g.C.fog&&!dr,idle=Math.sin(time*2.2+g.ph);let lx=0;
      if(dc&&!dr)lx=clamp((dc.p.x-g.p.x)*.5,-1,1);else lx=clamp((FOEP.x-g.p.x)*.22,-.6,.6);if(M.aura)M.aura.visible=st.aura.has(g.i);
      M.g.position.set(g.p.x,g.p.y+idle*.018+(twin?Math.abs(Math.sin(time*9+g.ph))*.16:0),g.p.z);
      g.spin*=Math.exp(-7*dt);g.rz=lerp(g.rz,clamp(-g.v.x*.045,-.5,.5),.25);g.rx=lerp(g.rx,clamp(g.v.z*.04,-.4,.4),.25);
      M.b.rotation.set(TILT+g.rx,g.spin+lx*.12+idle*.03,g.rz+(twin?Math.sin(time*18+g.ph)*.06:g.C.k==='joker'?Math.sin(time*1.6)*.2:g.C.k==='lock'?0:idle*.02));
      const e=GS*(dr?1.15:1)*back(g.grow)*(g.C.k==='lock'?.95:1);M.g.scale.setScalar(Math.max(.01,e));M.b.scale.set(1+g.sq*.28,1-g.sq*.4,1+g.sq*.16);}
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
    CROWD.forEach((c,i)=>{c.v-=11*dt;c.j+=c.v*dt;if(c.j<0){c.j=0;c.v=st.motion&&Math.random()<dt*.35?rnd(.8,1.6):0;}const sq=1+Math.sin(time*3+c.ph)*.04;o3.position.set(c.x,c.y*stands.scale.y+stands.position.y+c.j,c.z);o3.rotation.set(0,Math.atan2(-c.x,-c.z+1),Math.sin(time*1.6+c.ph)*.09);o3.scale.set(c.s*(2-sq),c.s*sq,c.s);o3.updateMatrix();crowdB.setMatrixAt(i,o3.matrix);});crowdB.instanceMatrix.needsUpdate=true;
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
    merge(m){merges.push(m);if(m.combo>=5&&foe&&foe.m.lord&&time-(foe.wt||0)>6){foe.wt=time;act('worry');}},
    burst(i,h,n){cellPos(i,v3);v3.y=REST+.1;burst(v3,h==null?RAIN:hsl(h,95,68),Math.min(n,24),4,.055);},
    impact(s,big){if(!foe||foe.wait>0)return;foePos(v3).add(s.c3||v2.set(0,0,.5));const c=s.col?colOf(s.col):RAIN;burst(v3,c,big?10:2,3.5,.05);glow(v3,s.col?c:'#ffffff',big?2:.7,.14);foe.kv.z-=.7;foe.kv.x+=rnd(-.6,.6);if(s.crit)foe.sq=.3;if((s.crit||big)&&foe.m.lord&&foe.guardT<=0&&!st.windup){foe.guardT=2.5;act('guard');}},
    block(s){foePos(v3).add(s.c3||v2.set(0,0,.5));glow(v3,'#8fe6ff',1,.18);},
    /* le boss frappe : il se jette en avant (ou se soigne), puis il rit */
    attack(kind){if(!foe)return;act(kind==='heal'?'heal':'strike');if(kind==='heal'){foePos(v3);ring(v3,'#7dffb8',5*foeS);burst(v3,['#7dffb8','#ffffff'],22,3.5,.06);}},
    fled(){if(foe&&foe.m.big)leave(true);},
    kill(type){if(!foe)return;if(foe.m.big){foePos(v3);glow(v3,'#ffffff',4*foeS,.3);leave(false);}else boom(foe.m.g.position,foe.h,false,type==='mini');},
    shield(){foePos(v3);ring(v3,'#8fe6ff',6*foeS);burst(v3,['#8fe6ff','#ffffff'],24,6);},
    party(){wave(1);slots.forEach(g=>{if(g)g.v.y=rnd(1,1.8);});},
    /* état lisible par les tests */
    get dbg(){return {N,slots:slots.map(g=>g&&{key:g.key,x:g.p.x,y:g.p.y,z:g.p.z,vis:g.m.g.visible}),vis:vis.size,meshes:gemsG.children.length,ghosts:ghosts.length,foe:foe&&{key:foe.key,y:foe.m.g.position.y,act:foe.act,hands:foe.m.hands.map(q=>q.p.map(x=>+x.toFixed(2))),crown:foe.m.crown?(foe.crown?'tombée':+foe.m.crown.rotation.z.toFixed(2)):null,hp:foe.hp,wait:foe.wait},leaving:dying?(dying.won?'salue':'éclate'):null,foeS,shards:SH.filter(s=>s.on).length,world:wkey,day,clouds:clouds.visible,sky:'#'+U.top.value.getHexString(),shield:shieldM.visible,calls:R.info.render.calls,tris:R.info.render.triangles,geo:R.info.memory.geometries,tex:R.info.memory.textures,dist:bd};},
    dispose(){canvas.removeEventListener('webglcontextlost',lost);dead=true;scene.traverse(x=>{if(x.geometry)x.geometry.dispose();const m=x.material;if(m)(Array.isArray(m)?m:[m]).forEach(y=>{if(y.map)y.map.dispose();y.dispose();});});scene.environment&&scene.environment.dispose();R.dispose();R.forceContextLoss();}
  };
}
export const version=T.REVISION;
