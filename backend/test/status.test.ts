import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { berkasData } from "../src/berkas.js";
import { bacaCuaca, bacaPeringatan } from "../src/bmkg.js";
import { cariDesa } from "../src/lokasi.js";
import { riwayatDiTitik } from "../src/riwayat.js";
import { diDalam, hitungStatus, kenaPeringatan, ringkasHari } from "../src/status.js";

const baca = (n: string) => readFileSync(new URL(`contoh/${n}`, import.meta.url), "utf8");
const cuaca = bacaCuaca(JSON.parse(baca("cuaca.json")));
const awas = bacaPeringatan(baca("peringatan.xml"));
const sore = new Date("2026-12-24T18:00:00+07:00"), malam = new Date("2026-12-24T21:30:00+07:00");

test("prakiraan BMKG diringkas jadi tiga hari", () => {
  assert.deepEqual(ringkasHari(cuaca).map((h) => h.keterangan), ["Hujan Sedang", "Hujan Ringan", "Udara Kabur"]);
});
test("tanpa peringatan dan tanpa hujan lebat = normal", () => {
  const s = hitungStatus(cuaca, [], "Turi", sore);
  assert.equal(s.tingkat, "normal");
  assert.equal(s.berikutnya?.keterangan, "Hujan Sedang");
});
test("peringatan yang masih berlaku = waspada, setelah lewat jamnya kembali normal", () => {
  assert.equal(hitungStatus(cuaca, [awas], "Turi", sore).tingkat, "waspada");
  assert.equal(hitungStatus(cuaca, [awas], "Turi", malam).tingkat, "normal");
});
test("hujan petir di prakiraan = info", () => {
  const c = structuredClone(cuaca); c.jam[10]!.keterangan = "Hujan Petir";
  assert.equal(hitungStatus(c, [], "Turi", sore).tingkat, "info");
});
test("data BMKG gagal dibaca tidak pernah dianggap normal", () => {
  assert.equal(hitungStatus(cuaca, null, "Turi", sore).tingkat, "tidak-diketahui");
  assert.equal(hitungStatus(null, [], "Turi", sore).tingkat, "tidak-diketahui");
  assert.equal(hitungStatus(null, [awas], "Turi", sore).tingkat, "waspada");
});
test("nama kecamatan sama di kabupaten lain tidak ikut kena", () => {
  assert.equal(kenaPeringatan(awas, { kecamatan: "Glagah", lat: -8.21, lon: 114.33 }), false); // Banyuwangi
  assert.equal(kenaPeringatan(awas, { kecamatan: "Glagah", lat: -7.03, lon: 112.47 }), true); // Lamongan
});
test("titik di dalam dan di luar poligon", () => {
  assert.equal(diDalam([-7.07, 112.35], awas.area[0]!), true);
  assert.equal(diDalam([-7.2, 112.35], awas.area[0]!), false);
});
test("riwayat genangan dibaca per titik", async () => {
  const r = await riwayatDiTitik(-7.0697, 112.351);
  assert.ok(r.tersedia && r.total > 0 && r.tahun.length === 13);
  assert.deepEqual(await riwayatDiTitik(-7.26, 112.75), { tersedia: false, alasan: "di-luar-area" });
});
test("pencarian desa", () => {
  assert.equal(cariDesa("geger turi")[0]?.adm4, "35.24.21.2001");
  assert.deepEqual(cariDesa(" "), []);
  assert.deepEqual(cariDesa("35.15.06.2010").map((d) => d.desa), ["Kedungbanteng"]);
});
test("setiap desa ketemu lewat namanya sendiri, dengan atau tanpa spasi", () => {
  const semua = (JSON.parse(readFileSync(berkasData("lokasi.json"), "utf8")) as [string, string][]);
  assert.ok(semua.length > 900);
  for (const [adm4, nama] of semua) for (const kata of [nama, nama.replace(/[^a-z]/gi, "")]) assert.ok(cariDesa(kata).some((d) => d.adm4 === adm4), `${kata} (${adm4})`);
});
