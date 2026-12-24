// Membaca riwayat genangan dari GeoTIFF hasil Earth Engine (lihat gee/riwayat_genangan.js).
// Band: y2014 ... y2026 = berapa bulan di tahun itu yang ada genangannya,
//       citra = jumlah citra (0 = tidak dinilai, misalnya sungai dan tambak), beda_cm = tinggi tanah dibanding sekitarnya, sawah = 1 bila sawah.
import { existsSync } from "node:fs";
import { fromFile, type GeoTIFFImage } from "geotiff";
import { PNG } from "pngjs";
import { berkasData } from "./berkas.js";

export type Riwayat =
  | { tersedia: false; alasan: "belum-diolah" | "di-luar-area" }
  | { tersedia: true; contoh: boolean; total: number; citra: number; tahun: { tahun: number; kali: number }[]; bedaCm: number; sawah: boolean };

const ASLI = berkasData("riwayat.tif");
const CONTOH = berkasData("riwayat_contoh.tif");
export const pakaiContoh = !existsSync(ASLI);
const berkas = pakaiContoh ? CONTOH : ASLI;

interface Data { gambar: GeoTIFFImage; nama: string[]; kotak: [number, number, number, number]; w: number; h: number }
let data: Promise<Data | null> | undefined;

function buka(): Promise<Data | null> {
  return (data ??= (async () => {
    if (!existsSync(berkas)) return null;
    const gambar = await (await fromFile(berkas)).getImage();
    if (gambar.getGeoKeys()?.GeographicTypeGeoKey !== 4326) throw new Error(`${berkas} harus memakai EPSG:4326`);
    const nama: string[] = [];
    for (let i = 0; i < gambar.getSamplesPerPixel(); i++) nama.push(String((await gambar.getGDALMetadata(i))?.DESCRIPTION ?? ""));
    for (const wajib of ["citra", "beda_cm", "sawah"]) if (!nama.includes(wajib)) throw new Error(`Band "${wajib}" tidak ada di ${berkas}`);
    return { gambar, nama, kotak: gambar.getBoundingBox() as Data["kotak"], w: gambar.getWidth(), h: gambar.getHeight() };
  })());
}

export async function riwayatDiTitik(lat: number, lon: number): Promise<Riwayat> {
  const d = await buka();
  if (!d) return { tersedia: false, alasan: "belum-diolah" };
  const [barat, selatan, timur, utara] = d.kotak;
  const x = Math.floor(((lon - barat) / (timur - barat)) * d.w), y = Math.floor(((utara - lat) / (utara - selatan)) * d.h);
  if (x < 0 || y < 0 || x >= d.w || y >= d.h) return { tersedia: false, alasan: "di-luar-area" };
  const piksel = await d.gambar.readRasters({ window: [x, y, x + 1, y + 1] });
  const nilai = Object.fromEntries(d.nama.map((n, i) => [n, Number((piksel[i] as ArrayLike<number>)[0])]));
  if (!nilai.citra || nilai.citra < 0) return { tersedia: false, alasan: "di-luar-area" };
  const tahun = d.nama.filter((n) => /^y\d{4}$/.test(n)).map((n) => ({ tahun: Number(n.slice(1)), kali: Math.max(0, nilai[n]!) }));
  return {
    tersedia: true, contoh: pakaiContoh, tahun, citra: nilai.citra, bedaCm: nilai.beda_cm!, sawah: nilai.sawah === 1,
    total: tahun.reduce((a, t) => a + t.kali, 0),
  };
}

// Batas warna harus sama dengan legenda di frontend/src/komponen/Legenda.tsx
const WARNA: [batas: number, r: number, g: number, b: number][] = [[10, 27, 107, 176], [5, 98, 168, 221], [1, 181, 215, 240]];
let lapisan: Promise<{ png: Buffer; kotak: Data["kotak"]; contoh: boolean } | null> | undefined;

/** Seluruh peta genangan sebagai satu gambar PNG untuk ditumpuk di atas peta. */
export function petaGenangan() {
  return (lapisan ??= (async () => {
    const d = await buka();
    if (!d) return null;
    const band = d.nama.flatMap((n, i) => (/^y\d{4}$/.test(n) ? [i] : []));
    const raster = (await d.gambar.readRasters({ samples: band })) as unknown as ArrayLike<number>[];
    const png = new PNG({ width: d.w, height: d.h });
    for (let i = 0; i < d.w * d.h; i++) {
      let total = 0;
      for (const r of raster) total += Math.max(0, r[i]!);
      const w = WARNA.find(([batas]) => total >= batas);
      if (w) png.data.set([w[1], w[2], w[3], 205], i * 4);
    }
    return { png: PNG.sync.write(png), kotak: d.kotak, contoh: pakaiContoh };
  })());
}
