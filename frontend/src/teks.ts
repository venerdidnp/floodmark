import type { Riwayat, Status, Tingkat } from "./api";
import { jamWib, sebutHari } from "./waktu";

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
