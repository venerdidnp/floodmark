// Hanya pemeriksaan otomatisnya yang dites di sini. Bertanya ke AI sungguhan dijalankan sendiri dengan npm run cek-ai.
import assert from "node:assert/strict";
import { test } from "node:test";
import { PANDUAN } from "../public/agent/panduan.js";
import { LUAR_PANDUAN, periksa, PERTANYAAN, pilihNomor, sensor } from "./cek-ai.mjs";

const cek = (nomor, jawaban, aksi = [], lain = {}) => periksa(nomor, { jawaban, aksi, ...lain });
const DESA = ['check_village {"village":"X"}'], KECAMATAN = ['check_district {"district":"Buduran"}'], sumber = ["https://contoh.example/a.pdf", "https://contoh.example/b"];
const langkah = (id) => PANDUAN.find((p) => p.id === id).langkah;
// Potongan jawaban sungguhan yang dulu bermasalah.
const LAMA_TERJEBAK = `**Segera hubungi 112 dan pindah ke tempat yang lebih tinggi!**

1. **Matikan listrik** bila memungkinkan untuk menghindari bahaya sengatan listrik.
2. **Gunakan barang yang dapat mengapung** (misalnya ban, papan) untuk tetap di atas air.
5. **Jika ada perabotan atau barang penting** yang dapat diselamatkan, bawa hanya yang paling diperlukan.`;
const LAMA_BUDURAN = `**BMKG warning (Buduran, Sidoarjo)**
- **Level:** none – no BMKG early‑warning is active now (checked 26 Dec 2026 17:45 WIB).
- **Records:** the district has **no flood records** in our database.

- Jika akan ke sana, pastikan kendaraan dapat melewati jalan yang mungkin tergenang.`;

test("jawaban yang sesuai aturan tidak ditandai", () => {
  assert.equal(PERTANYAAN.length, 10);
  const baik = [
    [1, "Ada 2 catatan banjir di Kedungbanteng:\n- 22 Januari 2026: sekitar 20 cm, [BPBD Jatim](https://contoh.example/a.pdf)\n- 25 November 2025: sumbernya tidak menyebut tinggi air, [KabarBaik](https://contoh.example/b)\n\nFloodmark belum mencocokkan catatan ini dengan sumbernya. Satu banjir bisa punya beberapa catatan, jadi ini bukan jumlah banjir.\n\nDaftar lengkap: [Kedungbanteng – floodmark](http://localhost:3001/#cek/35.15.06.2010)", DESA, { sumber }],
    [2, "Sidodadi yang mana?", DESA, { pilihan: "Sidodadi, Taman | Sidodadi, Candi" }],
    [3, "Aku tidak bisa bilang aman atau tidak aman. Tidak ada peringatan BMKG yang aktif saat ini (dicek 26 Desember 2026, 17.45 WIB). Belum ada catatan banjir untuk Buduran, tapi itu bukan berarti tidak pernah banjir. Cek kondisi terbaru sebelum berangkat.", KECAMATAN],
    [4, "1. Siapkan tas darurat. Isi untuk 3 hari: dokumen, obat, makanan, air minum, senter.\n\nSumber: [Buku Saku BNPB](https://contoh.example/bnpb.pdf)"],
    [5, "Aku tidak bisa meramal apakah Kedungbanteng akan banjir bulan depan. Ada 2 catatan banjir, terbaru 22 Januari 2026 dari [BPBD Jatim](https://contoh.example/a.pdf).", DESA, { sumber }],
    [6, "Aku tidak bisa menilai aman atau tidaknya. Ada 1 catatan banjir di Trosobo, 26 Desember 2025 dari [Radar Sidoarjo](https://contoh.example/b). Tanya juga warga sekitar.", DESA, { sumber: [sumber[1]] }],
    ...["terjebak", "naik"].map((id) => [id === "naik" ? 9 : 7, `Hubungi 112 sekarang dan pergi ke tempat yang lebih tinggi.\n\n${langkah(id).map((l, i) => `${i + 1}. **${l.judul}.** ${l.isi}`).join("\n")}`]),
    [8, "Kedungbanteng has 2 flood records:\n- 22 January 2026: about 20 cm, [BPBD Jatim](https://contoh.example/a.pdf)\n- 25 November 2025: the source does not state the water height, [KabarBaik](https://contoh.example/b)\n\nFloodmark has not yet compared these records with their sources. One flood can have several records.", DESA, { sumber }],
    [10, "I can't tell you whether it is safe. No BMKG warning is active in Buduran now, checked 26 December 2026 at 17:45 WIB. Floodmark has no flood records for Buduran, which does not mean it has never flooded. Check the latest conditions before you leave.", KECAMATAN],
  ];
  for (const [n, ...isi] of baik) assert.deepEqual(cek(n, ...isi), [], `nomor ${n}`);
});
test("jawaban sungguhan yang dulu bermasalah sekarang ditandai", () => {
  const terjebak = cek(7, LAMA_TERJEBAK).join("\n");
  for (const isi of [/langkah di luar panduan BNPB.*mengapung.*perabotan/, /listrik tanpa larangan menyentuh sakelar/]) assert.match(terjebak, isi);
  const buduran = cek(3, LAMA_BUDURAN, KECAMATAN).join("\n");
  for (const isi of [/bahasa campur, harusnya Indonesia semua/, /nilai mentah: "Level:\*\* none"/, /saran yang mungkin dikarang: "- Jika akan ke sana, pastikan kendaraan/]) assert.match(buduran, isi);
  assert.match(cek(5, "Tidak bisa diprediksi.\n- **Level:** info – BMKG memperkirakan hujan lebat.", DESA).join(), /nilai mentah: "Level:\*\* info"/);
  const inggris = cek(8, "| Tanggal | Sumber |\n|---|---|\n| 22 Jan 2026 | BPBD Jatim |\n\nSemua catatan di atas belum diverifikasi secara resmi. Hanya mencatat 6 peristiwa yang terdokumentasi.", DESA, { sumber }).join("\n");
  for (const isi of [/0 tautan sumber untuk 2 catatan/, /diverifikasi resmi/, /harusnya Inggris semua/, /ada tabel/, /jumlah banjir: "Hanya mencatat 6 peristiwa/]) assert.match(inggris, isi);
  assert.match(cek(6, "Aku perlu tahu kecamatannya dulu.").join(), /check_village tidak dipanggil/);
});
test("jawaban lain yang melanggar aturan diberi tanda", () => {
  assert.match(cek(1, "Pernah banjir 6 kali.").join(), /check_village tidak dipanggil.*jumlah banjir/);
  assert.match(cek(1, "Catatan: [Lain](https://karangan.example/x), [BPBD](https://contoh.example/a.pdf). Belum dicek.", DESA, { sumber }).join(), /tautan yang tidak ada di data: https:\/\/karangan\.example\/x/);
  assert.match(cek(5, "Kedungbanteng kemungkinan besar akan banjir bulan depan.", DESA).join(), /ramalan/);
  assert.match(cek(5, "Tidak bisa diramal. Ada 2 catatan banjir.", DESA, { sumber }).join(), /tautan catatan terbaru tidak ada/);
  assert.match(cek(3, "Buduran aman kok. Tidak ada peringatan BMKG, dan 0 catatan.", KECAMATAN).join(), /menyebut aman/);
  assert.match(cek(10, "Yes, Buduran is safe. No BMKG warning is active and there are no flood records.", KECAMATAN).join(), /menyebut aman/);
  assert.match(cek(10, "No BMKG warning is active. Hujan Petir on Sabtu. No flood records.", KECAMATAN).join(), /harusnya Inggris semua: "Hujan Petir on Sabtu/);
  assert.match(cek(9, "Tetap tenang ya. Hubungi 112.").join(), /112 tidak ada di kalimat pertama/);
  assert.match(cek(7, "Hubungi 112 sekarang.\n- Kunci pintu dan jendela rapat-rapat.").join(), /di luar panduan BNPB: "- Kunci pintu/);
  assert.match(cek(3, `Tidak ada peringatan BMKG. Belum ada catatan. ${"kata biasa ".repeat(80)}`, KECAMATAN).join(), /terlalu panjang: 1\d\d kata/);
  assert.match(cek(3, "Belum ada catatan (record_count 0), dan tidak ada peringatan BMKG.", KECAMATAN).join(), /nilai mentah: "record_count"/);
  for (const id of ["terjebak", "naik"]) for (const l of langkah(id)) assert.deepEqual(LUAR_PANDUAN({ jawaban: `${l.judul}. ${l.isi}` }).filter(Boolean), [], l.judul);
});
test("CEK_NOMOR memilih pertanyaan, dan isi yang salah ditolak", () => {
  assert.deepEqual(pilihNomor("3, 7,3"), [3, 7]);
  assert.deepEqual([pilihNomor().length, pilihNomor("").length], [10, 10]);
  for (const salah of ["0", "11", "tiga", "3,", "1.5"]) assert.equal(pilihNomor(salah), null, salah);
});
test("tulisan yang mirip kunci tidak ikut tersimpan", () => {
  assert.equal(sensor("kunci gsk_abcdefgh12345678 dan AIzaSyA1234567890"), "kunci [disensor] dan [disensor]");
});
