/* Immer beim Server nach der neuesten Fassung fragen, ohne Verbindung aus dem Speicher */
const C='familie-2',F=['./','index.html','app.css','data.js','speicher.js','abgleich.js','app.js','logo.png','icon-180.png','manifest.webmanifest','einkauf.html','qr.js'];
addEventListener('install',e=>{skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))))});
addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('familie-')&&k!==C)await caches.delete(k);await clients.claim()})()));
addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(registration.scope))return;
  e.respondWith((async()=>{const c=await caches.open(C),old=await c.match(e.request,{ignoreSearch:true});
    const net=fetch(u.href,{cache:'no-cache'}).then(r=>{if(r.ok&&!r.redirected)e.waitUntil(c.put(e.request,r.clone()));return r});
    if(!old)return net;net.catch(()=>{});
    return Promise.race([net.then(r=>r.ok?r:old,()=>old),new Promise(r=>setTimeout(()=>r(old),4000))])})())});
