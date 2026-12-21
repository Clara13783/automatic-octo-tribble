// Garde les fichiers de l'appli pour qu'elle s'ouvre même avec un mauvais réseau.
// Les photos et les données du groupe ne sont jamais gardées ici.
const CACHE = 'cinestar-5';
const FICHIERS = ['./', 'style.css', 'app.js', 'pages-souvenirs.js', 'pages-map-missions.js', 'pages-calendrier.js', 'pages-gloire.js','leaflet.js', 'leaflet.css', 'config.js', 'dessins.js', 'supabase.js', 'icones/logo.svg', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copie = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copie))); }
    return r;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? caches.match('./') : Response.error())));
});
