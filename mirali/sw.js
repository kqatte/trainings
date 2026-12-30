const C = 'andy-mirali-food1';
const FILES = ['../pasha/tabs.css','nutrition/','nutrition/index.html','../sync.js', './', 'index.html', 'program.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('andy-mirali-') && x !== C).map(x => caches.delete(x))))));
self.addEventListener('fetch', e => { if(e.request.method!=='GET'||!e.request.url.startsWith(self.location.origin+'/'))return; e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request))); });
