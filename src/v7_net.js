/* ================= réseau : Supabase (RPC PostgREST) ================= */
const NET={url:'https://atmrbzkcneotleuoapdp.supabase.co',key:'sb_publishable_-sVDz1jOVYi_XezSoDcaCA_PlLsIh8q',on:true};
let clockOff=0,netReady=false,boardCache=null;
const _dateNow=Date.now;
Date.now=()=>_dateNow()+clockOff; // l'heure du jeu suit l'heure serveur (anti-triche horloge)
function devKey(){
  try{let d=JSON.parse(localStorage.getItem('prisme-dev')||'null');if(d&&d.id&&d.s)return d;
    const u8=new Uint8Array(16);crypto.getRandomValues(u8);u8[6]=(u8[6]&0x0f)|0x40;u8[8]=(u8[8]&0x3f)|0x80;const h=[...u8].map(b=>b.toString(16).padStart(2,'0')).join('');
    const s8=new Uint8Array(24);crypto.getRandomValues(s8);
    d={id:`${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`,s:[...s8].map(b=>b.toString(16).padStart(2,'0')).join('')};
    localStorage.setItem('prisme-dev',JSON.stringify(d));return d;}catch(e){return {id:'00000000-0000-4000-8000-000000000000',s:'nostorage'};}
}
const DEV=devKey();
async function rpc(fn,args,ms=8000,keep=false){
  const ctl=new AbortController();const to=setTimeout(()=>ctl.abort(),ms);
  try{const r=await fetch(`${NET.url}/rest/v1/rpc/${fn}`,{method:'POST',headers:{'apikey':NET.key,'Authorization':'Bearer '+NET.key,'Content-Type':'application/json'},body:JSON.stringify(args||{}),signal:ctl.signal,keepalive:keep});
    if(!r.ok){const e=new Error('http'+r.status);e.status=r.status;try{e.body=await r.json();}catch(x){}throw e;}
    return await r.json();}
  finally{clearTimeout(to);}
}
const auth=()=>({p_id:DEV.id,p_secret:DEV.s});
function syncClock(res){if(res&&res.now){clockOff=res.now-_dateNow();}}
/* ================= serveur juge : toute décision passe par la fonction pf-act ================= */
/* Le téléphone simule la partie (plateau, tirs, étincelles) ; le serveur applique les mêmes règles,
   borne ce qui a été simulé et renvoie l'état officiel, qui remplace le nôtre. */
function mergeSave(o){const f=fresh();const m=Object.assign({},f,o);for(const k of ['up','st','settings','run','day','week','login','wp'])m[k]=Object.assign({},f[k],o[k]||{});m.run.tb=Object.assign({},f.run.tb,(o.run||{}).tb||{});return migrate(m);}
/* v12.8 : identifiant de CETTE installation + version serveur dont part la simulation (voir pf_core : stale) */
const INST=(()=>{try{let v=localStorage.getItem('prisme-inst');if(!v){v=Math.random().toString(36).slice(2)+Date.now().toString(36);localStorage.setItem('prisme-inst',v);}return v;}catch(e){return 'x';}})();
function simSnap(){snapBoard();const r=S.run;return {i:INST,b:S.srvAt||0,run:{sparks:r.sparks,stage:r.stage,max:r.max,tb:Object.assign({},r.tb),fled:!!r.fled,cells:r.cells,brate:r.brate||0,srate:r.srate||0,krate:r.krate||0,res:r.res||0},
  st:{merges:S.st.merges,manual:S.st.manual,kills:S.st.kills,bosses:S.st.bosses,jokerUses:S.st.jokerUses,maxCombo:S.st.maxCombo,tuto:S.st.tuto,namePrompted:S.st.namePrompted,hintW:S.st.hintW},
  day:{merges:S.day.merges,kills:S.day.kills,bosses:S.day.bosses,tb:S.day.tb||0,jokers:S.day.jokers,combo:S.day.combo||0},week:{kills:S.week.kills,merges:S.week.merges|0,bosses:S.week.bosses|0},bestiary:S.bestiary,settings:S.settings,league:S.league};}
let srvQ=Promise.resolve(),srvLast=0,srvErr=0,onServer=()=>{};
/* act : capture la simulation AVANT l'application locale, exécute l'action locale (retour immédiat), puis confirme auprès du serveur */
/* v10.4 : actions en attente de réponse. Quand le serveur répond à l'une, son état ne contient pas encore les suivantes :
   on les rejoue par-dessus (actions qui ne touchent que la partie), sinon une quête validée réapparaissait puis disparaissait. */
const REPLAY=new Set(['claim','login','pass_claim','pass_buy','pass_all','shop_gift','week_offer','medal','build','slot','jslot','skin','gemitem','pack','joker','equip','wp','wpreset','restore','rush','purchase','titan_gem']);
let PEND=[];
const pendDrop=e=>{const i=PEND.indexOf(e);if(i>=0)PEND.splice(i,1);};
function pendReplay(){for(const p of PEND)if(p.fn){try{p.fn();}catch(e){}}}
function act(action,payload,localFn){
  const snap=simSnap();let out=true;
  if(localFn){try{out=localFn();}catch(e){out=false;}if(out===false||(typeof out==='string'&&out!=='ok'))return out;}
  const sent=S.run.sparks; /* v11.6 : APRÈS l'action locale. Avant, l'effet de l'action sur les étincelles était compté deux fois
     (une fois par le serveur, une fois dans « ce qui a bougé pendant l'aller-retour ») → étincelles gonflées puis rabotées par le serveur (anomalie). */
  if(!NET.on)return out;
  const ent={action,fn:REPLAY.has(action)&&localFn?localFn:null,res:S.run.res||0};PEND.push(ent);
  srvQ=srvQ.then(()=>actNow(action,payload,snap,sent,1,ent)).catch(()=>null).then(()=>pendDrop(ent));
  return out;
}
const actAsync=(action,payload)=>{const snap=simSnap(),sent=S.run.sparks;const ent={action,fn:null,res:S.run.res||0};PEND.push(ent);const p=srvQ.then(()=>actNow(action,payload,snap,sent,1,ent));srvQ=p.catch(()=>null).then(()=>pendDrop(ent));return p;};
async function actNow(action,payload,snap,sent,retry=1,ent=null){
  if(!NET.on)return null;
  const body={id:DEV.id,secret:DEV.s,action,payload:payload||{},sim:snap,tz:-new Date().getTimezoneOffset(),lang:LANG,name:S.name,demo:true};
  const ev=EVQ.length?EVQ.splice(0,60):null;if(ev)body.ev=ev; /* v12.8 : statistiques jointes à la requête (plus d'appel séparé ni de vérification d'identité en plus) */
  const evBack=()=>{if(ev)EVQ=ev.concat(EVQ).slice(-200);};
  const ctl=new AbortController();const to=setTimeout(()=>ctl.abort(),12000);
  let d=null;
  try{const r=await fetch(`${NET.url}/functions/v1/pf-act`,{method:'POST',headers:{'apikey':NET.key,'Authorization':'Bearer '+NET.key,'Content-Type':'application/json'},body:JSON.stringify(body),signal:ctl.signal,keepalive:action==='sync'&&!!payload&&payload.bye===true});
    if(r.status===409&&retry>0){evBack();await new Promise(z=>setTimeout(z,350));return actNow(action,payload,snap,sent,retry-1,ent);}
    if(r.status===429){evBack();srvLast=_dateNow();return null;} // trop d'appels : on attend la prochaine synchro, sans alarme
    d=await r.json();}
  catch(e){evBack();srvErr++;return null;}
  finally{clearTimeout(to);}
  if(!d||!d.ok){if(!d||d.err!=='rate')evBack();onServer({action,fail:d&&d.err});return d;}
  srvErr=0;srvLast=_dateNow();netReady=true;syncClock({now:d.now});
  applyServer(d,sent,ent?ent.res:null);
  if(ent)pendDrop(ent);{const sp=S.run.sparks;pendReplay();S.run.sparks=sp;} /* les étincelles des actions en attente sont déjà dans « ce qui a bougé » : ne pas les rejouer */
  onServer({action,d});
  return d;
}
/* l'état serveur remplace le nôtre ; on conserve seulement ce qui a bougé pendant l'aller-retour */
function applyServer(d,sent,res0=null){
  setTimeout(()=>{if(S.st&&S.st.tuto>=3&&typeof tutoStep!=='undefined'&&tutoStep>0&&tutoStep<4){tutoStep=0;const h=document.getElementById('hint');if(h)h.hidden=true;}},0); /* v14.1 : joueur confirmé sur un nouvel appareil */
  const st=d.state,prev=S,an=d.anomalies||[];
  if(d.result&&d.result.stale){S=mergeSave(st);if(typeof newRun==='function'&&typeof R!=='undefined'&&R)try{newRun();}catch(e){}return;} /* v12.8 : partie du serveur reprise telle quelle (autre appareil plus à jour) */
  const gained=prev.run.sparks-sent; // v11.6 : peut être négatif (boosters achetés pendant l'aller-retour) ; borné à 0 avant → étincelles dépensées rendues, boosters gratuits
  const m=mergeSave(st);
  m.run.sparks=an.includes('sparks')?st.run.sparks:Math.max(0,st.run.sparks+gained);
  m.run.res=Math.max(0,(st.run.res||0)+(res0==null?0:(prev.run.res||0)-res0)); /* v16.1 : réserve d'absence : même règle que les étincelles */
  if(!an.includes('stage')){m.run.stage=Math.max(st.run.stage,prev.run.stage);m.run.max=Math.max(st.run.max,prev.run.max);m.maxStage=Math.max(st.maxStage,prev.maxStage);m.bestStage=Math.max(st.bestStage,prev.bestStage);}
  m.settings=Object.assign({},m.settings,prev.settings); // préférences locales prioritaires
  m.run.tb=prev.run.tb;m.run.cells=prev.run.cells;m.run.fled=prev.run.fled;m.run.fledAt=prev.run.fledAt;m.run.brate=prev.run.brate;m.run.srate=prev.run.srate;m.run.krate=prev.run.krate;m.run.rate=prev.run.rate;
  for(const k of ['merges','manual','kills','bosses','jokerUses','maxCombo'])m.st[k]=Math.max(m.st[k]|0,prev.st[k]|0);
  for(const k of ['merges','kills','bosses','tb','jokers','combo'])m.day[k]=Math.max(m.day[k]|0,prev.day[k]|0);
  m.week.kills=Math.max(m.week.kills|0,prev.week.kills|0);m.bestiary=Object.assign({},m.bestiary,prev.bestiary);
  S=m;
}
async function netTime(){try{const r=await rpc('pf_time',{},6000);syncClock(r);return true;}catch(e){return false;}}
async function netBoard(){if(!NET.on||!netReady)return null;try{boardCache=await rpc('pf_board',auth());return boardCache;}catch(e){return null;}}
/* guilde : lecture et gestion des membres par RPC (authentifiées par le secret) ; points, création et paliers passent par pf-act */
let guildCache=null,guildAt=0;
async function netGuild(force){if(!NET.on||!netReady)return null;if(!force&&guildCache&&_dateNow()-guildAt<15000)return guildCache;try{guildCache=await rpc('pf_guild',auth());guildAt=_dateNow();return guildCache;}catch(e){return guildCache;}}
const guildErr=e=>(e&&e.body&&e.body.message)||(e&&e.message)||'server';
async function netGuildCall(fn,args){try{const r=await rpc(fn,Object.assign(auth(),args||{}));guildCache=null;return {ok:true,data:r};}catch(e){return {ok:false,err:guildErr(e)};}}
const netGuildList=()=>netGuildCall('pf_guild_list',{p_lang:LANG});
const netGuildJoin=code=>netGuildCall('pf_guild_join',{p_code:code});
const netGuildLeave=()=>netGuildCall('pf_guild_leave',{});
const netGuildKick=id=>netGuildCall('pf_guild_kick',{p_target:id});
const netGuildReport=id=>netGuildCall('pf_guild_report',{p_guild:id}); // v10 : signalement d'un nom de guilde
const netGuildOpen=open=>netGuildCall('pf_guild_open',{p_open:!!open});
/* ================= compte : Google / Apple (Supabase Auth, jeton d'identité) =================
   Le compte sert à une chose : lier la partie de cet appareil et la retrouver ailleurs (nouveau téléphone, réinstallation).
   Le jeu reste jouable sans compte. Aucun mot de passe chez nous, aucun e-mail envoyé : Google / Apple garantissent l'adresse.
   Activation : renseigner OAUTH.google (identifiant client « Web » de Google Cloud) et activer Google dans Supabase Auth. */
const OAUTH={google:'',googleIos:''};
let AUTH=null;try{AUTH=JSON.parse(localStorage.getItem('prisme-auth')||'null');}catch(e){}
function authSave(a){AUTH=a;try{if(a)localStorage.setItem('prisme-auth',JSON.stringify(a));else localStorage.removeItem('prisme-auth');}catch(e){}}
async function authPost(path,body){
  const ctl=new AbortController();const to=setTimeout(()=>ctl.abort(),10000);
  try{const r=await fetch(`${NET.url}/auth/v1/${path}`,{method:'POST',headers:{'apikey':NET.key,'Content-Type':'application/json'},body:JSON.stringify(body),signal:ctl.signal});
    const d=await r.json().catch(()=>({}));
    if(!r.ok){const e=new Error(d.error_code||d.msg||'http'+r.status);e.code=d.error_code||d.error||(r.status===429?'over_request_rate_limit':'server');throw e;}
    return d;}
  finally{clearTimeout(to);}
}
const authKeep=d=>{if(d&&d.access_token){authSave({at:d.access_token,rt:d.refresh_token,exp:_dateNow()+(d.expires_in||3600)*1000,email:(d.user&&d.user.email)||(AUTH&&AUTH.email)||''});return true;}return false;};
const SLogin=()=>window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.SocialLogin;
const capPlatform=()=>{try{return window.Capacitor&&window.Capacitor.getPlatform?window.Capacitor.getPlatform():'web';}catch(e){return 'web';}};
/* fournisseurs proposés sur cet appareil : Google sur Android/iOS (si configuré), Apple sur iOS (exigé par Apple dès qu'on propose Google) */
function authProviders(){const p=capPlatform(),o=[];if(!SLogin())return o;if(OAUTH.google&&(p==='android'||p==='ios'))o.push('google');if(p==='ios')o.push('apple');return o;}
const hexRand=n=>{const u=new Uint8Array(n);crypto.getRandomValues(u);return [...u].map(b=>b.toString(16).padStart(2,'0')).join('');};
async function sha256hex(s){const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('');}
let slReady=false;
async function authWith(provider){
  const sl=SLogin();if(!sl||!authProviders().includes(provider)){const e=new Error('unavailable');e.code='unavailable';throw e;}
  if(!slReady){const cfg={};if(OAUTH.google)cfg.google={webClientId:OAUTH.google,iOSClientId:OAUTH.googleIos||undefined,iOSServerClientId:OAUTH.google};if(capPlatform()==='ios')cfg.apple={};await sl.initialize(cfg);slReady=true;}
  const raw=hexRand(16),hashed=await sha256hex(raw); // Google/Apple signent le hash ; Supabase vérifie avec la valeur brute
  let res;try{res=await sl.login({provider,options:provider==='google'?{scopes:['email','profile'],nonce:hashed}:{scopes:['email'],nonce:hashed}});}
  catch(x){const e=new Error('cancel');e.code='cancel';throw e;}
  const tok=res&&res.result&&res.result.idToken;if(!tok){const e=new Error('cancel');e.code='cancel';throw e;}
  const d=await authPost('token?grant_type=id_token',{provider,id_token:tok,nonce:raw});authKeep(d);return d;
}
async function authToken(){if(!AUTH)return null;if(_dateNow()<AUTH.exp-60e3)return AUTH.at;try{const d=await authPost('token?grant_type=refresh_token',{refresh_token:AUTH.rt});authKeep(d);return AUTH.at;}catch(e){if(e.code!=='server')authSave(null);return null;}}
const authLogout=()=>{authSave(null);try{const sl=SLogin();if(sl&&slReady)sl.logout({provider:'google'}).catch(()=>{});}catch(e){}};
const authEmail=()=>AUTH&&AUTH.email||'';
async function rpcAuth(fn,args){const tok=await authToken();if(!tok){const e=new Error('login');e.code='login';throw e;}
  const r=await fetch(`${NET.url}/rest/v1/rpc/${fn}`,{method:'POST',headers:{'apikey':NET.key,'Authorization':'Bearer '+tok,'Content-Type':'application/json'},body:JSON.stringify(args||{})});
  const d=await r.json().catch(()=>({}));if(!r.ok){const e=new Error(d.message||'http'+r.status);e.code=d.message||'server';throw e;}return d;}
const netLink=()=>rpcAuth('pf_link_account',auth());
const netAccount=()=>rpcAuth('pf_account',auth());
const netRecover=()=>rpcAuth('pf_recover',{});
/* adopter une identité (récupération de compte ou code de transfert) : la partie de cet appareil est remplacée */
function adoptIdentity(d){try{localStorage.setItem('prisme-dev',JSON.stringify({id:d.id,s:d.s||d.secret}));localStorage.removeItem(KEY);}catch(e){}location.reload();}
/* mesure : les événements sont mis en file et envoyés par paquets (synchro, mise en arrière-plan, ou 40 en attente) */
let EVQ=[];
function track(name,props){if(!NET.on||(S&&S.settings&&S.settings.stats===false))return;EVQ.push({n:String(name).slice(0,40),p:props||{},t:_dateNow()});if(EVQ.length>200)EVQ.splice(0,EVQ.length-200);}
function flushEv(){return null;} /* v12.8 : les statistiques partent avec la prochaine requête au serveur (synchro, action, mise en arrière-plan) */
function idHue(id){let h=0;for(const c of String(id))h=(h*31+c.charCodeAt(0))>>>0;return h%360;}
/* code de transfert : identité appareil encodée (PF1-<base32 id+secret>) pour retrouver sa partie sur un autre appareil */
const B32='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function b32enc(bytes){let bits=0,v=0,o='';for(const b of bytes){v=(v<<8)|b;bits+=8;while(bits>=5){o+=B32[(v>>>(bits-5))&31];bits-=5;}}if(bits>0)o+=B32[(v<<(5-bits))&31];return o;}
function b32dec(s){let bits=0,v=0;const o=[];for(const ch of s){const i=B32.indexOf(ch);if(i<0)return null;v=(v<<5)|i;bits+=5;if(bits>=8){o.push((v>>>(bits-8))&255);bits-=8;}}return o;}
const hex2b=h=>h.match(/.{2}/g).map(x=>parseInt(x,16));
function xferCode(){const raw=hex2b(DEV.id.replace(/-/g,'')).concat(hex2b(DEV.s));let sum=0;for(const b of raw)sum=(sum+b)&255;const s=b32enc(raw.concat([sum]));return 'PF1-'+s.match(/.{1,6}/g).join('-');}
function xferParse(txt){const s=String(txt||'').toUpperCase().replace(/[^A-Z0-9]/g,'').replace(/^PF1/,'').replace(/O/g,'0').replace(/I/g,'1');const b=b32dec(s);if(!b||b.length<41)return null;const raw=b.slice(0,40),sum=b[40];let c=0;for(const x of raw)c=(c+x)&255;if(c!==sum)return null;const hx=a=>a.map(x=>x.toString(16).padStart(2,'0')).join('');const h=hx(raw.slice(0,16));return {id:`${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`,s:hx(raw.slice(16,40))};}
