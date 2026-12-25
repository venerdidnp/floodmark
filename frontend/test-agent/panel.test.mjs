import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { selectTopRouter } from "../public/runtime/engine.js";
import { pasang } from "../public/site.js";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");

test("panel Tanya ada di luar #root, tertutup dulu, dengan semua tempat yang dicari runtime", () => {
  assert.match(html, /<div id="root"><\/div>/);
  assert.match(html, /<section id="assistant"[^>]* hidden>/);
  assert.equal(html.match(/id="agent-app"/g).length, 1);
  assert.deepEqual([...html.matchAll(/data-ns-slot="(\w+)"/g)].map((m) => m[1]).sort(), ["agents", "chat", "header", "settings"]);
  assert.match(html, /<script type="module" src="\/site\.js">/);
  assert.ok(html.indexOf('data-ns-slot="chat"') < html.indexOf('data-ns-slot="settings"'), "pengaturan AI di bawah obrolan");
});

test("panel menjelaskan ke mana pesan dikirim dan bahwa ini bukan layanan darurat, dalam dua bahasa", () => {
  for (const teks of ["dikirim ke Groq lewat server floodmark", "bisa disimpan Groq sampai 30 hari untuk menjaga layanannya. Jangan tulis data pribadi", "bukan layanan darurat", "Groq may keep them for up to 30 days to protect its service. Do not write personal data", "not an emergency service"]) assert.ok(html.includes(teks), teks);
  assert.equal(html.match(/href="tel:112"/g).length, 2);
});

test("pengunjung tanpa kunci memakai AI bawaan, dan kunci pengunjung tidak pernah dipasangkan dengan server floodmark", async () => {
  const manifest = JSON.parse(await readFile(new URL("../public/agent-manifest.json", import.meta.url), "utf8")), { llm_router: r } = manifest;
  assert.deepEqual([r.base_url, r.publisher_funded, r.mock, r.byok_router], ["/api/ai/v1", true, false, "https://api.otari.ai/api/v1"]);
  assert.deepEqual(selectTopRouter(manifest, "", ""), { baseUrl: "/api/ai/v1", mock: false, publisherFunded: true, upgradedToByok: false });
  for (const tersimpan of ["", "/api/ai/v1"]) assert.deepEqual(selectTopRouter(manifest, tersimpan, "kunci-pengunjung"), { baseUrl: r.byok_router, mock: false, publisherFunded: false, upgradedToByok: true });
  assert.equal(selectTopRouter(manifest, "https://api.groq.com/openai/v1", "kunci-pengunjung").baseUrl, "https://api.groq.com/openai/v1");
});

test("runtime yang gagal dimuat hanya mengubah tulisan di panel", async (t) => {
  t.mock.method(console, "error", () => {});
  const status = { textContent: "" };
  globalThis.document = { getElementById: (id) => (id === "assistant-status" ? status : null), querySelector: () => null };
  t.after(() => { delete globalThis.document; });
  await pasang();
  assert.match(status.textContent, /gagal dimuat.*could not load/s);
});
