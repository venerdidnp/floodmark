// Isi jawaban agent: harus sama untuk halaman sendiri dan untuk web lain, dan tidak boleh menyesatkan.
import assert from "node:assert/strict";
import test from "node:test";
import { atur, api, catatan, KEDUNGBANTENG, status } from "./api-tiruan.mjs";
import { NOMOR, PANDUAN, SUMBER } from "../public/agent/panduan.js";

console.warn = () => {}; // kegagalan di bawah memang disengaja
const daftar = async (berkas) => { const isi = new Map(); (await import(berkas)).registerActions({ register: (a) => isi.set(a.name, a) }); return isi; };
const halaman = await daftar("../public/site-actions.js"), bridge = await daftar("../public/bridge/bridge-actions.js");
const cek = (village, district) => halaman.get("check_village").execute(district ? { village, district } : { village });

test("nama desa: huruf besar, spasi, dan kata desa/kelurahan diabaikan", async () => {
  atur();
  for (const nama of ["Kedungbanteng", "kedung banteng", "Desa KEDUNGBANTENG", " kelurahan Kedungbanteng "]) assert.equal((await cek(nama)).adm4, KEDUNGBANTENG.adm4, nama);
  assert.equal((await cek("kedungbaruk")).village, "Kedung Baruk");
  const { status: s, village, district, regency } = await cek("Kedungbanteng", "Kecamatan Tanggulangin");
  assert.deepEqual([s, village, district, regency], ["found", "Kedungbanteng", "Tanggulangin", "Kabupaten Sidoarjo"]);
});
test("nama yang dipakai beberapa desa ditanyakan balik, bukan ditebak", async () => {
  atur();
  const r = await cek("Sidodadi");
  assert.equal(r.status, "ambiguous");
  assert.deepEqual(r.options.map((d) => d.district).sort(), ["Candi", "Simokerto", "Taman"]);
  assert.ok(api.diminta.every((j) => j.startsWith("lokasi/")));
  assert.equal((await cek("Sidodadi", "taman")).adm4, "35.15.13.2009");
});
test("nama yang tidak persis tidak ditebak, hanya disarankan", async () => {
  atur();
  for (const nama of ["Kedungbantang", "Kedung", "Kedungbanten"]) {
    const r = await cek(nama);
    assert.equal(r.status, "not_found", nama);
    assert.ok(r.similar.some((d) => d.village === "Kedungbanteng"), nama);
  }
  assert.deepEqual((await cek("Zzzzzz")).similar, []);
  assert.deepEqual((await cek("desa")).similar, []);
  const lain = await cek("Sidodadi", "Waru");
  assert.equal(lain.status, "not_found");
  assert.equal(lain.similar.length, 3);
});
test("0 catatan, di luar cakupan, dan gagal dibaca adalah tiga jawaban yang berbeda", async () => {
  atur();
  const kosong = await cek("Kedungbanteng");
  assert.deepEqual([kosong.covered, kosong.record_count, kosong.records], [true, 0, []]);
  assert.match(kosong.records_meaning, /^No record found\. This does not mean the village has never flooded\.$/);
  atur({ kejadian: { tercakup: false, catatan: [], sekitar: [] } });
  const luar = await cek("Geger");
  assert.equal(luar.covered, false);
  assert.match(luar.records_meaning, /only for Sidoarjo.*unknown/);
  for (const kejadian of [500, new TypeError("putus")]) {
    atur({ kejadian });
    const gagal = await cek("Kedungbanteng");
    assert.equal(gagal.status, "found");
    assert.deepEqual([gagal.covered, gagal.record_count, gagal.records], [null, null, null]);
    assert.match(gagal.records_error, /could not be read/);
    assert.equal(gagal.rain.level, "normal");
  }
});
test("data BMKG yang gagal dibaca selalu unknown, tidak pernah normal", async () => {
  for (const s of [500, new TypeError("putus"), status({ tingkat: "tidak-diketahui", masalah: ["Peringatan dini BMKG tidak bisa dibaca."] }), status({ tingkat: "entah" }), {}]) {
    atur({ status: s });
    const { rain } = await cek("Kedungbanteng").catch((e) => ({ rain: { level: String(e) } }));
    assert.equal(rain.level, "unknown");
    assert.match(rain.meaning, /does not mean it is normal/);
  }
});
test("hujan: peringatan, hujan lebat, prakiraan 3 hari, dan waktu dicek dalam WIB", async () => {
  atur({ status: status({ tingkat: "waspada", peringatan: { judul: "Hujan Lebat dan Petir", mulai: "2026-12-25T17:40:00+07:00", sampai: "2026-12-25T21:00:00+07:00" }, hujanLebat: { tanggal: "2026-12-26", jam: "15.00", keterangan: "Hujan Lebat" } }) });
  const { rain } = await cek("Kedungbanteng");
  assert.equal(rain.level, "warning");
  assert.deepEqual(rain.active_warning, { title: "Hujan Lebat dan Petir", from: "2026-12-25 17:40 WIB", until: "2026-12-25 21:00 WIB" });
  assert.deepEqual(rain.heavy_rain, { date: "2026-12-26", weekday: "Saturday", time: "15.00 WIB", condition: "Hujan Lebat" });
  assert.deepEqual(rain.forecast.map((h) => h.weekday), ["Friday", "Saturday", "Sunday"]);
  assert.equal(rain.checked_at, "2026-12-25 08:05 WIB");
  atur({ status: status({ tingkat: "info" }) });
  assert.equal((await cek("Kedungbanteng")).rain.level, "info");
});
test("catatan: paling banyak 10, dengan sumber, dan angka sekecamatan tidak jadi angka desa", async () => {
  const tinggi = [{ minCm: 10, maksCm: 40 }, { minCm: 20, maksCm: 20 }, { maksCm: 30 }, { minCm: 10 }, { kisaranKecamatan: "30–60 cm" }, {}];
  const isi = Array.from({ length: 12 }, (_, i) => catatan(`2026-01-${31 - i}`, { ...tinggi[i], dicek: i === 0, catatan: i === 0 ? "Isi" : null }));
  atur({ kejadian: { tercakup: true, catatan: isi, sekitar: [{ adm4: "35.15.06.2008", desa: "Banjarasri", jumlah: 6 }] } });
  const r = await cek("Kedungbanteng");
  assert.equal(r.record_count, 12);
  assert.equal(r.records.length, 10);
  assert.match(r.records_meaning, /not a number of floods.*10 newest/);
  assert.deepEqual(r.records.slice(0, 4).map((c) => c.water_height), ["10–40 cm", "About 20 cm", "Up to 30 cm", "From 10 cm"]);
  assert.match(r.records[4].water_height, /^Not stated for this village/);
  assert.equal(r.records[4].district_range, "30–60 cm");
  assert.equal(r.records[5].water_height, "Not stated by the source");
  assert.deepEqual(r.records[0], { date: "2026-01-31", weekday: "Saturday", water_height: "10–40 cm", district_range: null, source: "Contoh", url: "https://contoh.example/berita", verified: true, note: "Isi" });
  assert.deepEqual(r.nearby_villages, [{ village: "Banjarasri", record_count: 6 }]);
  assert.match(r.page_url, /\/#cek\/35\.15\.06\.2010$/);
  assert.match(r.today.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(r.today.weekday, /day$/);
  assert.doesNotMatch(JSON.stringify(r), /satel/i);
});
test("daftar desa yang gagal dibaca bukan berarti desanya tidak ada", async () => {
  atur({ lokasi: 500 });
  assert.equal((await cek("Kedungbanteng")).status, "error");
});
test("panduan agent berasal dari isi layar Panduan, lengkap dengan nomor darurat", async () => {
  const aksi = halaman.get("get_preparedness_guide"), judul = [];
  for (const situation of aksi.inputSchema.properties.situation.enum) {
    const r = await aksi.execute({ situation });
    const asli = PANDUAN.find((p) => p.judul === r.title);
    assert.deepEqual(r.steps.map((l) => [l.action, l.detail]), asli.langkah.map((l) => [l.judul, l.isi]));
    assert.deepEqual(r.emergency_numbers.map((n) => n.number), NOMOR.map((n) => n.nomor));
    assert.equal(r.source.url, SUMBER);
    judul.push(r.title);
  }
  assert.deepEqual(judul, PANDUAN.map((p) => p.judul));
});
test("web lain mendapat jawaban yang sama, tapi tidak bisa membuka desa di halaman", async () => {
  assert.deepEqual([...halaman.keys()], ["check_village", "get_preparedness_guide", "open_village_on_page"]);
  assert.deepEqual([...bridge.keys()], ["check_village", "get_preparedness_guide"]);
  for (const [nama, a] of bridge) {
    assert.deepEqual([a.effect, a.availability, a.callerOrigins], ["read", "bridge", ["*"]]);
    assert.equal(a.execute, halaman.get(nama).execute);
    assert.equal(halaman.get(nama).availability, undefined);
  }
});
test("membuka desa di halaman memakai window.floodmark dan tidak berpura-pura berhasil", async () => {
  const buka = (adm4) => halaman.get("open_village_on_page").execute({ adm4 });
  globalThis.window = {};
  assert.equal((await buka(KEDUNGBANTENG.adm4)).ok, false);
  let layar = { layar: "beranda", desaDibuka: null, tertutupPanel: true };
  window.floodmark = { bacaLayar: () => layar, bukaDesa: async (adm4) => { if (adm4 !== KEDUNGBANTENG.adm4) return null; layar = { ...layar, layar: "cek", desaDibuka: KEDUNGBANTENG }; return KEDUNGBANTENG; } };
  assert.match((await buka("35.15.99.9999")).reason, /adm4/);
  const r = await buka(KEDUNGBANTENG.adm4);
  assert.deepEqual([r.ok, r.village, r.district], [true, "Kedungbanteng", "Tanggulangin"]);
  assert.match(r.note, /close the chat/);
  delete globalThis.window;
});
