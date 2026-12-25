// Satu-satunya sumber isi panduan: dipakai layar Panduan (ikut di-bundle, jadi bisa offline) dan agent.
// Mengacu pada Buku Saku Tanggap Tangkas Tangguh Menghadapi Bencana, BNPB.
// Isi ini menyangkut keselamatan. Jangan diubah tanpa mengecek sumbernya lagi.
export const SUMBER = "https://sma.kemdikbud.go.id/data/files/buku/Buku_Saku_Siaga_Bencana_bnpb_2019.pdf";
export const PANDUAN = [
  { id: "siap", judul: "Hujan lebat diperkirakan", ikon: "hujan", langkah: [
    { ikon: "tas", judul: "Siapkan tas darurat", isi: "Isi untuk 3 hari: dokumen, obat, makanan, air minum, senter." },
    { ikon: "dokumen", judul: "Naikkan barang penting", isi: "Dokumen, alat elektronik, dan kasur." },
    { ikon: "motor", judul: "Pindahkan motor", isi: "Parkir di tempat yang lebih tinggi." },
    { ikon: "baterai", judul: "Isi daya HP", isi: "Simpan nomor darurat dan nomor keluarga." } ] },
  { id: "naik", judul: "Air mulai naik", ikon: "arus", langkah: [
    { ikon: "listrik", judul: "Matikan listrik", isi: "Jangan sentuh sakelar atau alat listrik kalau badan sudah kena air." },
    { ikon: "keluarga", judul: "Dahulukan yang rentan", isi: "Anak, lansia, ibu hamil, penyandang disabilitas, dan yang sakit." },
    { ikon: "tas", judul: "Bawa tas darurat", isi: "Tinggalkan barang lain yang memperlambat." } ] },
  { id: "mengungsi", judul: "Harus mengungsi", ikon: "naik", langkah: [
    { ikon: "naik", judul: "Pergi ke tempat lebih tinggi", isi: "Ikuti arahan petugas kalau sudah ada perintah evakuasi." },
    { ikon: "arus", judul: "Jangan berjalan di arus air", isi: "Kalau terpaksa lewat genangan yang tenang, cek pijakan dengan tongkat." },
    { ikon: "motor", judul: "Jangan berkendara di banjir", isi: "Kalau air naik, tinggalkan kendaraan dan cari tempat tinggi." } ] },
  { id: "terjebak", judul: "Terjebak di rumah", ikon: "beranda", langkah: [
    { ikon: "naik", judul: "Naik ke tempat tertinggi yang aman", isi: "Bawa HP, senter, dan air minum." },
    { ikon: "telepon", judul: "Minta bantuan", isi: "Hubungi 112 atau 115, sebutkan alamat dan jumlah orang." },
    { ikon: "suara", judul: "Beri tanda", isi: "Pakai senter, peluit, atau kain terang supaya mudah terlihat." } ] },
  { id: "surut", judul: "Air sudah surut", ikon: "centang", langkah: [
    { ikon: "keluarga", judul: "Tunggu izin petugas", isi: "Pulang setelah dinyatakan boleh." },
    { ikon: "listrik", judul: "Jangan langsung nyalakan listrik", isi: "Pastikan instalasi kering dan sudah diperiksa." },
    { ikon: "arus", judul: "Jangan pakai air yang tercemar", isi: "Buang makanan yang terkena air banjir." } ] },
];

export const NOMOR = [
  { nama: "Darurat umum", nomor: "112" },
  { nama: "Basarnas (pencarian dan pertolongan)", nomor: "115" },
  { nama: "BNPB", nomor: "117" },
];
