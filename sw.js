const V='expenses-v61';
const CORE=['./','index.html','styles.css','app.js','translations.js','releases.js','manifest.webmanifest','icon-192.png','icon-512.png'];
const OPT=['config.js','logo.png'];
const LIBS=['https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js','https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js','https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js','https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(async c=>{await Promise.all(CORE.map(u=>c.add(new Request(u,{cache:'reload'}))));await Promise.allSettled([...OPT.map(u=>c.add(new Request(u,{cache:'reload'}))),...LIBS.map(u=>c.add(new Request(u,{mode:'cors'})))])}).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;
 const put=res=>{if(res&&(res.ok||res.type==='opaque')){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}return res};
 if(r.mode==='navigate'){e.respondWith(fetch(r).then(put).catch(()=>caches.match('index.html')));return}
 const u=new URL(r.url);
 if(u.origin===location.origin&&/\/(config\.js|logo\.png|app\.js|styles\.css|translations\.js|releases\.js)$/.test(u.pathname)){e.respondWith(fetch(r,{cache:'no-cache'}).then(put).catch(()=>caches.match(r,{ignoreSearch:true})));return}
 e.respondWith(caches.match(r,{ignoreSearch:true}).then(h=>h||fetch(r).then(put)))});
