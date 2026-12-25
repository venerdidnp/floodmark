// Menjalankan sw.js yang sebenarnya di luar browser, dengan cache dan jaringan tiruan.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const ASAL = "https://floodmark.example";
const kode = await readFile(new URL("../public/sw.js", import.meta.url), "utf8");

function pasang() {
  const dengar = {}, isi = new Map(), jaringan = { putus: false };
  const kunci = (k) => (typeof k === "string" ? new URL(k, ASAL).href : k.url);
  const cache = { put: async (k, r) => { isi.set(kunci(k), await r.text()); } };
  const caches = { open: async () => cache, keys: async () => [], match: async (k) => (isi.has(kunci(k)) ? new Response(isi.get(kunci(k))) : undefined) };
  const fetch = async (r) => { if (jaringan.putus) throw new TypeError("putus"); return new Response(`isi ${new URL(r.url).pathname}`); };
  vm.runInNewContext(kode, { self: { addEventListener: (n, f) => { dengar[n] = f; }, skipWaiting() {}, clients: { claim() {} } }, location: new URL(ASAL), caches, fetch, URL, Response });
  const buka = async (jalur, mode = "no-cors", method = "GET") => {
    const tunggu = []; let jawab = null;
    dengar.fetch({ request: { url: new URL(jalur, ASAL).href, mode, method }, respondWith: (j) => { jawab = j; }, waitUntil: (j) => tunggu.push(j) });
    if (!jawab) return "dilewati";
    const r = await jawab; await Promise.all(tunggu);
    return r.type === "error" ? "gagal" : r.text();
  };
  return { isi, jaringan, buka };
}

test("Beranda offline tetap Beranda setelah bridge pernah dibuka", async () => {
  const { isi, jaringan, buka } = pasang();
  await buka("/", "navigate");
  assert.equal(await buka("/bridge/action-bridge.html", "navigate"), "dilewati");
  await buka("/halaman-lain", "navigate");
  assert.deepEqual([...isi.keys()], [`${ASAL}/`]);
  jaringan.putus = true;
  assert.equal(await buka("/", "navigate"), "isi /");
  assert.equal(await buka("/halaman-lain", "navigate"), "isi /");
});
test("file agent dan /api tidak pernah disimpan, tampilan tetap disimpan", async () => {
  const { isi, buka } = pasang();
  for (const j of ["/api/status/35.15.06.2010", "/runtime/index.js", "/bridge/bridge-actions.js", "/agent/data.js", "/.well-known/nsdeploy.json", "/site.js", "/site-actions.js", "/agent-manifest.json", "/agent-mcp.json", "/links.json", "/floodmark.network.json", "/floodmark.hocon"]) assert.equal(await buka(j), "dilewati", j);
  assert.equal(await buka("/assets/index-abc.js"), "isi /assets/index-abc.js");
  assert.deepEqual([...isi.keys()], [`${ASAL}/assets/index-abc.js`]);
});
