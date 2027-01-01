'use strict';
/* Eigenständige Fassung: Speicher und Fotos liegen nur auf diesem Gerät (IndexedDB). */
{
self.eigenstaendig=true;
/* iPhone und iPad ohne Manifest: Nur so merkt sich das Symbol die angezeigte Adresse statt der festen Startseite */
if(!/iPhone|iPad|iPod/.test(navigator.userAgent)&&!(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)){const l=document.createElement('link');l.rel='manifest';l.href='manifest.webmanifest';document.head.append(l)}
/* In der App-Store-Fassung übernimmt die App das Sichern von Dateien */
const nativ=self.webkit?.messageHandlers?.sichern;self.alsApp=!!nativ;
const open=new Promise((ok,no)=>{const r=indexedDB.open('familienkalender',1);r.onupgradeneeded=()=>{r.result.createObjectStore('docs');r.result.createObjectStore('fotos')};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=async(store,mode,fn)=>{const d=await open;return new Promise((ok,no)=>{const t=d.transaction(store,mode),r=fn(t.objectStore(store));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error?.name==='QuotaExceededError'?{code:'quota_exceeded'}:t.error)})};
const all=async s=>{const[k,v]=await Promise.all([tx(s,'readonly',o=>o.getAllKeys()),tx(s,'readonly',o=>o.getAll())]);return k.map((x,i)=>[x,v[i]])};
const docs={},subs={},urls={};
self.fotoUrl=id=>urls[id]||'';
const show=(id,f)=>urls[id]=URL.createObjectURL(new Blob([f.daten],{type:f.typ}));
const ready=(async()=>{for(const[k,v]of await all('docs')){const[c,i]=k.split('/');(docs[c]??={})[i]=v}for(const[k,v]of await all('fotos'))show(k,v);navigator.storage?.persist?.().catch(()=>{})})();
const fire=c=>{const q={docs:Object.entries(docs[c]||{}).map(([id,d])=>({id,exists:true,data:()=>d})),metadata:{fromCache:false}};(subs[c]||[]).forEach(f=>f(q))};
const deep=(a,b)=>{const o={...a};for(const k in b)o[k]=b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])?deep(o[k]&&typeof o[k]==='object'?o[k]:{},b[k]):b[k];return o};
/* Mehrere Fenster derselben App halten sich gegenseitig aktuell, der Abgleich hört auf dieselbe Meldung */
const kanal=self.BroadcastChannel?new BroadcastChannel('familie'):null,sag=()=>{kanal?.postMessage(1);self.abgleich?.bald()};
const auffrischen=async()=>{await ready;const n={},da=new Set((await all('docs')).map(([k,v])=>{const[c,i]=k.split('/');(n[c]??={})[i]=v;return c}));for(const c of new Set([...da,...Object.keys(docs)]))if(JSON.stringify(n[c]||{})!==JSON.stringify(docs[c]||{})){docs[c]=n[c]||{};fire(c)}for(const k of await tx('fotos','readonly',o=>o.getAllKeys()))if(!urls[k])show(k,await tx('fotos','readonly',o=>o.get(k)))};
if(kanal)kanal.onmessage=()=>auffrischen().catch(console.warn);document.addEventListener('visibilitychange',()=>{if(!document.hidden)auffrischen().catch(console.warn)});
/* Lesen, ändern und schreiben in einem Zug, damit nichts dazwischenkommt */
const aendern=async(s,l)=>{const d=await open,aus=[];await new Promise((ok,no)=>{const t=d.transaction(s,'readwrite'),o=t.objectStore(s);t.oncomplete=ok;t.onerror=t.onabort=()=>no(t.error?.name==='QuotaExceededError'?{code:'quota_exceeded'}:t.error);for(const{k,f}of l){const g=o.get(k);g.onsuccess=()=>{const v=f(g.result);aus.push([k,v]);if(v===undefined)o.delete(k);else if(v!==g.result)o.put(v,k)}}});return aus};
const db={collection:c=>({onSnapshot(f){(subs[c]??=[]).push(f);queueMicrotask(()=>fire(c))}}),
  doc:k=>{const[c,i]=k.split('/'),fertig=d=>{if(d===undefined){if(docs[c])delete docs[c][i]}else(docs[c]??={})[i]=d;fire(c);sag()};
    return{async set(d){await tx('docs','readwrite',o=>o.put(d,k));fertig(d)},async update(d){if(!docs[c]?.[i])throw{code:'invalid_argument'};const[[,v]]=await aendern('docs',[{k,f:a=>deep(a||docs[c][i],d)}]);fertig(v)},async delete(){await tx('docs','readwrite',o=>o.delete(k));fertig()}}}};
const b64ab=u=>{u=new Uint8Array(u);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)},ab64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0)).buffer;
/* Schnittstelle für den Abgleich. Schlüssel: Sammlung/Eintrag oder foto/Kennung */
self.speicher={ready,
  async alles(){const m=new Map(await all('docs'));for(const k of await tx('fotos','readonly',o=>o.getAllKeys()))m.set('foto/'+k,1);return m},
  async foto(k){const f=await tx('fotos','readonly',o=>o.get(k.slice(5)));return f&&{t:f.typ,b:b64ab(f.daten)}},
  async anwenden(l){const fo=l.filter(x=>x.k.startsWith('foto/')),d=l.filter(x=>!x.k.startsWith('foto/')&&x.k.includes('/')),neu=new Set;
    if(fo.length)for(const[k,v]of await aendern('fotos',fo.map(x=>({k:x.k.slice(5),f:a=>{const v=x.f(a);return v===undefined?v:v===a?a:{typ:v.t,daten:ab64(v.b)}}}))))if(v===undefined){if(urls[k])URL.revokeObjectURL(urls[k]);delete urls[k]}else if(!urls[k]){show(k,v);neu.add('members').add('settings')}
    if(d.length)for(const[k,v]of await aendern('docs',d)){const[c,i]=k.split('/');if(v===undefined){if(docs[c]&&i in docs[c]){delete docs[c][i];neu.add(c)}}else if(JSON.stringify(docs[c]?.[i])!==JSON.stringify(v)){(docs[c]??={})[i]=v;neu.add(c)}}
    neu.forEach(fire);if(neu.size)kanal?.postMessage(1)},
  async ersetzen(l){const d=await open;await new Promise((ok,no)=>{const t=d.transaction(['docs','fotos'],'readwrite'),D=t.objectStore('docs'),F=t.objectStore('fotos');D.clear();F.clear();for(const{k,v}of l)if(k.startsWith('foto/'))F.put({typ:v.t,daten:ab64(v.b)},k.slice(5));else if(k.includes('/'))D.put(v,k);t.oncomplete=ok;t.onerror=t.onabort=()=>no(t.error)})}};
const assets={async upload(b){const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join(''),f={typ:b.type,daten:await b.arrayBuffer()};await tx('fotos','readwrite',o=>o.put(f,id));show(id,f);sag();return{id}},
  async delete(id){await tx('fotos','readwrite',o=>o.delete(id));if(urls[id])URL.revokeObjectURL(urls[id]);delete urls[id];sag()}};
const typ={ics:'text/calendar',json:'application/json',png:'image/png'};
const b64=b=>new Promise((ok,no)=>{const f=new FileReader;f.onload=()=>ok(f.result.slice(f.result.indexOf(',')+1));f.onerror=no;f.readAsDataURL(b)});
const downloads={async save({filename,data}){if(nativ){if(!await nativ.postMessage({name:filename,daten:await b64(new Blob([data]))}))throw{code:'declined'};return{status:'saved'}}
  const type=typ[filename.split('.').pop()]||'application/octet-stream',file=new File([data],filename,{type});
  if(navigator.maxTouchPoints>0&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]});return{status:'saved'}}catch(e){if(e.name==='AbortError')throw{code:'declined'}}}
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);return{status:'saved'}}};
self.claude={use:async n=>{try{await ready}catch(e){console.warn(e);return null}return{db,assets,downloads}[n]||null}};
if('serviceWorker'in navigator&&location.protocol==='https:'||location.hostname==='localhost')navigator.serviceWorker?.register('sw.js').catch(console.warn);
}
