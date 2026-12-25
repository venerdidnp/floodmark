# floodmark

Web untuk melihat catatan banjir suatu desa, mengecek peringatan hujan lebat dari BMKG, dan tahu harus melakukan apa saat banjir. Wilayah awal: Kabupaten Sidoarjo.

Desa di Lamongan dan Surabaya juga bisa dicari dan dicek status BMKG-nya, tapi catatan banjirnya belum dikumpulkan.

> Ini proyek percobaan, bukan sistem peringatan resmi. Ikuti selalu BMKG, BPBD, dan petugas di lapangan.

## Menjalankan

Butuh Node.js 22 atau lebih baru.

```bash
npm run pasang   # sekali saja
npm run dev      # buka http://localhost:5173
```

Untuk mencoba di HP, sambungkan ke WiFi yang sama lalu buka alamat "Network" yang muncul di terminal. Tombol lokasi dan notifikasi butuh HTTPS, jadi baru jalan di HP setelah webnya di-deploy.

Versi jadi, satu server untuk semuanya di http://localhost:3001:

```bash
npm run build && npm start
```

### Melihat status yang jarang terjadi

Tambahkan `?simulasi=` di alamat: `normal`, `info`, `waspada`, `bahaya`, atau `tidak-diketahui`. Contoh: http://localhost:5173/?simulasi=waspada

## Mana yang asli, mana yang belum

| Bagian | Keadaan |
|---|---|
| Prakiraan 3 hari dan peringatan dini | Asli, langsung dari BMKG |
| Daftar desa dan kelurahan | Asli |
| Peta dasar | Asli, OpenStreetMap lewat OpenFreeMap |
| **Catatan banjir** | Asli, disalin dari berita dan laporan BPBD. Baru untuk Sidoarjo, dan **sebagian besar belum diverifikasi** |
| **Riwayat genangan dari satelit** | **Data contoh** di sebagian Lamongan. Di tempat lain tertulis "belum diolah", sampai kamu mengolah citranya |
| **Titik evakuasi** | **Kosong**, menunggu data resmi BPBD atau desa |
| **Status "bahaya"** | **Hanya simulasi**, karena belum ada laporan langsung dari lapangan. Catatan banjir tidak dipakai untuk status |

## Catatan banjir

Ini bukti utama di web ini. Isinya dari berita dan laporan BPBD, disimpan di `backend/data/kejadian.json`. Satu baris berarti satu desa di satu berita. Satu banjir bisa diberitakan beberapa kali, jadi webnya menulis "6 catatan banjir", bukan "6 kali banjir".

Desa tanpa catatan bukan berarti tidak pernah banjir. Bisa jadi beritanya belum ada atau belum dikumpulkan.

### Arti labelnya

- **Belum diverifikasi**: disalin dari berita atau laporan, tapi belum dicek ulang. Belum tentu salah, tapi jangan dianggap pasti.
- **Sudah dicek**: isinya sudah dicocokkan dengan sumbernya.

Catatan banjir tidak dipakai untuk status siaga atau notifikasi. Itu hanya dari data BMKG.

### Menambah catatan

1. Buka `backend/data/kejadian.json`, salin satu baris, lalu ganti isinya. Kalau satu berita menyebut lima desa, tulis lima baris.
2. Isi kolomnya. Kalau sumbernya tidak menyebut, tulis `null`. Jangan dikira-kira.

   | Kolom | Isi |
   |---|---|
   | `adm4` | Kode desa dari `backend/data/lokasi.json`. Cek juga kecamatannya, karena beberapa nama desa dipakai di lebih dari satu kecamatan. Contohnya Sidodadi di Candi (`35.15.07.2018`) dan di Taman (`35.15.13.2009`). |
   | `tanggal` | Tanggal berita atau laporannya, ditulis `2026-12-24`. Kalau banjirnya mulai lebih dulu, tulis di `catatan`. |
   | `minCm`, `maksCm` | Tinggi air di desa itu dalam cm. "Sekitar 20 cm" diisi `20` dan `20`. "Sampai 30 cm" diisi `null` dan `30`. |
   | `kisaranKecamatan` | Dipakai kalau sumbernya hanya menyebut tinggi air untuk satu kecamatan, misalnya `"30–60 cm"`. `minCm` dan `maksCm` tetap `null`. |
   | `sumber`, `url` | Nama media atau instansi, dan link aslinya. |
   | `dicek` | `false` dulu. Ganti jadi `true` setelah kamu mencocokkannya dengan sumbernya. |
   | `catatan` | Keterangan singkat, atau `null`. |

3. Ubah angka 56 di `backend/test/kejadian.test.ts` ke jumlah yang baru, lalu jalankan `npm test`. Tes ini menangkap kode desa yang tidak ada dan tanggal yang salah tulis. Kalau tes lain gagal karena datanya memang bertambah, misalnya untuk desa di Tanggulangin, sesuaikan juga tesnya.
4. Muat ulang webnya. Servernya tidak perlu dinyalakan ulang.

## Tanya floodmark

Menu **Tanya** membuka asisten yang bisa mengecek catatan banjir dan hujan di satu desa, memberi langkah siaga, dan membuka satu desa di halaman. Asistennya jalan di browser pengunjung dengan kunci AI milik pengunjung. Floodmark tidak punya server AI dan tidak menerima kuncinya.

Asisten tidak menentukan status siaga. Peringatan di halaman tetap dari aturan di `backend/src/status.ts`.

### Mencoba dengan kunci sendiri

1. Jalankan `npm run build && npm start`, lalu buka http://localhost:3001 dan pilih **Tanya**.
2. Di **AI model settings**, pilih penyedia, buat kunci di webnya, lalu tempel di **API key**. Pakai kunci dengan batas biaya kecil.
3. Pilih **Save and start**. Halamannya dimuat ulang dan panelnya terbuka lagi.
4. Tulis pertanyaan, misalnya "Catatan banjir di Kedungbanteng?"

**Menghapus kuncinya:** buka **AI model settings**, lalu **Advanced settings (optional)**, pilih **Delete setup**, dan **tutup tab itu**. Sebelum tabnya ditutup, kuncinya masih tersimpan di sana. Di `localhost`, kunci juga disimpan di cookie selama 180 hari kalau tidak dihapus.

### Data yang dikirim ke penyedia AI

- Pesan pengunjung dan percakapan di panel itu.
- Hasil pengecekan yang dipakai untuk menjawab: nama desa, catatan banjir dan sumbernya, status hujan, atau langkah siaga.
- Petunjuk untuk asistennya. Isinya memang terbuka, ada di `floodmark.network.json`.

Lokasi GPS dan desa yang disimpan pengunjung tidak ikut dikirim, kecuali pengunjung menuliskannya sendiri. Browser mengirimnya langsung ke penyedia yang dipilih, jadi aturan datanya ikut penyedia itu.

### Bertanya dari web lain

Alamat jaringannya adalah alamat webnya ditambah `/floodmark`. Contoh di komputer sendiri: `http://localhost:3001/floodmark`. Setelah di-deploy, alamatnya harus HTTPS.

Web lain yang memakai [agentic-web](https://github.com/cognizant-ai-labs/agentic-web) bisa menghubungkannya begini:

1. Tulis alamat jaringan itu di `tools` milik agent yang akan bertanya, dan beri nama di `link_labels`.
2. Tulis origin floodmark, misalnya `http://localhost:3001`, di `allowed_peers` pada `agent-manifest.json`.
3. Cek dari folder agentic-web: `node skills/agentify-website/scripts/check_partner.mjs http://localhost:3001/floodmark`

Pengunjung web itu diminta setuju dulu sebelum floodmark dihubungi, dan biayanya memakai kunci mereka. Web lain hanya mendapat dua aksi baca: `check_village` dan `get_preparedness_guide`. Membuka desa di halaman tidak dibagikan.

### Mengubah asistennya

Petunjuk dan pembagian tugas agent ada di `frontend/public/floodmark.hocon`. File berikut hasil build, jadi jangan diedit tangan: `floodmark.network.json`, `agent-mcp.json`, isi `.well-known/`, `bridge/action-bridge.html`, dan `bridge/agent-manifest.json`. Setelah mengubah `.hocon`, `agent-manifest.json`, atau daftar aksinya, bangun ulang:

```bash
git clone https://github.com/cognizant-ai-labs/agentic-web ~/agentic-web   # sekali saja
node ~/agentic-web/skills/agentify-website/scripts/build_network.mjs frontend/public/floodmark.hocon --manifest frontend/public/agent-manifest.json
npm test
```

Tambahkan `--check` di akhir perintah build untuk memeriksa tanpa menulis file.

## Mengganti data contoh dengan data satelit

Satelit hanya pelengkap. Di tes Januari 2026, genangan di permukiman Tanggulangin hampir tidak terlihat radar. Jadi kalau satelit tidak mendeteksi apa-apa, belum tentu tempat itu tidak pernah banjir. Di webnya, riwayat satelit selalu ada di bawah catatan banjir.

1. Buka https://code.earthengine.google.com dan tempel isi `gee/riwayat_genangan.js`. Kotak `AREA` masih di sekitar Bengawan Jero, Lamongan, jadi ganti dulu kalau daerahmu lain.
2. Isi `CEK_AWAL` dan `CEK_AKHIR` dengan tanggal banjir yang kamu tahu, klik **Run**.
3. Bandingkan lapisan merah dengan berita atau laporan BPBD. Kalau meleset, ubah `BATAS_AIR` dan `BATAS_TURUN`.
4. Buka tab **Tasks**, jalankan ekspor `riwayat`, lalu unduh dari Google Drive.
5. Simpan sebagai `backend/data/riwayat.tif` dan jalankan ulang. Label "Data contoh" hilang sendiri.

## Menambah titik evakuasi

Isi `backend/data/evakuasi.json`, hanya dari sumber resmi:

```json
[{ "nama": "Balai Desa ...", "lat": -7.0, "lon": 112.3, "sumber": "BPBD Lamongan, 2 Januari 2027" }]
```

## Susunan

```
backend/   Express + TypeScript
  src/bmkg.ts      membaca data BMKG
  src/status.ts    menentukan tingkat siaga
  src/kejadian.ts  catatan banjir per desa
  src/riwayat.ts   membaca riwayat genangan per titik
  data/            catatan banjir, daftar desa, dan hasil satelit
  src/web.ts       menyajikan halaman dan file asisten
  test/            tes aturan siaga, catatan banjir, dan server
frontend/  React + TypeScript + MapLibre
  src/layar/       empat layar utama
  src/teks.ts      tulisan di halaman
  src/tanya.ts     buka dan tutup panel Tanya
  public/agent/    data untuk asisten, dan isi panduan yang juga dipakai layar Panduan
  public/site-actions.js, public/bridge/   aksi untuk halaman ini dan untuk web lain
  public/runtime/  mesin asisten, disalin apa adanya dari agentic-web
  test-agent/      tes asisten, aksinya, dan versi offline
gee/       olah citra Sentinel-1
```

## Aturan yang jangan dilanggar

- Kalau data BMKG gagal dibaca, statusnya **"Belum diketahui"**, bukan "Normal".
- Jangan pernah menulis "aman" atau "bebas banjir". Tidak terdeteksi bukan berarti tidak pernah.
- Data contoh selalu diberi label.
- Tinggi air dan desa jangan ditebak. Titik di peta yang tidak punya desa dibiarkan tanpa desa.
- Tulis "catatan banjir", bukan "kali banjir".
- Catatan yang belum diverifikasi jangan masuk ke kalimat peringatan atau notifikasi.
- Status siaga jangan pernah ditentukan oleh asisten.
- Kunci API jangan ditulis di file mana pun.

## Sumber data

BMKG (Badan Meteorologi, Klimatologi, dan Geofisika), © OpenStreetMap contributors, OpenFreeMap, Copernicus Sentinel-1 dan GLO-30, ESA WorldCover, JRC Global Surface Water, Buku Saku BNPB, dan [kode wilayah cahyadsn/wilayah](https://github.com/cahyadsn/wilayah) (MIT).

Catatan banjir: BPBD Jatim, IDN Times, JawaPos, KabarBaik, Kompas, LiputanJatim, Metro TV, Radar Sidoarjo, dan Suara Surabaya. Link tiap berita ada di catatannya.

## Lisensi

Kode floodmark memakai lisensi MIT, lihat `LICENSE`. Folder `frontend/public/runtime/` berasal dari agentic-web dan memakai Apache License 2.0, lihat `LICENSE.txt` di dalamnya. Isi berita, data BMKG, dan data peta tetap milik sumbernya masing-masing.
