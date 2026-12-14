// Permet d'ouvrir l'appli sans réseau. Change VERSION à chaque mise à jour des fichiers.
const VERSION = "rhum-v17";
const FICHIERS = ["./", "index.html", "style.css", "app.js", "macerations.js", "courses.js", "etiquettes.js", "partage.js", "sync.js", "notifications.js", "stats.js", "ia.js", "vendor/supabase.js", "data/supabase-config.js", "data/recettes-initiales.js", "data/normalisation.js",
  "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "icons/icon-maskable-512.png", "icons/bandeau.png", "icons/badge-96.png", "icons/papier.jpg", "icons/papier-fonce.jpg", "icons/papier-clair.jpg"];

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

// Notifications envoyées chaque matin par la tâche GitHub
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || "Les arrangés de JB", {
    body: d.body || "Un bocal a besoin de toi", icon: "icons/icon-192.png", badge: "icons/badge-96.png",
    tag: d.tag || "rappels", data: { url: d.url || "./#/bocaux" }
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "./#/bocaux", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => x.url.startsWith(self.registration.scope));
    if (c) { c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
