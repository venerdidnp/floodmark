export type Tingkat = "normal" | "info" | "waspada" | "bahaya" | "tidak-diketahui";
export interface Desa { adm4: string; desa: string; kecamatan: string; kotkab: string }
export interface Titik { nama: string; lat: number; lon: number }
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
  | { tersedia: false; alasan: "belum-diolah" | "di-luar-area" }
  | { tersedia: true; contoh: boolean; total: number; citra: number; tahun: { tahun: number; kali: number }[]; bedaCm: number; sawah: boolean };
export interface TitikEvakuasi { nama: string; lat: number; lon: number; sumber: string; telepon?: string }
export type Genangan = { tersedia: false } | { tersedia: true; kotak: [number, number, number, number]; contoh: boolean; gambar: string };

async function ambil<T>(url: string, batal?: AbortSignal): Promise<T> {
  const r = await fetch(url, { signal: batal });
  if (!r.ok) throw new Error(`Server menjawab ${r.status}`);
  return r.json();
}
export const cariDesa = (q: string, s?: AbortSignal) => ambil<Desa[]>(`/api/lokasi?q=${encodeURIComponent(q)}`, s);
export const ambilStatus = (adm4: string, s?: AbortSignal) => ambil<Status>(`/api/status/${adm4}`, s);
export const ambilRiwayat = (lat: number, lon: number, s?: AbortSignal) => ambil<Riwayat>(`/api/riwayat?lat=${lat}&lon=${lon}`, s);
export const ambilGenangan = () => ambil<Genangan>("/api/genangan");
export const ambilEvakuasi = () => ambil<TitikEvakuasi[]>("/api/evakuasi");
