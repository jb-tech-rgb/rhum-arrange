// Permet d'ouvrir l'appli sans réseau. Change VERSION à chaque mise à jour des fichiers.
const VERSION = "rhum-v14";
const FICHIERS = ["./", "index.html", "style.css", "app.js", "macerations.js", "courses.js", "etiquettes.js", "partage.js", "sync.js", "vendor/supabase.js", "data/supabase-config.js", "data/recettes-initiales.js", "data/normalisation.js",
  "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "icons/icon-maskable-512.png", "icons/bandeau.jpg"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Réseau d'abord (pour avoir les mises à jour), cache si hors ligne.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  if (new URL(e.request.url).origin !== location.origin) return;   // Supabase : jamais de cache
  e.respondWith(
    fetch(e.request).then(r => {
      const copie = r.clone();
      caches.open(VERSION).then(c => c.put(e.request, copie));
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
