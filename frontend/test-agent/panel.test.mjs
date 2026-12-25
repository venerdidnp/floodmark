import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { selectTopRouter } from "../public/runtime/engine.js";
import { hapusKunci, namaAi, pasang } from "../public/site.js";
import * as byok from "../public/runtime/byok.js";
import { InUseLine } from "../public/runtime/in-use-line.js";
import { API_KEY_PROVIDERS } from "../public/runtime/ui.js";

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
  for (const teks of ["dikirim ke Google atau Groq lewat server floodmark, dan bisa disimpan di sana", "Google bisa memakainya untuk mengembangkan produknya. Jangan tulis data pribadi", "bukan layanan darurat", "Chats go to Google or Groq", "Google may use them to improve its products. Do not write personal data", "not an emergency service"]) assert.ok(html.includes(teks), teks);
  assert.equal(html.match(/href="tel:112"/g).length, 2);
});

test("pengunjung tanpa kunci memakai AI bawaan, dan kunci pengunjung tidak pernah dipasangkan dengan server floodmark", async () => {
  const manifest = JSON.parse(await readFile(new URL("../public/agent-manifest.json", import.meta.url), "utf8")), { llm_router: r } = manifest;
  assert.deepEqual([r.base_url, r.publisher_funded, r.mock, r.byok_router], ["/api/ai/v1", true, false, "https://api.otari.ai/api/v1"]);
  assert.deepEqual(selectTopRouter(manifest, "", ""), { baseUrl: "/api/ai/v1", mock: false, publisherFunded: true, upgradedToByok: false });
  for (const tersimpan of ["", "/api/ai/v1"]) assert.deepEqual(selectTopRouter(manifest, tersimpan, "kunci-pengunjung"), { baseUrl: r.byok_router, mock: false, publisherFunded: false, upgradedToByok: true });
  assert.equal(selectTopRouter(manifest, "https://api.groq.com/openai/v1", "kunci-pengunjung").baseUrl, "https://api.groq.com/openai/v1");
});

test("baris AI aktif menyebut AI yang benar-benar dipakai", () => {
  const nama = (alamat) => InUseLine.providerLabel(alamat, API_KEY_PROVIDERS), engine = (baseUrl, byokKey) => ({ publisherFundedLLM: false, byokKey, top: { llm: { baseUrl } } });
  assert.deepEqual(namaAi({ publisherFundedLLM: true }, nama), ["bawaan floodmark", "floodmark's built-in AI"]);
  assert.deepEqual(namaAi(engine("https://api.groq.com/openai/v1", "k"), nama), ["Groq, kuncimu sendiri", "Groq, your own key"]);
  assert.equal(namaAi(engine("https://ai.contoh.example/v1", "k"), nama)[0], "ai.contoh.example, kuncimu sendiri");
  for (const k of ["", "demo"]) assert.match(namaAi(engine("https://api.groq.com/openai/v1", k), nama)[0], /^belum ada/);
  assert.ok(html.indexOf('id="ai-aktif"') < html.indexOf('data-ns-slot="chat"'), "di atas obrolan");
  assert.match(html, /<button type="button" id="ai-bawaan" hidden>Pakai AI bawaan<\/button>/);
});

test("Pakai AI bawaan menghapus semua kunci di browser, termasuk yang tersisa di tab", (t) => {
  const gudang = () => { const isi = new Map(); return { isi, getItem: (k) => isi.get(k) ?? null, setItem: (k, v) => isi.set(k, String(v)), removeItem: (k) => isi.delete(k) }; };
  const lokal = gudang(), tab = gudang(), asli = ["localStorage", "sessionStorage"].map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  Object.defineProperty(globalThis, "localStorage", { value: lokal, configurable: true }); Object.defineProperty(globalThis, "sessionStorage", { value: tab, configurable: true });
  t.after(() => { for (const [n, d] of asli) if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; });
  for (const router of ["https://api.groq.com/openai/v1", "https://api.openai.com/v1"]) byok.upsertByokProfile({ key: `kunci-${router}`, router });
  byok.saveTabByokSetup({ key: "kunci-tab", router: "https://api.groq.com/openai/v1" });
  assert.match(JSON.stringify([...lokal.isi, ...tab.isi]), /kunci-/);
  assert.equal(hapusKunci(byok), true);
  assert.doesNotMatch(JSON.stringify([...lokal.isi, ...tab.isi]), /kunci-/);
  tab.setItem("nsweb-byok-key", "kunci-lepas"); assert.equal(hapusKunci(byok), true); assert.equal(tab.isi.size, 0);
  // Browser yang menolak menghapus harus ketahuan, bukan dianggap selesai.
  byok.upsertByokProfile({ key: "kunci-x", router: "" }); lokal.setItem = () => { throw new Error("ditolak"); };
  assert.equal(hapusKunci(byok), false);
});

test("runtime yang gagal dimuat hanya mengubah tulisan di panel", async (t) => {
  t.mock.method(console, "error", () => {});
  const status = { textContent: "" };
  globalThis.document = { getElementById: (id) => (id === "assistant-status" ? status : null), querySelector: () => null };
  t.after(() => { delete globalThis.document; });
  await pasang();
  assert.match(status.textContent, /gagal dimuat.*could not load/s);
});
