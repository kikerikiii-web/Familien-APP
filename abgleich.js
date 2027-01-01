'use strict';
/* Verschlüsselter Abgleich zwischen Geräten.
   - Ein geheimer Schlüssel (32 Byte) entsteht auf dem ersten Gerät und wandert nur per QR-Code auf die anderen.
   - Alles wird hier mit AES-GCM verschlüsselt. Im Speicher (Cloud Firestore) liegen nur Zufallsnamen und Zeichensalat.
   - Je Eintrag merkt sich das Gerät den letzten gemeinsamen Stand und führt Änderungen feldweise zusammen. */
{
const enc=new TextEncoder,dec=new TextDecoder;
const b64=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)},un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const url64=u=>b64(u).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),unurl=s=>un64(s.replace(/-/g,'+').replace(/_/g,'/'));
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const gleich=(a,b)=>{if(a===b)return true;if(Array.isArray(a)&&Array.isArray(b))return a.length===b.length&&a.every((x,i)=>gleich(x,b[i]));if(!obj(a)||!obj(b))return false;const k=Object.keys(a);return k.length===Object.keys(b).length&&k.every(x=>x in b&&gleich(a[x],b[x]))};
/* b: letzter gemeinsamer Stand, l: dieses Gerät, r: aus dem Speicher. undefined heißt: gibt es nicht. */
const misch=(b,l,r)=>{if(gleich(l,b))return r;if(gleich(r,b)||gleich(l,r))return l;if(!obj(l)||!obj(r))return l;const o={},B=obj(b)?b:{};for(const k of new Set([...Object.keys(l),...Object.keys(r)])){const v=misch(B[k],l[k],r[k]);if(v!==undefined)o[k]=v}return o};
const mischDok=(b,l,r)=>b!==undefined&&(l===undefined||r===undefined)?undefined:misch(b,l,r);

/* Merkzettel dieses Geräts: Zugang, Lesezeichen, letzter gemeinsamer Stand */
const offen=new Promise((ok,no)=>{const r=indexedDB.open('abgleich',1);r.onupgradeneeded=()=>{r.result.createObjectStore('meta');r.result.createObjectStore('stand')};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=async(s,m,f)=>{const d=await offen;return new Promise((ok,no)=>{const t=d.transaction(s,m),r=f(t.objectStore(s));t.oncomplete=()=>ok(r?.result);t.onerror=t.onabort=()=>no(t.error)})};
const lesenStand=async()=>{const d=await offen;return new Promise((ok,no)=>{const m=new Map,t=d.transaction('stand'),c=t.objectStore('stand').openCursor();c.onsuccess=()=>{const x=c.result;if(x){m.set(x.key,x.value);x.continue()}};t.oncomplete=()=>ok(m);t.onerror=()=>no(t.error)})};

let Z=null;/* {projekt,geheim,name(),zu(),auf(),pfad} */
async function zugang({projekt,geheim}){const roh=await crypto.subtle.importKey('raw',unurl(geheim),'HKDF',false,['deriveBits']),teil=async i=>new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(32),info:enc.encode('familie '+i)},roh,256));
  const f=url64(await teil('ordner')),aes=await crypto.subtle.importKey('raw',await teil('inhalt'),'AES-GCM',false,['encrypt','decrypt']),mac=await crypto.subtle.importKey('raw',await teil('namen'),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const wurzel=`projects/${projekt}/databases/(default)/documents`,name=async k=>url64(new Uint8Array(await crypto.subtle.sign('HMAC',mac,enc.encode(k))));
  return{projekt,geheim,wurzel,eltern:`${wurzel}/f/${f}`,name,
    async zu(k,v){const iv=crypto.getRandomValues(new Uint8Array(12)),n=await name(k),c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(n)},aes,enc.encode(JSON.stringify(v===undefined?{k}:{k,v})))),o=new Uint8Array(12+c.length);o.set(iv);o.set(c,12);return{n,c:b64(o)}},
    async auf(n,c){const u=un64(c);return JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.subarray(0,12),additionalData:enc.encode(n)},aes,u.subarray(12))))}}}

const fehler=(code,m)=>Object.assign(new Error(m||code),{code});
async function ruf(z,weg,body){let r;try{r=await fetch(`${self.ABGLEICH_URL||'https://firestore.googleapis.com'}/v1/${weg}`,{method:'POST',headers:{'content-type':'text/plain'},body:JSON.stringify(body),referrerPolicy:'no-referrer',signal:AbortSignal.timeout?.(30000)})}catch{throw fehler('netz')}
  const j=await r.json().catch(()=>null);if(r.ok)return j;const e=(Array.isArray(j)?j[0]:j)?.error||{},s=e.status;
  throw fehler(s==='FAILED_PRECONDITION'||s==='ALREADY_EXISTS'||s==='ABORTED'?'konflikt':r.status===429?'voll':r.status===403||r.status===401?'gesperrt':r.status===404?'fehlt':'server',e.message)}
/* Neues seit dem Lesezeichen holen */
async function holen(z,ab,f){const alt=ab;for(;;){const nach=!ab?null:ab.n?{values:[{timestampValue:ab.t},{referenceValue:`${z.eltern}/d/${ab.n}`}],before:false}:{values:[{timestampValue:ab.t}],before:true};
    const j=await ruf(z,z.eltern+':runQuery',{structuredQuery:{from:[{collectionId:'d'}],orderBy:[{field:{fieldPath:'t'},direction:'ASCENDING'},{field:{fieldPath:'__name__'},direction:'ASCENDING'}],...nach&&{startAt:nach},limit:100}}),l=j.filter(x=>x.document).map(x=>x.document),o=[];
    for(const d of l){const n=d.name.split('/').pop();try{o.push({...await z.auf(n,d.fields.c.bytesValue),u:d.updateTime})}catch{console.warn('Eintrag nicht lesbar')}}
    if(l.length){const d=l.at(-1);ab={t:d.fields.t.timestampValue,n:d.name.split('/').pop(),da:Date.now()}}
    if(o.length)await f(o);if(l.length<100)return ab||alt}}
/* Schreiben, nur wenn seit unserem Stand niemand anders geschrieben hat */
async function schreiben(z,l){const w=await Promise.all(l.map(async({k,v,u})=>{const{n,c}=await z.zu(k,v);return{update:{name:`${z.eltern}/d/${n}`,fields:{c:{bytesValue:c}}},updateTransforms:[{fieldPath:'t',setToServerValue:'REQUEST_TIME'}],currentDocument:u?{updateTime:u}:{exists:false}}}));
  const j=await ruf(z,z.wurzel+':commit',{writes:w});return j.writeResults.map(x=>x.updateTime||j.commitTime)}

const st={an:false,fehler:'',zuletzt:0,laeuft:false,rest:0},melde=()=>dispatchEvent(new Event('abgleich'));
const vergessen=async()=>{Z=null;self.caches?.delete('zugang').catch(()=>{});await tx('stand','readwrite',o=>o.clear());await tx('meta','readwrite',o=>o.clear());Object.assign(st,{an:false,fehler:'',zuletzt:0});melde()};
const ENDE='ende';
async function runde(){const S=self.speicher;await S.ready;let ab=await tx('meta','readonly',o=>o.get('ab'));const stand=await lesenStand();
  /* Einträge mit fast gleicher Uhrzeit können sich überholen: kurz nach einer Änderung noch einmal etwas früher lesen */
  let start=ab;if(ab&&Date.now()-ab.da<3e5)start={t:new Date(Date.parse(ab.t)-3e4).toISOString()};
  const neu=await holen(Z,start,async l=>{if(l.some(x=>x.k===ENDE))throw fehler('ende');l=l.filter(x=>stand.get(x.k)?.u!==x.u);if(!l.length)return;
    await S.anwenden(l.map(x=>({k:x.k,f:lokal=>x.k.startsWith('foto/')?(x.v?lokal||x.v:undefined):mischDok(stand.get(x.k)?.v,lokal,x.v)})));
    await tx('stand','readwrite',o=>{for(const x of l){const s={u:x.u,v:x.k.startsWith('foto/')?x.v&&1:x.v};stand.set(x.k,s);o.put(s,x.k)}})});
  if(neu&&(neu.t!==ab?.t||neu.n!==ab?.n))await tx('meta','readwrite',o=>o.put(neu,'ab'))
  /* Was ist hier anders als beim letzten gemeinsamen Stand? */
  const lok=await S.alles(),p=[];for(const[k,v]of lok)if(!k.startsWith('foto/')?!gleich(v,stand.get(k)?.v):!stand.get(k)?.v)p.push({k,v,u:stand.get(k)?.u});
  for(const[k,s]of stand)if(k.includes('/')&&s.v!==undefined&&!lok.has(k))p.push({k,v:undefined,u:s.u});
  p.sort((a,b)=>a.k.startsWith('foto/')-b.k.startsWith('foto/'));st.rest=p.length;
  while(p.length){const l=p[0].k.startsWith('foto/')?p.splice(0,1):p.splice(0,Math.min(50,p.findIndex(x=>x.k.startsWith('foto/'))<0?50:p.findIndex(x=>x.k.startsWith('foto/'))));
    if(l[0].k.startsWith('foto/')&&l[0].v!==undefined){l[0].v=await S.foto(l[0].k);if(!l[0].v||l[0].v.b.length>680000)continue}
    const u=await schreiben(Z,l);await tx('stand','readwrite',o=>l.forEach((x,i)=>o.put({u:u[i],v:x.k.startsWith('foto/')?x.v&&1:x.v},x.k)));st.rest=p.length;melde()}}
let lauf=null,nochmal=false;
const sperre=f=>navigator.locks?navigator.locks.request('abgleich',f):f();
function los(){if(!Z)return Promise.resolve();if(lauf){nochmal=true;return lauf}st.laeuft=true;
  lauf=(async()=>{try{for(let i=0;;i++){try{await sperre(runde);break}catch(e){if(e.code!=='konflikt'||i>4)throw e;await new Promise(r=>setTimeout(r,150+Math.random()*400))}}st.fehler='';st.zuletzt=Date.now()}
    catch(e){if(e.code==='ende'){await vergessen();st.fehler='ende'}else{console.warn('Abgleich:',e.code||e);st.fehler=e.code||'server'}}
    st.laeuft=false;lauf=null;melde();if(nochmal){nochmal=false;los()}})();return lauf}
let uhr=0;const bald=()=>{if(!Z)return;clearTimeout(uhr);uhr=setTimeout(los,900)};
setInterval(()=>{if(Z&&!document.hidden&&navigator.onLine!==false&&st.fehler!=='voll')los()},15000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)los()});addEventListener('online',los);

const PROJEKT=/^[a-z][a-z0-9-]{4,40}$/;
self.abgleich={status:st,bald,los,misch:mischDok,
  /* Erstes Gerät: Zugang prüfen, Schlüssel erzeugen, alles hochladen */
  async einrichten(projekt){projekt=String(projekt).trim().toLowerCase();if(!PROJEKT.test(projekt))throw fehler('id');const geheim=url64(crypto.getRandomValues(new Uint8Array(32))),z=await zugang({projekt,geheim});
    await holen(z,null,async()=>{});await schreiben(z,[{k:'start',v:1}]);await tx('stand','readwrite',o=>o.clear());await tx('meta','readwrite',o=>{o.clear();o.put({projekt,geheim},'zugang')});Z=z;st.an=true;await los();if(st.fehler)throw fehler(st.fehler)},
  code:()=>Z?`${Z.geheim}.${Z.projekt}`:'',
  lesen(s){const m=String(s).match(/([\w-]{43})\.([a-z][a-z0-9-]{4,40})\s*$/);return m&&{geheim:m[1],projekt:m[2]}},
  /* Weiteres Gerät: erst alles holen, dann den Inhalt dieses Geräts ersetzen */
  async verbinden(c){const g=this.lesen(c);if(!g)throw fehler('code');const z=await zugang(g),m=new Map;const ab=await holen(z,null,async l=>l.forEach(x=>m.set(x.k,x)));if(m.has(ENDE)||!m.size)throw fehler('leer');
    m.delete('start');const S=self.speicher;await S.ready;await sperre(async()=>{await tx('meta','readwrite',o=>o.clear());await S.ersetzen([...m.values()].filter(x=>x.v!==undefined));await tx('stand','readwrite',o=>{o.clear();for(const x of m.values())o.put({u:x.u,v:x.k.startsWith('foto/')?x.v&&1:x.v},x.k)});await tx('meta','readwrite',o=>{o.put(g,'zugang');o.put(ab,'ab')})});return m.size},
  trennen:()=>sperre(vergessen),
  /* Für alle beenden: gespeicherte Einträge überall löschen. Jedes Gerät behält seine Daten. */
  async beenden(){const z=Z;if(!z)return;await sperre(async()=>{for(;;){const j=await ruf(z,z.eltern+':runQuery',{structuredQuery:{from:[{collectionId:'d'}],select:{fields:[{fieldPath:'__name__'}]},limit:200}}),l=j.filter(x=>x.document).map(x=>x.document.name);if(!l.length)break;await ruf(z,z.wurzel+':commit',{writes:l.map(n=>({delete:n}))})}await schreiben(z,[{k:ENDE,v:1}]);await vergessen()})}};
/* bereit: erst danach steht fest, ob dieses Gerät verbunden ist */
self.abgleich.bereit=(async()=>{const g=await tx('meta','readonly',o=>o.get('zugang'));if(!g)return;Z=await zugang(g);st.an=true;melde();self.speicher.ready.then(los)})().catch(console.warn);
}
