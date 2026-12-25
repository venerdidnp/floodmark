import { PANDUAN as isiPanduan } from "../public/agent/panduan.js";
import type { Catatan, Riwayat, Status, Tingkat } from "./api";
import type { NamaIkon } from "./komponen/Ikon";
import { jamWib, sebutHari, tanggalLengkap } from "./waktu";
export { NOMOR, SUMBER } from "../public/agent/panduan.js";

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

// Isinya ada di public/agent/panduan.js supaya dipakai agent juga.
export const PANDUAN = isiPanduan as { id: string; judul: string; ikon: NamaIkon; langkah: Langkah[] }[];
const ambil = (id: string) => PANDUAN.find((p) => p.id === id)!.langkah;
export const LANGKAH: Partial<Record<Tingkat, { judul: string; langkah: Langkah[] }>> = {
  info: { judul: "Siapkan dari sekarang", langkah: ambil("siap") },
  waspada: { judul: "Lakukan sekarang", langkah: [ambil("siap")[2]!, ambil("siap")[1]!, ambil("siap")[3]!] },
  bahaya: { judul: "Ikuti urutan ini", langkah: [ambil("naik")[0]!, ambil("mengungsi")[0]!, ambil("mengungsi")[1]!] },
};
