import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { pasang } from "../public/site.js";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");

test("panel Tanya ada di luar #root, tertutup dulu, dengan semua tempat yang dicari runtime", () => {
  assert.match(html, /<div id="root"><\/div>/);
  assert.match(html, /<section id="assistant"[^>]* hidden>/);
  assert.equal(html.match(/id="agent-app"/g).length, 1);
  assert.deepEqual([...html.matchAll(/data-ns-slot="(\w+)"/g)].map((m) => m[1]).sort(), ["agents", "chat", "header", "settings"]);
  assert.match(html, /<script type="module" src="\/site\.js">/);
});

test("panel menjelaskan ke mana pesan dikirim dan bahwa ini bukan layanan darurat, dalam dua bahasa", () => {
  for (const teks of ["dikirim ke penyedia AI yang kamu pilih", "bukan layanan darurat", "go to the AI provider you choose", "not an emergency service"]) assert.ok(html.includes(teks), teks);
  assert.equal(html.match(/href="tel:112"/g).length, 2);
});

test("runtime yang gagal dimuat hanya mengubah tulisan di panel", async (t) => {
  t.mock.method(console, "error", () => {});
  const status = { textContent: "" };
  globalThis.document = { getElementById: (id) => (id === "assistant-status" ? status : null), querySelector: () => null };
  t.after(() => { delete globalThis.document; });
  await pasang();
  assert.match(status.textContent, /gagal dimuat.*could not load/s);
});
