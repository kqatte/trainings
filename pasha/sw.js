const cacheName='andy-pasha-v3';
const files=['nutrition/products/838096359.webp','nutrition/products/2062030679.webp','nutrition/products/646828948.webp','nutrition/products/167653044.webp','nutrition/products/646829007.webp','nutrition/products/1970320313.webp','nutrition/products/819506785.webp','nutrition/products/1491916886.webp','nutrition/products/471235249.webp','nutrition/products/148736804.webp','nutrition/products/918137972.webp','nutrition/products/1906529702.webp','nutrition/products/2446073743.webp','./','index.html','program.js','bridge.js','nutrition/','nutrition/index.html','manifest.webmanifest','apple-touch-icon.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('andy-pasha-')&&k!==cacheName).map(k=>caches.delete(k))))));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||!u.href.startsWith(self.registration.scope)||u.search)return;
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(cacheName).then(c=>c.put(e.request,copy)).catch(()=>{})}return r}).catch(()=>caches.open(cacheName).then(c=>c.match(e.request))));
});
