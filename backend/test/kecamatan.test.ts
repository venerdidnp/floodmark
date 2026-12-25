// BMKG diganti server tiruan, jadi tes ini tidak butuh internet.
import assert from "node:assert/strict";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import { cariKecamatan, kecamatanMirip } from "../src/lokasi.js";

const contoh = (nama: string) => readFileSync(new URL(`contoh/${nama}`, import.meta.url), "utf8"), cuaca = JSON.parse(contoh("cuaca.json"));
const jam = (selisih: number) => new Date(Date.now() + selisih * 3_600_000).toISOString();
let mati = true;
const bmkg = createServer((req, res) => {
  if (mati) return res.writeHead(500).end();
  const adm4 = /cuaca\/(.+)$/.exec(req.url!)?.[1];
  if (adm4) return res.end(JSON.stringify({ ...cuaca, lokasi: { ...cuaca.lokasi, adm4, ...(adm4.startsWith("35.15") ? { kecamatan: "Buduran", lat: -7.42, lon: 112.72 } : {}) } })); // selain Sidoarjo: Turi
  if (req.url === "/alerts/nowcast/id") return res.end("<rss><channel><item><title>Hujan Lebat di Jawa Timur</title><link>https://bmkg.example/satu.xml</link></item></channel></rss>");
  res.end(contoh("peringatan.xml").replace(/<effective>[^<]+/, `<effective>${jam(-1)}`).replace(/<expires>[^<]+/, `<expires>${jam(2)}`));
}).listen(0);
await once(bmkg, "listening");
process.env.BMKG_URL = `http://127.0.0.1:${(bmkg.address() as AddressInfo).port}`;
const { app } = await import("../src/app.js"), server = app.listen(0);
await once(server, "listening");
after(() => { for (const s of [bmkg, server]) { s.close(); s.closeAllConnections(); } });
const minta = async (query: string) => { const r = await fetch(`http://localhost:${(server.address() as AddressInfo).port}/api/kecamatan?${query}`); return { status: r.status, isi: await r.json() }; };

test("BMKG gagal dibaca tidak terlihat seperti tidak ada peringatan", async () => {
  console.error = () => {}; // kegagalannya memang disengaja
  const { isi: { cocok: [k] } } = await minta("nama=Buduran");
  assert.deepEqual([k.peringatan.terbaca, k.peringatan.aktif], [false, null]);
  assert.equal(k.tercakup, true);
  mati = false;
});
test("kecamatan tanpa catatan: 0 catatan, daftar desanya lengkap, dan tidak kena peringatan daerah lain", async () => {
  const { isi: { cocok, mirip, desaSenama } } = await minta("nama=kec.%20buduran");
  assert.equal(cocok.length, 1); assert.deepEqual(mirip, []);
  const [k] = cocok;
  assert.deepEqual([k.kode, k.kecamatan, k.kotkab, k.tercakup, k.catatan, k.desa.length], ["35.15.15", "Buduran", "Kabupaten Sidoarjo", true, [], 15]);
  assert.deepEqual([k.peringatan.terbaca, k.peringatan.aktif], [true, null]);
  assert.deepEqual(desaSenama.map((d: { desa: string; kecamatan: string }) => `${d.desa}/${d.kecamatan}`), ["Buduran/Buduran"]);
  assert.doesNotMatch(JSON.stringify(k), /prakiraan|hari|hujanLebat/i); // prakiraan satu desa tidak boleh mewakili kecamatan
});
test("desa yang punya catatan: jumlah dan tanggal terbaru, terbanyak dulu", async () => {
  const { isi: { cocok: [k] } } = await minta("nama=Tanggulangin&kabupaten=Sidoarjo");
  assert.deepEqual(k.catatan.map((d: { desa: string; jumlah: number }) => `${d.desa} ${d.jumlah}`), ["Banjarasri 6", "Kedungbanteng 6", "Kalidawir 3", "Banjarpanji 2", "Boro 1", "Kalitengah 1", "Ngaban 1", "Penatarsewu 1"]);
  assert.deepEqual(k.catatan[1], { adm4: "35.15.06.2010", desa: "Kedungbanteng", jumlah: 6, terbaru: "2026-01-22" });
});
test("peringatan yang aktif untuk kecamatan itu ikut dikirim, dan di luar Sidoarjo belum tercakup", async () => {
  const { isi: { cocok: [k] } } = await minta("nama=Turi");
  assert.equal(k.peringatan.aktif.judul, "Hujan Lebat dan Petir");
  assert.deepEqual([k.tercakup, k.catatan], [false, []]);
});
test("nama harus persis, dan yang mirip hanya disarankan", async () => {
  assert.deepEqual((await minta("nama=Budurann")).isi, { cocok: [], desaSenama: [], mirip: [{ kecamatan: "Buduran", kotkab: "Kabupaten Sidoarjo" }] });
  assert.deepEqual((await minta("nama=Buduran&kabupaten=Lamongan")).isi.cocok, []);
  const desa = (await minta("nama=Trosobo")).isi;
  assert.deepEqual([desa.cocok, desa.desaSenama[0].kecamatan], [[], "Taman"]);
  assert.equal((await minta("nama=")).status, 400);
  assert.deepEqual([cariKecamatan("kecamatan"), kecamatanMirip("zzz")], [[], []]);
});
