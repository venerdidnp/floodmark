// Letak desa yang punya catatan banjir, untuk titik di peta. Diisi oleh skrip/letak.ts dari lokasi di prakiraan BMKG.
import { readFileSync } from "node:fs";
import { berkasData } from "./berkas.js";
import { cariKode } from "./lokasi.js";

export interface Letak { adm4: string; desa: string; lat: number; lon: number }
export const bacaLetak = (): Letak[] => JSON.parse(readFileSync(berkasData("letak.json"), "utf8"));

// Kotak yang memuat seluruh Kabupaten Sidoarjo, dari batasnya di OpenStreetMap. Catatan banjirnya baru dari sini.
const SIDOARJO = { selatan: -7.58, utara: -7.33, barat: 112.45, timur: 112.89 };
const rapat = (nama: string) => nama.toLowerCase().replace(/[^a-z]/g, "");

/** Alasan satu letak tidak boleh dipakai, atau null kalau tidak ada yang janggal. */
export function masalahLetak(l: Letak, semua: Letak[]): string | null {
  const desa = cariKode(l.adm4), kembar = semua.find((x) => x.adm4 !== l.adm4 && x.lat === l.lat && x.lon === l.lon);
  if (!desa) return "kodenya tidak ada di lokasi.json";
  if (rapat(l.desa) !== rapat(desa.desa)) return `namanya ${l.desa}, padahal di lokasi.json ${desa.desa}`;
  if (!(l.lat > SIDOARJO.selatan && l.lat < SIDOARJO.utara && l.lon > SIDOARJO.barat && l.lon < SIDOARJO.timur)) return `letaknya di luar Sidoarjo (${l.lat}, ${l.lon})`;
  return kembar ? `titiknya sama dengan ${kembar.desa}` : null;
}
