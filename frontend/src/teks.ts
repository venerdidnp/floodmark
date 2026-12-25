import type { Catatan, Riwayat, Status, Tingkat } from "./api";
import type { NamaIkon } from "./komponen/Ikon";
import { jamWib, sebutHari, tanggalLengkap } from "./waktu";

const besar = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const NAMA_TINGKAT: Record<Tingkat, string> = { normal: "Normal", info: "Info", waspada: "Waspada", bahaya: "Bahaya", "tidak-diketahui": "Belum diketahui" };

export function isiPanel(s: Status, r: Riwayat | null): { judul: string; isi: string } {
  // Data contoh tidak boleh ikut masuk ke kalimat peringatan.
  const pernah = r?.tersedia && !r.contoh && r.total ? `Titik ini pernah terlihat tergenang ${r.total} kali. ` : "";
  switch (s.tingkat) {
    case "bahaya": return { judul: "Banjir dilaporkan di dekatmu", isi: "Jauhi genangan dan ikuti langkah di bawah." };
    case "waspada": {
      const p = s.peringatan!;
      return { judul: `${/hujan lebat/i.test(p.judul) ? "Hujan lebat" : besar(p.judul.toLowerCase())} sampai ${jamWib(p.sampai)}`, isi: `${pernah}Pindahkan barang penting sekarang.` };
    }
    case "info": {
      const h = s.hujanLebat;
      return { judul: h ? `${besar(sebutHari(h.tanggal))} berpotensi ${h.keterangan.toLowerCase()}` : "Berpotensi hujan lebat", isi: `${pernah}Siapkan tas darurat${h ? ` sebelum ${h.jam}` : ""}.` };
    }
    case "tidak-diketahui": return { judul: "Data BMKG belum terbaca", isi: "Ini bukan berarti aman. Lihat keadaan sekitar dan cek bmkg.go.id." };
    default: {
      const b = s.berikutnya;
      return { judul: "Belum ada peringatan", isi: b ? `${besar(b.keterangan.toLowerCase())} diperkirakan ${sebutHari(b.tanggal)} sekitar ${b.jam}.` : "Tidak ada hujan di prakiraan 3 hari ini." };
    }
  }
}

/** Tinggi air satu catatan. Angka sekecamatan tidak boleh terbaca sebagai angka desanya. */
export function tinggiAir({ minCm, maksCm, kisaranKecamatan }: Pick<Catatan, "minCm" | "maksCm" | "kisaranKecamatan">): string {
  if (minCm != null && maksCm != null) return minCm === maksCm ? `Sekitar ${minCm} cm` : `${minCm}–${maksCm} cm`;
  if (maksCm != null) return `Sampai ${maksCm} cm`;
  if (minCm != null) return `Mulai ${minCm} cm`;
  return kisaranKecamatan ? `Sekecamatan ${kisaranKecamatan}, tidak dirinci per desa` : "Tinggi air tidak disebut";
}

/** Satu banjir bisa diberitakan beberapa kali, jadi yang dihitung catatannya, bukan banjirnya. */
export function ringkasCatatan(catatan: Catatan[]): string {
  const dicek = catatan.filter((c) => c.dicek).length;
  const label = dicek === 0 ? "Belum diverifikasi" : dicek === catatan.length ? "Sudah dicek" : `${dicek} sudah dicek, sisanya belum diverifikasi`;
  return `${catatan.length} catatan banjir, terbaru ${tanggalLengkap(catatan[0]!.tanggal)}. ${label}.`;
}

export interface Langkah { ikon: NamaIkon; judul: string; isi: string }

// Mengacu pada Buku Saku Tanggap Tangkas Tangguh Menghadapi Bencana, BNPB.
// Isi ini menyangkut keselamatan. Jangan diubah tanpa mengecek sumbernya lagi.
export const PANDUAN: { id: string; judul: string; ikon: NamaIkon; langkah: Langkah[] }[] = [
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
const ambil = (id: string) => PANDUAN.find((p) => p.id === id)!.langkah;
export const LANGKAH: Partial<Record<Tingkat, { judul: string; langkah: Langkah[] }>> = {
  info: { judul: "Siapkan dari sekarang", langkah: ambil("siap") },
  waspada: { judul: "Lakukan sekarang", langkah: [ambil("siap")[2]!, ambil("siap")[1]!, ambil("siap")[3]!] },
  bahaya: { judul: "Ikuti urutan ini", langkah: [ambil("naik")[0]!, ambil("mengungsi")[0]!, ambil("mengungsi")[1]!] },
};

export const NOMOR = [
  { nama: "Darurat umum", nomor: "112" },
  { nama: "Basarnas (pencarian dan pertolongan)", nomor: "115" },
  { nama: "BNPB", nomor: "117" },
];
