const CACHE='study-cfac731a99-lca3';
const ASSETS=['./','./index.html','./manifest.json','./icon-192.png','./icon-512.png','./linux-academy/index.html','./linux-academy/style.css','./linux-academy/app.js','./linux-academy/engine.js','./linux-academy/awk.js','./linux-academy/vi.js','./linux-academy/hash.js','./linux-academy/missions.js','./linux-academy/manifest.json','./linux-academy/sw.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(res=>{const cp=res.clone();caches.open(CACHE).then(c=>c.put(e.request,cp));return res}).catch(()=>caches.match('./index.html'))))});
