// Menentukan tingkat siaga satu lokasi dari prakiraan dan peringatan BMKG.
//
//   waspada          peringatan dini BMKG sedang berlaku di lokasi ini
//   info             ada prakiraan hujan lebat atau hujan petir dalam 3 hari
//   normal           kedua data berhasil dibaca dan tidak ada yang perlu diwaspadai
//   tidak-diketahui  ada data yang gagal dibaca, jadi kita TIDAK boleh bilang normal
//
// Tingkat "bahaya" butuh laporan banjir yang sudah dicek, dan itu belum ada.
import type { Cuaca, Lokasi, Peringatan, Titik } from "./bmkg.js";

export type Tingkat = "normal" | "info" | "waspada" | "tidak-diketahui";
export interface Hari { tanggal: string; keterangan: string; lebat: boolean }
export interface Status {
  tingkat: Tingkat;
  lokasi: Lokasi | null;
  peringatan: { judul: string; mulai: string; sampai: string } | null;
  hujanLebat: { tanggal: string; jam: string; keterangan: string } | null;
  berikutnya: { tanggal: string; jam: string; keterangan: string } | null;
  hari: Hari[];
  masalah: string[];
  diperbarui: string;
}

const LEBAT = /lebat|petir/i;
const bobot = (k: string) => (/sangat lebat/i.test(k) ? 5 : LEBAT.test(k) ? 4 : /hujan sedang/i.test(k) ? 3 : /hujan/i.test(k) ? 2 : 0);

export function ringkasHari(cuaca: Cuaca): Hari[] {
  return [...kelompokkan(cuaca.jam)].slice(0, 3).map(([tanggal, jam]) => {
    const terburuk = jam.reduce((a, b) => (bobot(b.keterangan) > bobot(a.keterangan) ? b : a));
    // Tanpa hujan, pakai cuaca siang hari supaya "Kabut" dini hari tidak mewakili seharian.
    const siang = jam.find((j) => j.jam >= "11.00" && j.jam <= "15.00") ?? jam[0]!;
    const keterangan = bobot(terburuk.keterangan) ? terburuk.keterangan : siang.keterangan;
    return { tanggal, keterangan, lebat: LEBAT.test(keterangan) };
  });
}

function kelompokkan<T extends { tanggal: string }>(daftar: T[]) {
  const m = new Map<string, T[]>();
  for (const d of daftar) m.set(d.tanggal, [...(m.get(d.tanggal) ?? []), d]);
  return m;
}

/** Apakah titik berada di dalam poligon (ray casting). */
export function diDalam([lat, lon]: Titik, poligon: Titik[]): boolean {
  let dalam = false;
  for (let i = 0, j = poligon.length - 1; i < poligon.length; j = i++) {
    const [yi, xi] = poligon[i]!, [yj, xj] = poligon[j]!;
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dalam = !dalam;
  }
  return dalam;
}

const jarakKm = ([a, b]: Titik, [c, d]: Titik) =>
  Math.hypot((a - c) * 110.6, (b - d) * 111.3 * Math.cos((a * Math.PI) / 180));

/**
 * Titik lokasi hanyalah titik tengah desa, sedangkan poligon bisa kena sebagian desa saja.
 * Karena itu nama kecamatan yang disebut BMKG juga dihitung, asalkan poligonnya memang dekat
 * (nama kecamatan bisa sama di kabupaten lain, misalnya Glagah di Lamongan dan Banyuwangi).
 */
export function kenaPeringatan(p: Peringatan, lok: { kecamatan: string; lat?: number; lon?: number }): boolean {
  const disebut = p.kecamatan.some((k) => k.toLowerCase() === lok.kecamatan.toLowerCase());
  if (lok.lat == null || lok.lon == null) return disebut;
  const titik: Titik = [lok.lat, lok.lon];
  if (p.area.some((a) => diDalam(titik, a))) return true;
  return disebut && (!p.area.length || p.area.some((a) => a.some((t) => jarakKm(t, titik) < 15)));
}

export function hitungStatus(
  cuaca: Cuaca | null, peringatan: Peringatan[] | null, kecamatan: string, kini = new Date(),
): Status {
  const lokasi = cuaca?.lokasi ?? null;
  const berlaku = (peringatan ?? [])
    .filter((p) => new Date(p.sampai) > kini && kenaPeringatan(p, lokasi ?? { kecamatan }))
    .sort((a, b) => b.sampai.localeCompare(a.sampai))[0];
  // Tiap data BMKG mewakili 3 jam, jadi jam yang baru saja lewat masih dihitung.
  const mendatang = (cuaca?.jam ?? []).filter((j) => new Date(j.waktu).getTime() > kini.getTime() - 3 * 3_600_000);
  const lebat = mendatang.find((j) => LEBAT.test(j.keterangan));
  const hujan = mendatang.find((j) => bobot(j.keterangan) > 0);

  const masalah: string[] = [];
  if (!cuaca) masalah.push("Prakiraan cuaca BMKG tidak bisa dibaca.");
  if (!peringatan) masalah.push("Peringatan dini BMKG tidak bisa dibaca.");

  return {
    tingkat: berlaku ? "waspada" : masalah.length ? "tidak-diketahui" : lebat ? "info" : "normal",
    lokasi,
    peringatan: berlaku ? { judul: berlaku.judul, mulai: berlaku.mulai, sampai: berlaku.sampai } : null,
    hujanLebat: lebat ? { tanggal: lebat.tanggal, jam: lebat.jam, keterangan: lebat.keterangan } : null,
    berikutnya: hujan ? { tanggal: hujan.tanggal, jam: hujan.jam, keterangan: hujan.keterangan } : null,
    hari: cuaca ? ringkasHari(cuaca) : [],
    masalah,
    diperbarui: kini.toISOString(),
  };
}
