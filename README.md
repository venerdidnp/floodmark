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
| Titik di peta | Asli. Letak 41 desa yang punya catatan, dari BMKG |
| **Riwayat genangan dari satelit** | **Belum tersedia**, sampai kamu mengolah citranya. Data contohnya hanya tampil kalau server dijalankan dengan `DATA_CONTOH=1` |
| **Titik evakuasi** | **Kosong**, menunggu data resmi BPBD atau desa |
| **Status "bahaya"** | **Hanya simulasi**, karena belum ada laporan langsung dari lapangan. Catatan banjir tidak dipakai untuk status |

## Catatan banjir

Ini bukti utama di web ini. Isinya dari berita dan laporan BPBD, disimpan di `backend/data/kejadian.json`. Satu baris berarti satu desa di satu berita. Satu banjir bisa diberitakan beberapa kali, jadi webnya menulis "6 catatan banjir", bukan "6 kali banjir".

Desa tanpa catatan bukan berarti tidak pernah banjir. Bisa jadi beritanya belum ada atau belum dikumpulkan.

### Arti labelnya

- **Belum diverifikasi**: disalin dari berita atau laporan, tapi belum dicek ulang. Belum tentu salah, tapi jangan dianggap pasti.
- **Sudah dicek**: isinya sudah dicocokkan dengan sumbernya.

Catatan banjir tidak dipakai untuk status siaga atau notifikasi. Itu hanya dari data BMKG.

### Di peta

Satu titik berarti satu desa yang punya catatan. Titiknya diambil dari BMKG dan hanya menunjukkan letak desanya, bukan batas daerah yang tergenang.

| Bentuk | Arti |
|---|---|
| Bulat ungu | Catatan terbarunya dalam 30 hari terakhir |
| Belah ketupat abu-abu, tengahnya kosong | Catatan terbarunya lebih lama |
| Lingkaran berisi angka | Beberapa desa yang berdekatan. Angkanya jumlah **desa**, bukan jumlah banjir. Ungu kalau ada desa yang tercatat dalam 30 hari terakhir |

Tiga puluh hari dihitung dari hari ini (WIB), jadi titiknya berganti sendiri. Peta ini berisi catatan dari berita dan BPBD, **bukan kondisi saat ini**. Daerah tanpa titik bukan berarti tidak pernah banjir.

Isi yang sama ada di daftar per kecamatan di bawah kartu, untuk yang tidak bisa memakai petanya. Datanya dari `GET /api/kejadian`.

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

3. Kalau desanya baru pertama kali punya catatan, ambil letaknya supaya muncul di peta:

   ```bash
   npm --prefix backend run letak
   ```

   Skrip ini hanya bertanya ke BMKG untuk desa yang belum ada di `backend/data/letak.json`, dengan jeda 3 detik. Yang tidak ketemu atau letaknya janggal dilaporkan dan tidak disimpan. Jangan diisi dengan kira-kira. Selama letaknya belum ada, desanya tetap muncul di daftar, tapi tidak di peta. Untuk mengambil ulang semuanya: `npm --prefix backend run letak -- --semua`
4. Ubah jumlah catatan (56) dan jumlah desa (41) di `backend/test/kejadian.test.ts` ke angka yang baru, lalu jalankan `npm test`. Tes ini menangkap kode desa yang tidak ada, tanggal yang salah tulis, dan desa yang belum punya letak. Kalau tes lain gagal karena datanya memang bertambah, misalnya untuk desa di Tanggulangin, sesuaikan juga tesnya.
5. Muat ulang webnya. Servernya tidak perlu dinyalakan ulang.

## Tanya floodmark

Menu **Tanya** membuka asisten yang bisa mengecek catatan banjir dan peringatan BMKG di satu desa atau satu kecamatan, memberi langkah siaga, dan membuka satu desa di halaman. Pengunjung bisa langsung bertanya tanpa kunci. AI-nya dari Google atau Groq, dipanggil lewat server floodmark memakai kunci pemilik situs.

Kalau pesannya terdengar seperti keadaan bahaya, misalnya "air masuk rumah, aku terjebak", muncul kartu darurat di atas kolom tulis. Isinya tombol telepon 112 dan 115, ditambah langkah dari Buku Saku BNPB. Kartu ini tidak memakai AI, jadi tetap muncul saat AI-nya mati atau jatahnya habis. Kata-kata yang dikenali ada di `frontend/public/agent/bahaya.js`.

Asistennya sendiri jalan di browser pengunjung. Server hanya menambahkan kunci lalu meneruskan percakapan. Asisten tidak menentukan status siaga. Peringatan di halaman tetap dari aturan di `backend/src/status.ts`.

### Menyalakan AI bawaan

1. Buat kunci di [Google AI Studio](https://aistudio.google.com/apikey) atau di [Groq](https://console.groq.com/keys).
2. Kalau belum punya `backend/.env`, salin contohnya: `cp backend/.env.example backend/.env`
3. Buka `backend/.env`, isi `AI_KEY`, lalu isi empat baris sesuai penyedianya:

   | Variabel | Groq | Google |
   |---|---|---|
   | `AI_URL` | `https://api.groq.com/openai/v1` | `https://generativelanguage.googleapis.com/v1beta/openai` |
   | `AI_MODEL` | `openai/gpt-oss-120b` | `gemini-3.8-flash` |
   | `AI_MODEL_CADANGAN` | `openai/gpt-oss-20b,qwen/qwen3.8-27b` | `gemini-3.6-flash,gemini-3.5-flash-lite` |
   | `AI_MAKS_TOKEN` | `1500` | `8192` |

4. Nyalakan ulang servernya, baik `npm run dev` maupun `npm start`. File ini hanya dibaca saat server mulai.

Jangan commit `backend/.env`. Git sudah mengabaikannya. Di server hosting, isi variabel yang sama di pengaturan hosting, bukan lewat file. Nilai dari hosting tidak ditimpa `.env`.

| Variabel | Arti | Kalau tidak ada |
|---|---|---|
| `AI_KEY` | Kunci API | Penyedia ini tidak dipakai |
| `AI_URL` | Alamat penyedia, format OpenAI | Groq |
| `AI_MODEL` | Model utama | Model pertama di tabel atas, sesuai alamatnya |
| `AI_MODEL_CADANGAN` | Dicoba berurutan kalau model utama gagal, dipisah koma. Kosong berarti tanpa cadangan | Sama seperti tabel atas |
| `AI_MAKS_TOKEN` | Panjang jawaban paling banyak, tidak bisa lebih dari 8192 | 1500 untuk Groq, 8192 untuk yang lain |
| `AI_BERPIKIR` | Seberapa lama model berpikir: `low`, `medium`, atau `high`. Makin tinggi, makin lambat dan makin banyak token | `medium` untuk gpt-oss, tidak dikirim untuk yang lain |
| `AI_SUHU` | Dari `0` sampai `2`. Makin rendah, jawabannya makin konsisten | `0.2` untuk gpt-oss, tidak dikirim untuk yang lain |
| `AI_BATAS_HARIAN` | Panggilan ke semua penyedia per hari (WIB), untuk seluruh server. `0` berarti tidak boleh ada panggilan | `300` |

Untuk Groq dan Google, `AI_BERPIKIR` yang tidak didukung modelnya tidak dikirim. Untuk penyedia lain, isinya diteruskan apa adanya. `AI_SUHU` tidak pernah dikirim ke Google, karena [model Gemini yang baru sudah tidak memakainya](https://aistudio.google.com/docs/whats-new-gemini-3.6).

Jawaban terpanjang, yaitu untuk desa dengan 6 catatan, butuh sekitar 525 token. Token untuk berpikir bisa ikut dihitung di `AI_MAKS_TOKEN`, dan dengan 1500 masih ada sisa sekitar 975. Kalau di log ada tulisan `TERPOTONG`, naikkan `AI_MAKS_TOKEN` atau turunkan `AI_BERPIKIR`.

### Memakai dua penyedia

Isi juga `AI2_KEY`, `AI2_URL`, `AI2_MODEL`, `AI2_MODEL_CADANGAN`, `AI2_MAKS_TOKEN`, `AI2_BERPIKIR`, dan `AI2_SUHU`. Artinya sama dengan yang berawalan `AI_`. Penyedia kedua baru dicoba setelah semua model penyedia pertama gagal. Contohnya Groq dulu, lalu Google.

Yang membuat server pindah model:

- Belum ada balasan dalam 20 detik.
- Penyedianya penuh. Kalau penyedia minta menunggu paling lama 8 detik, ditunggu dan dicoba sekali lagi. Kalau lebih lama, langsung pindah.
- Permintaannya melebihi jatah token model itu, atau nama modelnya tidak ada.

Kunci yang ditolak membuat semua model di penyedia itu dilewati. Satu panggilan dari browser paling lama 55 detik, termasuk semua percobaannya. Kalau semua gagal, pengunjung melihat pesan singkat di obrolan.

### Mencoba dengan AI sungguhan

```bash
npm run build && npm start   # di satu terminal
npm run cek-ai               # di terminal lain
```

Skrip ini mengirim sepuluh pertanyaan ke AI bawaan, menampilkan jawabannya, lalu menyimpannya ke `hasil-cek-ai.txt`. Hasil sebelumnya dipindah ke `hasil-cek-ai-sebelumnya.txt`, supaya bisa dibandingkan. Keduanya tidak ikut di-commit.

Yang diperiksa otomatis antara lain langkah di luar panduan BNPB, tautan sumber yang kurang, tabel, bahasa campur, nilai mentah, dan jawaban yang terlalu panjang. Tanda **PERLU DILIHAT** berarti ada yang sebaiknya kamu baca, bukan pasti salah. Yang tidak ditandai juga tetap perlu dibaca.

| Variabel | Arti | Bawaan |
|---|---|---|
| `CEK_NOMOR` | Nomor pertanyaan yang dijalankan, misalnya `3,7` | Semua |
| `CEK_JEDA` | Jeda antarpertanyaan, dalam detik | `5` |
| `CEK_URL` | Alamat server | `http://localhost:3001` |

Untuk Groq pakai jeda lebih panjang, supaya jatah per menitnya tidak habis: `CEK_JEDA=60 npm run cek-ai`. Sekali jalan memakai sekitar 20 panggilan, jadi menjalankannya dua kali dalam 10 menit kena batas per IP. Butuh Node.js 22.15 atau lebih baru.

### Batas pemakaian

- 30 panggilan per 10 menit per IP. Satu pertanyaan soal desa atau kecamatan memakai 2 panggilan, dan soal langkah siaga 4 panggilan.
- `AI_BATAS_HARIAN` panggilan per hari. Percobaan ulang dan model cadangan ikut dihitung.
- Satu permintaan paling besar 200 KB.
- Hanya menerima permintaan dari halaman floodmark sendiri. Ini menahan web lain, tapi tidak menahan skrip yang memalsukan asalnya.

Hitungannya ada di memori, jadi mulai dari nol lagi setiap server dinyalakan ulang. Setelah di-deploy, pastikan server melihat IP pengunjung yang asli, bukan IP proxy hosting. Kalau tidak, semua pengunjung berbagi satu jatah per IP.

Penyedianya juga punya batas sendiri, dan biasanya habis lebih dulu. Untuk tiga model Groq di atas, [daftarnya](https://console.groq.com/docs/rate-limits) menyebut 10 panggilan dan 8.000 token per menit, serta 100 panggilan dan 200.000 token per hari, dihitung per model. Satu pertanyaan soal desa memakai sekitar 4.000 token. Dokumentasi Groq tidak menjelaskan apakah `max_tokens` ikut dihitung, jadi `AI_MAKS_TOKEN` dibuat 1500 untuk jaga-jaga. Batas akunmu ada di https://console.groq.com/settings/limits. Model `qwen/qwen3.8-27b` masih berstatus percobaan di Groq, jadi bisa dihapus sewaktu-waktu.

### Data yang dikirim ke penyedia AI

- Pesan pengunjung dan percakapan di panel itu.
- Hasil pengecekan yang dipakai untuk menjawab: nama desa atau kecamatan, catatan banjir dan sumbernya, status BMKG, atau langkah siaga.
- Petunjuk untuk asistennya. Isinya memang terbuka, ada di `floodmark.network.json`.

Lokasi GPS, IP, dan desa yang disimpan pengunjung tidak ikut dikirim, kecuali pengunjung menuliskannya sendiri. Server floodmark tidak menyimpan percakapan. Log hanya berisi waktu, nama host penyedia, model, status, lama proses, jumlah token, dan tanda kalau jawabannya terpotong.

- **Google**: di paket gratis, [percakapan bisa dipakai untuk mengembangkan produk Google](https://ai.google.dev/gemini-api/terms) dan bisa dibaca petugasnya.
- **Groq**: [tidak memakai percakapan untuk melatih model](https://console.groq.com/docs/legal/services-agreement). Biasanya percakapan juga tidak disimpan, tapi [bisa dicatat sampai 30 hari](https://console.groq.com/docs/your-data) di Amerika Serikat untuk memeriksa gangguan atau penyalahgunaan. Pencatatan itu bisa dimatikan di https://console.groq.com/settings/data-controls.

Panel Tanya menyebut Google dan Groq. Kalau kamu memakai penyedia lain, ganti juga tulisannya di `frontend/index.html`. Keduanya punya ketentuan soal umur pengguna dan jenis pemakaian, jadi baca dulu sebelum situsnya dibuka untuk umum.

### Mencabut kunci

1. Hapus kuncinya di https://aistudio.google.com/api-keys (Google) atau https://console.groq.com/keys (Groq). Ini yang benar-benar mematikan kunci.
2. Kosongkan `AI_KEY` atau `AI2_KEY` di `backend/.env` atau di pengaturan hosting, lalu nyalakan ulang servernya.

Kalau kunci pernah bocor, langsung hapus dan buat yang baru.

### Pengunjung yang memakai kunci sendiri

Pengunjung boleh memasukkan kuncinya di **AI model settings**, di bawah obrolan. Pesannya lalu dikirim langsung dari browser ke penyedia pilihannya, tidak lewat server floodmark.

Baris **AI aktif** di atas obrolan selalu menyebut AI yang sedang dipakai. Selama ada kunci sendiri, kunci itu yang dipakai, bukan AI bawaan. Kunci tersebut juga tidak mendapat bantuan model cadangan dari server.

Untuk kembali, tekan **Pakai AI bawaan** di sebelah baris itu. Semua kunci dan pengaturan AI di browser itu dihapus, lalu halamannya dimuat ulang. Khusus di `localhost`, kunci juga disimpan di cookie selama 180 hari kalau tidak dihapus, dan cookie itu ikut terkirim ke server di komputer yang sama.

### Bertanya dari web lain

Alamat jaringannya adalah alamat webnya ditambah `/floodmark`. Contoh di komputer sendiri: `http://localhost:3001/floodmark`. Setelah di-deploy, alamatnya harus HTTPS.

Web lain yang memakai [agentic-web](https://github.com/cognizant-ai-labs/agentic-web) bisa menghubungkannya begini:

1. Tulis alamat jaringan itu di `tools` milik agent yang akan bertanya, dan beri nama di `link_labels`.
2. Tulis origin floodmark, misalnya `http://localhost:3001`, di `allowed_peers` pada `agent-manifest.json`.
3. Cek dari folder agentic-web: `node skills/agentify-website/scripts/check_partner.mjs http://localhost:3001/floodmark`

Pengunjung web itu diminta setuju dulu sebelum floodmark dihubungi. AI-nya memakai kunci di web itu, bukan kunci floodmark. Web lain hanya mendapat tiga aksi baca: `check_village`, `check_district`, dan `get_preparedness_guide`. Membuka desa di halaman tidak dibagikan.

### Mengubah asistennya

Petunjuk dan pembagian tugas agent ada di `frontend/public/floodmark.hocon`. Langkah untuk keadaan bahaya di situ disalin dari `agent/panduan.js`, dan `npm test` gagal kalau keduanya berbeda. Begitu juga terjemahan Inggrisnya di `agent/bahaya.js`. File berikut hasil build, jadi jangan diedit tangan: `floodmark.network.json`, `agent-mcp.json`, isi `.well-known/`, `bridge/action-bridge.html`, dan `bridge/agent-manifest.json`. Setelah mengubah `.hocon`, `agent-manifest.json`, atau daftar aksinya, bangun ulang:

```bash
git clone https://github.com/cognizant-ai-labs/agentic-web ~/agentic-web   # sekali saja
node ~/agentic-web/skills/agentify-website/scripts/build_network.mjs frontend/public/floodmark.hocon --manifest frontend/public/agent-manifest.json
npm test
```

Tambahkan `--check` di akhir perintah build untuk memeriksa tanpa menulis file. Peringatan `No "cruse" block` memang disengaja, supaya tiap panggilan lebih hemat token.

## Data satelit

Satelit hanya pelengkap. Di tes Januari 2026, genangan di permukiman Tanggulangin hampir tidak terlihat radar. Jadi kalau satelit tidak mendeteksi apa-apa, belum tentu tempat itu tidak pernah banjir. Di webnya, riwayat satelit selalu ada di bawah catatan banjir.

Sekarang belum ada data asli, jadi webnya menulis "Data satelit belum tersedia". Untuk melihat tampilannya saat pengembangan, jalankan dengan data contoh di sebagian Lamongan:

```bash
DATA_CONTOH=1 npm run dev
```

Data contoh itu bukan banjir sungguhan dan selalu diberi label. Jangan dipakai di web yang dibuka orang.

### Memasang data asli

1. Buka https://code.earthengine.google.com dan tempel isi `gee/riwayat_genangan.js`. Kotak `AREA` masih di sekitar Bengawan Jero, Lamongan, jadi ganti dulu kalau daerahmu lain.
2. Isi `CEK_AWAL` dan `CEK_AKHIR` dengan tanggal banjir yang kamu tahu, klik **Run**.
3. Bandingkan lapisan merah dengan berita atau laporan BPBD. Kalau meleset, ubah `BATAS_AIR` dan `BATAS_TURUN`.
4. Buka tab **Tasks**, jalankan ekspor `riwayat`, lalu unduh dari Google Drive.
5. Simpan sebagai `backend/data/riwayat.tif` dan jalankan ulang. Begitu file ini ada, webnya memakai data asli dan data contoh tidak pernah dipakai lagi, walaupun `DATA_CONTOH=1`.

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
  src/kejadian.ts  catatan banjir per desa dan kecamatan, dan daftar desa untuk peta
  src/letak.ts     letak desa yang punya catatan, beserta pemeriksaannya
  src/riwayat.ts   membaca riwayat genangan per titik
  skrip/letak.ts   mengambil letak desa dari BMKG, dijalankan sendiri saat ada desa baru
  data/            catatan banjir, daftar desa, letak desa, dan hasil satelit
  src/ai.ts        meneruskan percakapan ke penyedia AI, beserta batas pemakaiannya
  src/web.ts       menyajikan halaman dan file asisten
  .env.example     contoh pengaturan AI bawaan
  test/            tes aturan siaga, catatan banjir, AI bawaan, dan server
frontend/  React + TypeScript + MapLibre
  src/layar/       empat layar utama
  src/komponen/    bagian yang dipakai beberapa layar, termasuk peta
  src/teks.ts      tulisan di halaman
  src/tanya.ts     buka dan tutup panel Tanya
  public/agent/    data untuk asisten, pengenal pesan bahaya, dan isi panduan yang juga dipakai layar Panduan
  public/site-actions.js, public/bridge/   aksi untuk halaman ini dan untuk web lain
  public/runtime/  mesin asisten, disalin apa adanya dari agentic-web
  test-agent/      tes asisten, aksinya, versi offline, dan npm run cek-ai
gee/       olah citra Sentinel-1
```

## Aturan yang jangan dilanggar

- Kalau data BMKG gagal dibaca, statusnya **"Belum diketahui"**, bukan "Normal".
- Jangan pernah menulis "aman" atau "bebas banjir". Tidak terdeteksi bukan berarti tidak pernah.
- Data contoh hanya tampil dengan `DATA_CONTOH=1`, dan selalu diberi label.
- Titik di peta adalah catatan lama atau baru, bukan pantauan langsung. Jangan pakai kata atau warna yang terbaca seperti sedang banjir.
- Tinggi air dan desa jangan ditebak. Titik di peta yang tidak punya desa dibiarkan tanpa desa.
- Tulis "catatan banjir", bukan "kali banjir".
- Catatan yang belum diverifikasi jangan masuk ke kalimat peringatan atau notifikasi.
- Status siaga jangan pernah ditentukan oleh asisten.
- Kunci API hanya boleh ada di `backend/.env` atau pengaturan hosting. Jangan pakai awalan `VITE_`, karena isinya ikut masuk ke file browser.

## Sumber data

BMKG (Badan Meteorologi, Klimatologi, dan Geofisika), © OpenStreetMap contributors, OpenFreeMap, Copernicus Sentinel-1 dan GLO-30, ESA WorldCover, JRC Global Surface Water, Buku Saku BNPB, dan [kode wilayah cahyadsn/wilayah](https://github.com/cahyadsn/wilayah) (MIT).

Catatan banjir: BPBD Jatim, IDN Times, JawaPos, KabarBaik, Kompas, LiputanJatim, Metro TV, Radar Sidoarjo, dan Suara Surabaya. Link tiap berita ada di catatannya.

## Lisensi

Kode floodmark memakai lisensi MIT, lihat `LICENSE`. Folder `frontend/public/runtime/` berasal dari agentic-web dan memakai Apache License 2.0, lihat `LICENSE.txt` di dalamnya. Isi berita, data BMKG, dan data peta tetap milik sumbernya masing-masing.
