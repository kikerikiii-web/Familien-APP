/* Offline: zuerst aus dem Netz, ohne Verbindung aus dem Speicher */
const C='familie-1',F=['./','index.html','app.css','data.js','speicher.js','app.js','logo.png','icon-180.png','manifest.webmanifest'];
addEventListener('install',e=>{skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F)))});
addEventListener('activate',e=>e.waitUntil(clients.claim()));
addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(registration.scope))return;
  e.respondWith((async()=>{const c=await caches.open(C),old=await c.match(e.request,{ignoreSearch:true});
    const net=fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r});
    if(!old)return net;return Promise.race([net.catch(()=>old),new Promise(r=>setTimeout(()=>r(old),2500))])})())});
