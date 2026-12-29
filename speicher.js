'use strict';
/* Eigenständige Fassung: Speicher und Fotos liegen nur auf diesem Gerät (IndexedDB). */
{
self.eigenstaendig=true;
const open=new Promise((ok,no)=>{const r=indexedDB.open('familienkalender',1);r.onupgradeneeded=()=>{r.result.createObjectStore('docs');r.result.createObjectStore('fotos')};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=async(store,mode,fn)=>{const d=await open;return new Promise((ok,no)=>{const t=d.transaction(store,mode),r=fn(t.objectStore(store));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error?.name==='QuotaExceededError'?{code:'quota_exceeded'}:t.error)})};
const all=async s=>{const[k,v]=await Promise.all([tx(s,'readonly',o=>o.getAllKeys()),tx(s,'readonly',o=>o.getAll())]);return k.map((x,i)=>[x,v[i]])};
const docs={},subs={},urls={};
self.fotoUrl=id=>urls[id]||'';
const show=(id,f)=>urls[id]=URL.createObjectURL(new Blob([f.daten],{type:f.typ}));
const ready=(async()=>{for(const[k,v]of await all('docs')){const[c,i]=k.split('/');(docs[c]??={})[i]=v}for(const[k,v]of await all('fotos'))show(k,v);navigator.storage?.persist?.().catch(()=>{})})();
const fire=c=>{const q={docs:Object.entries(docs[c]||{}).map(([id,d])=>({id,exists:true,data:()=>d})),metadata:{fromCache:false}};(subs[c]||[]).forEach(f=>f(q))};
const deep=(a,b)=>{const o={...a};for(const k in b)o[k]=b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])?deep(o[k]&&typeof o[k]==='object'?o[k]:{},b[k]):b[k];return o};
const db={collection:c=>({onSnapshot(f){(subs[c]??=[]).push(f);queueMicrotask(()=>fire(c))}}),
  doc:k=>{const[c,i]=k.split('/'),set=async d=>{await tx('docs','readwrite',o=>o.put(d,k));(docs[c]??={})[i]=d;fire(c)};
    return{set,async update(d){if(!docs[c]?.[i])throw{code:'invalid_argument'};await set(deep(docs[c][i],d))},async delete(){await tx('docs','readwrite',o=>o.delete(k));if(docs[c])delete docs[c][i];fire(c)}}}};
const assets={async upload(b){const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join(''),f={typ:b.type,daten:await b.arrayBuffer()};await tx('fotos','readwrite',o=>o.put(f,id));show(id,f);return{id}},
  async delete(id){await tx('fotos','readwrite',o=>o.delete(id));if(urls[id])URL.revokeObjectURL(urls[id]);delete urls[id]}};
const typ={ics:'text/calendar',json:'application/json',png:'image/png'};
const downloads={async save({filename,data}){const type=typ[filename.split('.').pop()]||'application/octet-stream',file=new File([data],filename,{type});
  if(navigator.maxTouchPoints>0&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]});return{status:'saved'}}catch(e){if(e.name==='AbortError')throw{code:'declined'}}}
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);return{status:'saved'}}};
self.claude={use:async n=>{try{await ready}catch(e){console.warn(e);return null}return{db,assets,downloads}[n]||null}};
if('serviceWorker'in navigator&&location.protocol==='https:'||location.hostname==='localhost')navigator.serviceWorker?.register('sw.js').catch(console.warn);
}
