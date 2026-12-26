// Isi jawaban agent: harus sama untuk halaman sendiri dan untuk web lain, dan tidak boleh menyesatkan.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { atur, api, catatan, jawabKecamatan, kecamatan, KEDUNGBANTENG, status } from "./api-tiruan.mjs";
import { NOMOR, PANDUAN, SUMBER } from "../public/agent/panduan.js";

console.warn = () => {}; // kegagalan di bawah memang disengaja
const daftar = async (berkas) => { const isi = new Map(); (await import(berkas)).registerActions({ register: (a) => isi.set(a.name, a) }); return isi; };
const halaman = await daftar("../public/site-actions.js"), bridge = await daftar("../public/bridge/bridge-actions.js");
const cekKec = (district, regency) => halaman.get("check_district").execute(regency ? { district, regency } : { district });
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
  for (const nama of ["Zzzzzz", "desa"]) { const r = await cek(nama); assert.deepEqual([r.status, r.similar], ["not_found", undefined]); assert.doesNotMatch(r.meaning, /similar/); }
  const lain = await cek("Sidodadi", "Waru");
  assert.equal(lain.status, "not_found");
  assert.equal(lain.similar.length, 3);
});
test("0 catatan, di luar cakupan, dan gagal dibaca adalah tiga jawaban yang berbeda", async () => {
  atur();
  const kosong = await cek("Kedungbanteng");
  assert.deepEqual([kosong.covered, kosong.record_count, kosong.records], [true, 0, undefined]);
  assert.match(kosong.records_meaning, /does collect records for this regency, and it has none for this village\. This does not mean the village has never flooded\.$/);
  assert.equal(kosong.verified, undefined);
  atur({ kejadian: { tercakup: false, catatan: [], sekitar: [] } });
  const luar = await cek("Geger");
  assert.equal(luar.covered, false);
  assert.match(luar.records_meaning, /only for Sidoarjo.*unknown/);
  for (const kejadian of [500, new TypeError("putus")]) {
    atur({ kejadian });
    const gagal = await cek("Kedungbanteng");
    assert.equal(gagal.status, "found");
    assert.deepEqual([gagal.covered, gagal.record_count, gagal.records], [undefined, undefined, undefined]);
    assert.match(gagal.records_error, /could not be read/);
    assert.match(gagal.rain.status, /^No BMKG warning is active here now/);
  }
});
test("data BMKG yang gagal dibaca selalu unknown, tidak pernah normal", async () => {
  for (const s of [500, new TypeError("putus"), status({ tingkat: "tidak-diketahui", masalah: ["Peringatan dini BMKG tidak bisa dibaca."] }), status({ tingkat: "entah" }), {}]) {
    atur({ status: s });
    const { rain } = await cek("Kedungbanteng").catch((e) => ({ rain: { status: String(e) } }));
    assert.match(rain.status, /could not be read in full, so the rain status is unknown\. This does not mean it is normal/);
  }
});
test("hujan: peringatan, hujan lebat, prakiraan 3 hari, dan waktu dicek dalam WIB", async () => {
  atur({ status: status({ tingkat: "waspada", peringatan: { judul: "Hujan Lebat dan Petir", mulai: "2026-12-25T17:40:00+07:00", sampai: "2026-12-25T21:00:00+07:00" }, hujanLebat: { tanggal: "2026-12-26", jam: "15.00", keterangan: "Hujan Lebat" } }) });
  const { rain } = await cek("Kedungbanteng");
  assert.match(rain.status, /early warning for heavy weather is active here now/);
  assert.deepEqual(rain.active_warning, { title: "Hujan Lebat dan Petir", from: "2026-12-25 17:40 WIB", until: "2026-12-25 21:00 WIB" });
  assert.deepEqual(rain.heavy_rain, { date: "2026-12-26", weekday: "Saturday", time: "15.00 WIB", condition: "Hujan Lebat" });
  assert.deepEqual(rain.forecast.map((h) => h.weekday), ["Friday", "Saturday", "Sunday"]);
  assert.equal(rain.checked_at, "2026-12-25 08:05 WIB");
  atur({ status: status({ tingkat: "info" }) });
  assert.match((await cek("Kedungbanteng")).rain.status, /^No BMKG warning is active here now, but BMKG forecasts heavy rain/);
});
test("catatan: paling banyak 10, dengan sumber yang siap disalin, dan angka sekecamatan tidak jadi angka desa", async () => {
  const tinggi = [{ minCm: 10, maksCm: 40 }, { minCm: 20, maksCm: 20 }, { maksCm: 30 }, { minCm: 10 }, { kisaranKecamatan: "30–60 cm" }, {}];
  const isi = Array.from({ length: 12 }, (_, i) => catatan(`2026-01-${31 - i}`, { ...tinggi[i], dicek: i === 0, catatan: i === 0 ? "Isi" : null }));
  atur({ kejadian: { tercakup: true, catatan: isi, sekitar: [{ adm4: "35.15.06.2008", desa: "Banjarasri", jumlah: 6 }] } });
  const r = await cek("Kedungbanteng");
  assert.equal(r.record_count, 12);
  assert.equal(r.records.length, 10);
  assert.match(r.records_meaning, /not a number of floods.*10 newest/);
  assert.deepEqual(r.records.slice(0, 4).map((c) => c.water_height), ["10–40 cm", "About 20 cm", "Up to 30 cm", "From 10 cm"]);
  assert.deepEqual([r.records[4].water_height, r.records[4].district_range], [undefined, "30–60 cm"]);
  assert.deepEqual(r.records[5], { date: "2026-01-26", source: "[Contoh](https://contoh.example/berita)", verified: "Floodmark has not yet compared this record with its source." });
  assert.deepEqual(r.records[0], { date: "2026-01-31", water_height: "10–40 cm", source: "[Contoh](https://contoh.example/berita)", verified: "Floodmark has compared this record with its source.", note: "Isi" });
  assert.equal(r.verified, undefined);
  assert.deepEqual(r.nearby_villages, [{ village: "Banjarasri", record_count: 6 }]);
  assert.match(r.page, /^\[Kedungbanteng – floodmark\]\(\S+\/#cek\/35\.15\.06\.2010\)$/);
  assert.match(r.today.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(r.today.weekday, /day$/);
  assert.doesNotMatch(JSON.stringify(r), /satel/i);
});
test("kalau semua catatan sama-sama belum dicek, keterangannya cukup sekali, dan tautannya tidak rusak oleh tanda kurung", async () => {
  atur({ kejadian: { tercakup: true, catatan: [catatan("2026-01-22", { sumber: "BPBD [Jatim]", url: "https://contoh.example/a(1) b.pdf" }), catatan("2026-01-21")], sekitar: [] } });
  const r = await cek("Kedungbanteng");
  assert.deepEqual([r.verified, r.records.map((c) => c.verified)], ["Floodmark has not yet compared these records with their sources.", [undefined, undefined]]);
  assert.equal(r.records[0].source, "[BPBD Jatim](https://contoh.example/a%281%29%20b.pdf)");
});
test("tiap hasil aksi diakhiri pengingat, dan nilai mentah yang pernah tersalin ke jawaban tidak dikirim lagi", async () => {
  atur({ kejadian: { tercakup: true, catatan: [catatan("2026-01-22")], sekitar: [] } });
  for (const r of [await cek("Kedungbanteng"), await cek("Sidodadi"), await cek("Zzzzzz"), await cekKec("Buduran"), await halaman.get("get_preparedness_guide").execute({ situation: "trapped" })]) {
    assert.equal(Object.keys(r).at(-1), "reminder");
    for (const isi of [/language of the visitor's last message/, /source link of every record/, /no facts or advice of your own/]) assert.match(r.reminder, isi);
    assert.doesNotMatch(JSON.stringify(r), /"(level|url|page_url)":|"verified":(true|false)/);
  }
});
test("daftar desa yang gagal dibaca bukan berarti desanya tidak ada", async () => {
  atur({ lokasi: 500 });
  assert.equal((await cek("Kedungbanteng")).status, "error");
});
test("kecamatan: catatan per desa, peringatan, dan tanpa prakiraan hujan sekecamatan", async () => {
  atur({ kecamatan: { ...jawabKecamatan(kecamatan({ catatan: [{ adm4: "a", desa: "Entalsewu", jumlah: 3, terbaru: "2026-01-22" }, { adm4: "b", desa: "Buduran", jumlah: 1, terbaru: "2025-12-26" }], peringatan: { terbaca: true, aktif: { judul: "Hujan Lebat", mulai: "2026-12-25T17:40:00+07:00", sampai: "2026-12-25T21:00:00+07:00" }, diperbarui: "2026-12-25T01:05:00.000Z" } })), desaSenama: [{ desa: "Buduran", kecamatan: "Buduran" }] } });
  const r = await cekKec("Buduran", "Sidoarjo");
  assert.equal(api.diminta[0], "kecamatan/nama=Buduran&kabupaten=Sidoarjo");
  assert.deepEqual([r.status, r.district, r.regency, r.covered, r.record_count, r.villages], ["found", "Buduran", "Kabupaten Sidoarjo", true, 4, "Buduran, Entalsewu"]);
  assert.deepEqual(r.villages_with_records[0], { village: "Entalsewu", record_count: 3, newest: "2026-01-22" });
  assert.match(r.records_meaning, /not a number of floods/);
  assert.match(r.also_village, /Buduran in Buduran.*offer to check that village/);
  assert.match(r.warning.status, /early warning is active for this district now/);
  assert.deepEqual([r.warning.title, r.warning.until, r.warning.checked_at], ["Hujan Lebat", "2026-12-25 21:00 WIB", "2026-12-25 08:05 WIB"]);
  assert.equal(r.rain, undefined); assert.match(r.forecast, /per village/);
});
test("kecamatan: 0 catatan, belum tercakup, dan gagal dibaca adalah tiga jawaban yang berbeda", async () => {
  atur();
  const kosong = await cekKec("Buduran");
  assert.deepEqual([kosong.record_count, kosong.records_meaning], [0, "Floodmark does collect records for this regency, and it has none for this district. This does not mean the district has never flooded."]);
  assert.match(kosong.warning.status, /^No BMKG early warning is active for this district now.*does not promise/);
  atur({ kecamatan: jawabKecamatan(kecamatan({ kecamatan: "Turi", tercakup: false })) });
  assert.match((await cekKec("Turi")).records_meaning, /only for Sidoarjo.*unknown/);
  atur({ kecamatan: jawabKecamatan(kecamatan({ tercakup: null, catatan: null, peringatan: { terbaca: false, aktif: null, diperbarui: "2026-12-25T01:05:00.000Z" } })) });
  const gagal = await cekKec("Buduran");
  assert.equal(gagal.record_count, undefined); assert.match(gagal.records_error, /could not be read/);
  assert.match(gagal.warning.status, /could not be read, so it is unknown.*does not mean there is none/);
  for (const kecamatan of [500, new TypeError("putus")]) { atur({ kecamatan }); assert.equal((await cekKec("Buduran")).status, "error"); }
});
test("kecamatan: nama yang sama di beberapa kabupaten ditanyakan, dan nama desa diarahkan ke check_village", async () => {
  atur({ kecamatan: jawabKecamatan(kecamatan({ kecamatan: "Glagah" }), kecamatan({ kecamatan: "Glagah", kotkab: "Kabupaten Lain" })) });
  const dua = await cekKec("Glagah");
  assert.equal(dua.status, "ambiguous"); assert.deepEqual(dua.options.map((d) => d.regency), ["Kabupaten Sidoarjo", "Kabupaten Lain"]);
  atur({ kecamatan: { cocok: [], mirip: [], desaSenama: [{ desa: "Trosobo", kecamatan: "Taman" }] } });
  assert.match((await cekKec("Trosobo")).meaning, /Trosobo in Taman\. Call check_village/);
  atur({ kecamatan: { cocok: [], mirip: [{ kecamatan: "Buduran", kotkab: "Kabupaten Sidoarjo" }], desaSenama: [] } });
  const salah = await cekKec("Budurann");
  assert.deepEqual([salah.status, salah.similar], ["not_found", [{ district: "Buduran", regency: "Kabupaten Sidoarjo" }]]);
  // Kebalikannya: desa yang namanya juga nama kecamatan memberi tahu agent.
  atur({ lokasi: [{ adm4: "35.15.18.2010", desa: "Waru", kecamatan: "Waru", kotkab: "Kabupaten Sidoarjo" }] });
  assert.match((await cek("Waru")).note, /also a district.*call check_district/);
  assert.equal((await cek("Waru", "Waru")).note, undefined);
});
test("kecamatan yang namanya sama dengan kabupatennya diberi keterangan, dan daftar kecamatan di deskripsi aksi cocok dengan datanya", async () => {
  atur({ kecamatan: jawabKecamatan(kecamatan({ kecamatan: "Sidoarjo" })) });
  assert.match((await cekKec("Sidoarjo")).note, /only for the district/);
  const lokasi = JSON.parse(await readFile(new URL("../../backend/data/lokasi.json", import.meta.url), "utf8")), nama = [...new Set(lokasi.filter((d) => d[0].startsWith("35.15.")).map((d) => d[2]))].sort();
  assert.ok(halaman.get("check_district").description.endsWith(`Districts in Sidoarjo: ${nama.join(", ")}.`), nama.join(", "));
});
test("panduan agent berasal dari isi layar Panduan, lengkap dengan nomor darurat", async () => {
  const aksi = halaman.get("get_preparedness_guide"), judul = [];
  for (const situation of aksi.inputSchema.properties.situation.enum) {
    const r = await aksi.execute({ situation });
    const asli = PANDUAN.find((p) => p.judul === r.title);
    assert.deepEqual(r.steps.map((l) => [l.action, l.detail]), asli.langkah.map((l) => [l.judul, l.isi]));
    assert.deepEqual(r.emergency_numbers.map((n) => n.number), NOMOR.map((n) => n.nomor));
    assert.ok(r.source.endsWith(`BNPB](${SUMBER})`));
    judul.push(r.title);
  }
  assert.deepEqual(judul, PANDUAN.map((p) => p.judul));
});
test("web lain mendapat jawaban yang sama, tapi tidak bisa membuka desa di halaman", async () => {
  assert.deepEqual([...halaman.keys()], ["check_village", "check_district", "get_preparedness_guide", "open_village_on_page"]);
  assert.deepEqual([...bridge.keys()], ["check_village", "check_district", "get_preparedness_guide"]);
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
