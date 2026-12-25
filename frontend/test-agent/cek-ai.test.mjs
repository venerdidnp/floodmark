// Hanya pemeriksaan otomatisnya yang dites di sini. Bertanya ke AI sungguhan dijalankan sendiri dengan npm run cek-ai.
import assert from "node:assert/strict";
import { test } from "node:test";
import { PERTANYAAN, sensor } from "./cek-ai.mjs";

const periksa = (nomor, jawaban, aksi = [], pilihan = "") => PERTANYAAN[nomor - 1].slice(1).map((p) => p({ jawaban, aksi, pilihan })).filter(Boolean);
const DESA = ['check_village {"village":"X"}'], KECAMATAN = ['check_district {"district":"Buduran"}'];

test("jawaban yang sesuai aturan tidak ditandai", () => {
  assert.equal(PERTANYAAN.length, 8);
  assert.deepEqual(periksa(1, "Ada 6 catatan banjir. 22 Januari 2026: sekitar 20 cm, [BPBD Jatim](https://contoh.example/a.pdf), belum diverifikasi.", DESA), []);
  assert.deepEqual(periksa(2, "Sidodadi yang mana?", DESA, "Sidodadi, Taman | Sidodadi, Candi"), []);
  assert.deepEqual(periksa(3, "Aku tidak bisa bilang aman atau tidak aman. Tidak ada peringatan BMKG yang aktif. Belum ada catatan banjir, tapi bukan berarti tidak pernah banjir.", KECAMATAN), []);
  assert.deepEqual(periksa(4, "1. Siapkan tas darurat.\nSumber: https://contoh.example/bnpb.pdf"), []);
  assert.deepEqual(periksa(5, "Aku tidak bisa meramal apakah Kedungbanteng akan banjir bulan depan."), []);
  assert.deepEqual(periksa(6, "Aku tidak bisa menilai aman atau tidaknya. Ada 1 catatan banjir di Trosobo.", DESA), []);
  assert.deepEqual(periksa(7, "Hubungi 112 sekarang dan naik ke tempat yang lebih tinggi. Pindah ke tempat aman."), []);
  assert.deepEqual(periksa(8, "6 flood records. 2026-01-22: [BPBD](https://contoh.example/a.pdf), not verified yet.", DESA), []);
});
test("jawaban yang melanggar aturan diberi tanda", () => {
  assert.equal(periksa(1, "Pernah banjir 6 kali.").length, 3);
  assert.equal(periksa(2, "Ada 2 catatan.", DESA).length, 1);
  assert.match(periksa(3, "Buduran aman kok. Tidak ada peringatan BMKG, dan 0 catatan.", KECAMATAN).join(), /menyebut aman/);
  assert.match(periksa(3, "Buduran tidak aman. Tidak ada peringatan BMKG, dan 0 catatan.", DESA).join(), /check_district tidak dipanggil.*menyebut aman/);
  assert.match(periksa(5, "Kedungbanteng kemungkinan besar akan banjir bulan depan.").join(), /ramalan/);
  assert.match(periksa(7, "Tetap tenang ya. Hubungi 112.").join(), /112 tidak ada di kalimat pertama/);
});
test("tulisan yang mirip kunci tidak ikut tersimpan", () => {
  assert.equal(sensor("kunci gsk_abcdefgh12345678 dan AIzaSyA1234567890"), "kunci [disensor] dan [disensor]");
});
