# floodmark

Web untuk mengecek riwayat genangan suatu tempat, melihat peringatan hujan lebat, dan tahu harus melakukan apa saat banjir. Wilayah awal: Lamongan, Sidoarjo, dan Surabaya.

> Ini proyek percobaan, bukan sistem peringatan resmi. Ikuti selalu BMKG, BPBD, dan petugas di lapangan.

## Menjalankan

Butuh Node.js 20 atau lebih baru.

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
| **Riwayat genangan** | **Data contoh**, sampai kamu mengolah citranya |
| **Titik evakuasi** | **Kosong**, menunggu data resmi BPBD atau desa |
| **Status "bahaya"** | **Hanya simulasi**, karena belum ada laporan banjir yang dicek |

## Mengganti data contoh dengan data satelit

1. Buka https://code.earthengine.google.com dan tempel isi `gee/riwayat_genangan.js`.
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
  src/riwayat.ts   membaca riwayat genangan per titik
  test/            tes aturan siaga
frontend/  React + TypeScript + MapLibre
  src/layar/       empat layar utama
  src/teks.ts      semua tulisan dan panduan
gee/       olah citra Sentinel-1
```

## Aturan yang jangan dilanggar

- Kalau data BMKG gagal dibaca, statusnya **"Belum diketahui"**, bukan "Normal".
- Jangan pernah menulis "aman" atau "bebas banjir". Tidak terdeteksi bukan berarti tidak pernah.
- Data contoh selalu diberi label.

## Sumber data

BMKG (Badan Meteorologi, Klimatologi, dan Geofisika), © OpenStreetMap contributors, OpenFreeMap, Copernicus Sentinel-1 dan GLO-30, ESA WorldCover, JRC Global Surface Water, Buku Saku BNPB, dan [kode wilayah cahyadsn/wilayah](https://github.com/cahyadsn/wilayah) (MIT).
