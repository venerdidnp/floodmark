// Menyimpan tampilan dan panduan supaya tetap bisa dibuka tanpa internet.
// Data /api TIDAK pernah disimpan: peringatan lama yang tampak baru itu berbahaya.
const NAMA = "tampilan-v2";
// Agent selalu butuh internet, dan bridge/ dibuka lewat iframe yang juga dihitung "navigate".
const AGENT = /^\/((bridge|runtime|agent|\.well-known)\/|(site|site-actions)\.js$|(agent-manifest|agent-mcp|links|floodmark\.network)\.json$|floodmark\.hocon$)/;
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((k) => Promise.all(k.filter((n) => n !== NAMA).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api") || AGENT.test(url.pathname)) return;
  // Halaman lain boleh memakai Beranda saat offline, tapi hanya "/" sendiri yang boleh mengisinya.
  const buka = e.request.mode === "navigate", kunci = buka ? "/" : e.request;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok && (!buka || url.pathname === "/")) { const salinan = r.clone(); e.waitUntil(caches.open(NAMA).then((c) => c.put(kunci, salinan))); }
    return r;
  }).catch(async () => (await caches.match(kunci)) ?? Response.error()));
});
