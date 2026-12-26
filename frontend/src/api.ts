export type Tingkat = "normal" | "info" | "waspada" | "bahaya" | "tidak-diketahui";
export interface Desa { adm4: string; desa: string; kecamatan: string; kotkab: string }
/** `desa` hanya terisi kalau titiknya berasal dari pilihan desa. Titik dari ketukan peta atau GPS tidak punya desa, dan jangan ditebak. */
export interface Titik { nama: string; lat: number; lon: number; desa?: Desa }
export interface Status {
  tingkat: Tingkat;
  lokasi: (Desa & { lat: number; lon: number }) | null;
  peringatan: { judul: string; mulai: string; sampai: string } | null;
  hujanLebat: { tanggal: string; jam: string; keterangan: string } | null;
  berikutnya: { tanggal: string; jam: string; keterangan: string } | null;
  hari: { tanggal: string; keterangan: string; lebat: boolean }[];
  masalah: string[];
  diperbarui: string;
}
export type Riwayat =
  | { tersedia: false; alasan: "belum-tersedia" | "di-luar-area" }
  | { tersedia: true; contoh: boolean; total: number; citra: number; tahun: { tahun: number; kali: number }[]; bedaCm: number; sawah: boolean };
export interface Catatan {
  adm4: string; tanggal: string; minCm: number | null; maksCm: number | null; kisaranKecamatan: string | null;
  sumber: string; url: string; dicek: boolean; catatan: string | null;
}
export interface Kejadian { tercakup: boolean; catatan: Catatan[]; sekitar: { adm4: string; desa: string; jumlah: number }[] }
/** Satu desa di peta. Tinggi air dan `dicek` dari catatan terbarunya. */
export interface DesaTercatat extends Desa, Pick<Catatan, "minCm" | "maksCm" | "kisaranKecamatan" | "dicek"> { lat: number | null; lon: number | null; jumlah: number; terbaru: string }
export interface TitikEvakuasi { nama: string; lat: number; lon: number; sumber: string; telepon?: string }
export type Genangan = { tersedia: false } | { tersedia: true; kotak: [number, number, number, number]; contoh: boolean; gambar: string };

async function ambil<T>(url: string, batal?: AbortSignal): Promise<T> {
  const r = await fetch(url, { signal: batal });
  if (!r.ok) throw new Error(`Server menjawab ${r.status}`);
  return r.json();
}
export const cariDesa = (q: string, s?: AbortSignal) => ambil<Desa[]>(`/api/lokasi?q=${encodeURIComponent(q)}`, s);
export const ambilStatus = (adm4: string, s?: AbortSignal) => ambil<Status>(`/api/status/${adm4}`, s);
export const ambilKejadian = (adm4: string, s?: AbortSignal) => ambil<Kejadian>(`/api/kejadian/${adm4}`, s);
export const ambilDesaTercatat = () => ambil<DesaTercatat[]>("/api/kejadian");
export const ambilRiwayat = (lat: number, lon: number, s?: AbortSignal) => ambil<Riwayat>(`/api/riwayat?lat=${lat}&lon=${lon}`, s);
export const ambilGenangan = () => ambil<Genangan>("/api/genangan");
export const ambilEvakuasi = () => ambil<TitikEvakuasi[]>("/api/evakuasi");
