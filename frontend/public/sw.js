// Menyimpan tampilan dan panduan supaya tetap bisa dibuka tanpa internet.
// Data /api TIDAK pernah disimpan: peringatan lama yang tampak baru itu berbahaya.
const NAMA = "tampilan-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((k) => Promise.all(k.filter((n) => n !== NAMA).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api")) return;
  const kunci = e.request.mode === "navigate" ? "/" : e.request;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const salinan = r.clone(); e.waitUntil(caches.open(NAMA).then((c) => c.put(kunci, salinan))); }
    return r;
  }).catch(async () => (await caches.match(kunci)) ?? Response.error()));
});
