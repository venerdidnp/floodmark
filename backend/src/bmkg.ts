// Semua urusan dengan data terbuka BMKG ada di file ini.
// Dokumentasi: https://www.bmkg.go.id/data/prakiraan-cuaca dan https://www.bmkg.go.id/data/cap
// BMKG membatasi 60 permintaan per menit per IP, jadi setiap hasil disimpan sementara.
import { XMLParser } from "fast-xml-parser";
import { denganCache } from "./cache.js";

const ALAMAT = process.env.BMKG_URL ?? "https://www.bmkg.go.id";
const MENIT = 60_000;

export interface Lokasi { adm4: string; desa: string; kecamatan: string; kotkab: string; lat: number; lon: number }
export interface JamCuaca { waktu: string; tanggal: string; jam: string; suhu: number; keterangan: string }
export interface Cuaca { lokasi: Lokasi; jam: JamCuaca[] }
export type Titik = [lat: number, lon: number];
export interface Peringatan {
  judul: string; mulai: string; sampai: string;
  kecamatan: string[]; area: Titik[][];
}

async function ambil(jalur: string): Promise<string> {
  const url = jalur.startsWith("http") ? jalur : ALAMAT + jalur;
  const r = await fetch(url, { signal: AbortSignal.timeout(10_000), headers: { "User-Agent": "floodmark/0.1" } });
  if (!r.ok) throw new Error(`BMKG menjawab ${r.status} untuk ${url}`);
  return r.text();
}

export const ambilCuaca = (adm4: string) =>
  denganCache(`cuaca:${adm4}`, 30 * MENIT, async () => bacaCuaca(JSON.parse(await ambil(`/publik/cuaca/${adm4}`))));

export function bacaCuaca(data: any): Cuaca {
  const l = data.lokasi;
  const hari: any[][] = data.data?.[0]?.cuaca ?? [];
  const jam = hari.flat().filter(Boolean).map((c): JamCuaca => {
    const [tanggal = "", pukul = ""] = String(c.local_datetime).split(" ");
    return { waktu: c.datetime, tanggal, jam: pukul.slice(0, 5).replace(":", "."), suhu: c.t, keterangan: c.weather_desc };
  });
  if (!jam.length) throw new Error("Prakiraan BMKG kosong");
  return { lokasi: { adm4: l.adm4, desa: l.desa, kecamatan: l.kecamatan, kotkab: l.kotkab, lat: l.lat, lon: l.lon }, jam };
}

const xml = new XMLParser({ ignoreAttributes: true, parseTagValue: false, isArray: (n) => ["item", "area", "polygon"].includes(n) });

/** Peringatan dini yang sedang berlaku untuk satu provinsi. */
export const ambilPeringatan = (provinsi: string) =>
  denganCache(`peringatan:${provinsi}`, 3 * MENIT, async () => {
    const daftar: any[] = xml.parse(await ambil("/alerts/nowcast/id"))?.rss?.channel?.item ?? [];
    const cocok = daftar.filter((i) => String(i.title).endsWith(` di ${provinsi}`));
    return Promise.all(cocok.map(async (i) => bacaPeringatan(await ambil(new URL(i.link).pathname))));
  });

export function bacaPeringatan(isi: string): Peringatan {
  const info = xml.parse(isi)?.alert?.info;
  if (!info?.expires) throw new Error("Isi peringatan BMKG tidak dikenali");
  const daftar = /khususnya di (.+?)\. Kondisi/.exec(info.description ?? "")?.[1] ?? "";
  const area = (info.area ?? []).flatMap((a: any) => a.polygon ?? []).map((p: string) =>
    p.trim().split(/\s+/).map((t) => t.split(",").map(Number) as Titik));
  return {
    judul: info.event ?? info.headline, mulai: info.effective, sampai: info.expires,
    kecamatan: daftar.split(",").map((k) => k.trim()).filter(Boolean), area,
  };
}
