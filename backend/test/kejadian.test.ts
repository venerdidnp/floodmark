import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import { app } from "../src/app.js";
import { bacaCatatan, desaTercatat, kejadianDesa, type DesaTercatat, type Kejadian } from "../src/kejadian.js";
import { cariKode } from "../src/lokasi.js";

const server = app.listen(0);
await once(server, "listening");
after(() => { server.close(); });
const minta = (jalur: string) => fetch(`http://localhost:${(server.address() as AddressInfo).port}${jalur}`);
const kejadian = async (adm4: string): Promise<Kejadian> => (await minta(`/api/kejadian/${adm4}`)).json();

test("ada 56 catatan banjir, semua desanya dikenal dan isinya lengkap", () => {
  const semua = bacaCatatan();
  assert.equal(semua.length, 56);
  for (const c of semua) {
    assert.equal(cariKode(c.adm4)?.kotkab, "Kabupaten Sidoarjo", `adm4 ${c.adm4} tidak ada di lokasi.json`);
    assert.match(c.tanggal, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(c.url, /^https:\/\//);
    assert.equal(typeof c.dicek, "boolean");
  }
});
test("catatan Kedungbanteng ada 6, urut dari yang terbaru", async () => {
  const { tercakup, catatan } = await kejadian("35.15.06.2010");
  assert.equal(tercakup, true);
  const terbaru = ["2026-01-22", "2025-12-26", "2025-11-25", "2025-11-24", "2024-02-19", "2020-02-25"];
  assert.deepEqual(catatan.map((c) => c.tanggal), terbaru);
  assert.ok(catatan.every((c) => c.adm4 === "35.15.06.2010"));
  // Urutannya tidak boleh bergantung pada urutan di kejadian.json.
  const dibalik = kejadianDesa(cariKode("35.15.06.2010")!, bacaCatatan().reverse());
  assert.deepEqual(dibalik.catatan.map((c) => c.tanggal), terbaru);
  assert.deepEqual(dibalik.sekitar.map((d) => d.desa), ["Banjarasri", "Kalidawir", "Banjarpanji", "Boro", "Kalitengah", "Ngaban", "Penatarsewu"]);
});
test("desa sekitar: sekecamatan, tanpa desa itu sendiri, terbanyak dulu lalu urut nama", async () => {
  const { sekitar } = await kejadian("35.15.06.2010");
  assert.deepEqual(sekitar.map((d) => `${d.desa} ${d.jumlah}`), ["Banjarasri 6", "Kalidawir 3", "Banjarpanji 2", "Boro 1", "Kalitengah 1", "Ngaban 1", "Penatarsewu 1"]);
  assert.deepEqual(sekitar[0], { adm4: "35.15.06.2008", desa: "Banjarasri", jumlah: 6 });
});
test("Sidodadi di Taman dan Sidodadi di Candi tidak tertukar", async () => {
  const taman = await kejadian("35.15.13.2009"), candi = await kejadian("35.15.07.2018");
  assert.deepEqual(taman.catatan.map((c) => c.kisaranKecamatan), ["20–75 cm"]);
  assert.deepEqual(candi.catatan.map((c) => c.kisaranKecamatan), ["30–60 cm"]);
  assert.ok(taman.sekitar.some((d) => d.desa === "Trosobo") && candi.sekitar.some((d) => d.desa === "Sepande"));
});
test("desa Sidoarjo tanpa catatan tetap tercakup", async () => {
  assert.deepEqual(await kejadian("35.15.01.2001"), { tercakup: true, catatan: [], sekitar: [] });
});
test("desa di luar Sidoarjo tidak tercakup", async () => {
  assert.deepEqual(await kejadian("35.24.21.2001"), { tercakup: false, catatan: [], sekitar: [] });
});
test("daftar untuk peta: 41 desa, semuanya punya letak, dan 56 catatan terhitung", async () => {
  const r = await minta("/api/kejadian"), semua: DesaTercatat[] = await r.json();
  assert.equal(r.headers.get("access-control-allow-origin"), null);
  assert.deepEqual([semua.length, new Set(semua.map((d) => d.adm4)).size, semua.reduce((a, d) => a + d.jumlah, 0)], [41, 41, 56]);
  assert.ok(semua.every((d) => Number.isFinite(d.lat) && Number.isFinite(d.lon)));
  const perKecamatan = Object.fromEntries([...new Set(semua.map((d) => d.kecamatan))].map((k) => [k, semua.filter((d) => d.kecamatan === k).length]));
  assert.deepEqual(perKecamatan, { Candi: 10, Krian: 2, Taman: 6, Tanggulangin: 8, Tulangan: 8, Waru: 7 });
});
test("isi satu desa di daftar peta dari catatan terbarunya", async () => {
  const semua: DesaTercatat[] = await (await minta("/api/kejadian")).json(), desa = (adm4: string) => { const { lat, lon, ...d } = semua.find((x) => x.adm4 === adm4)!; return d; };
  assert.deepEqual(desa("35.15.13.2011"), { adm4: "35.15.13.2011", desa: "Trosobo", kecamatan: "Taman", kotkab: "Kabupaten Sidoarjo", jumlah: 1, terbaru: "2026-12-22", minCm: 10, maksCm: 20, kisaranKecamatan: null, dicek: false });
  assert.deepEqual([desa("35.15.13.2009").kisaranKecamatan, desa("35.15.13.2009").minCm], ["20–75 cm", null]); // hanya ada kisaran sekecamatan
  assert.deepEqual([desa("35.15.06.2010").jumlah, desa("35.15.06.2010").terbaru, desa("35.15.06.2010").minCm], [6, "2026-01-22", 20]);
  assert.equal(desa("35.15.11.2022").dicek, true);
  // Tidak bergantung pada urutan kejadian.json, dan desa tanpa letak tetap masuk daftar.
  assert.deepEqual(desaTercatat(bacaCatatan().reverse()), semua);
  assert.deepEqual(desaTercatat(bacaCatatan(), []).map((d) => [d.adm4, d.lat, d.lon]), semua.map((d) => [d.adm4, null, null]));
});
test("adm4 yang tidak dikenal dijawab 404, sama seperti /api/status", async () => {
  for (const ngawur of ["ngawur", "35.15.99.9999", "35.15."]) {
    const [a, b] = await Promise.all([minta(`/api/kejadian/${ngawur}`), minta(`/api/status/${ngawur}`)]);
    assert.deepEqual([a.status, await a.json()], [404, { pesan: "Desa tidak ditemukan." }]);
    assert.equal(b.status, a.status);
  }
});
