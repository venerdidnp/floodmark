// Catatan banjir per desa dari berita dan laporan BPBD. Cara menambahnya ada di README.
import { readFileSync } from "node:fs";
import { berkasData } from "./berkas.js";
import { bacaLetak } from "./letak.js";
import { cariKode, type Desa, type Kecamatan } from "./lokasi.js";

export interface Catatan {
  adm4: string; tanggal: string;
  minCm: number | null; maksCm: number | null; kisaranKecamatan: string | null; // null = tidak disebut sumbernya
  sumber: string; url: string; dicek: boolean; catatan: string | null;
}
/** Satu desa di peta. Tinggi air dan dicek dari catatan terbarunya. lat dan lon null = letaknya belum diambil. */
export interface DesaTercatat extends Desa, Pick<Catatan, "minCm" | "maksCm" | "kisaranKecamatan" | "dicek"> { lat: number | null; lon: number | null; jumlah: number; terbaru: string }
export interface Kejadian { tercakup: boolean; catatan: Catatan[]; sekitar: { adm4: string; desa: string; jumlah: number }[] }

// Baru Sidoarjo yang beritanya dikumpulkan. Di luar itu, kosong berarti belum dicari, bukan tidak ada.
const CAKUPAN = "35.15.";

/** Dibaca ulang tiap diminta: data baru langsung tampil, dan salah ketik di sini tidak mematikan status BMKG. */
export const bacaCatatan = (): Catatan[] => JSON.parse(readFileSync(berkasData("kejadian.json"), "utf8"));

export function kejadianDesa({ adm4 }: Desa, semua = bacaCatatan()): Kejadian {
  const kecamatan = adm4.slice(0, adm4.lastIndexOf(".") + 1);
  const jumlah = new Map<string, number>();
  for (const c of semua) if (c.adm4 !== adm4 && c.adm4.startsWith(kecamatan)) jumlah.set(c.adm4, (jumlah.get(c.adm4) ?? 0) + 1);
  return {
    tercakup: adm4.startsWith(CAKUPAN),
    catatan: semua.filter((c) => c.adm4 === adm4).sort((a, b) => b.tanggal.localeCompare(a.tanggal)),
    sekitar: [...jumlah].map(([kode, n]) => ({ adm4: kode, desa: cariKode(kode)?.desa ?? kode, jumlah: n }))
      .sort((a, b) => b.jumlah - a.jumlah || a.desa.localeCompare(b.desa)),
  };
}

/** Desa yang punya catatan di satu kecamatan, terbanyak dulu. */
export function kejadianKecamatan({ kode, desa }: Kecamatan, semua = bacaCatatan()) {
  return {
    tercakup: `${kode}.`.startsWith(CAKUPAN),
    catatan: desa.map((d) => ({ adm4: d.adm4, desa: d.desa, tanggal: semua.filter((c) => c.adm4 === d.adm4).map((c) => c.tanggal).sort() })).filter((d) => d.tanggal.length)
      .map(({ tanggal, ...d }) => ({ ...d, jumlah: tanggal.length, terbaru: tanggal.at(-1)! })).sort((a, b) => b.jumlah - a.jumlah || a.desa.localeCompare(b.desa)),
  };
}

/** Semua desa yang punya catatan, urut kecamatan lalu nama desa. */
export function desaTercatat(semua = bacaCatatan(), letak = bacaLetak()): DesaTercatat[] {
  return [...new Set(semua.map((c) => c.adm4))].flatMap((adm4) => {
    const desa = cariKode(adm4), titik = letak.find((l) => l.adm4 === adm4);
    if (!desa) return []; // kode yang salah tulis sudah ditangkap tes
    const { catatan } = kejadianDesa(desa, semua), { tanggal, minCm, maksCm, kisaranKecamatan, dicek } = catatan[0]!;
    return [{ ...desa, lat: titik?.lat ?? null, lon: titik?.lon ?? null, jumlah: catatan.length, terbaru: tanggal, minCm, maksCm, kisaranKecamatan, dicek }];
  }).sort((a, b) => a.kecamatan.localeCompare(b.kecamatan) || a.desa.localeCompare(b.desa));
}
