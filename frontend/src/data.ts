import { useCallback, useEffect, useRef, useState } from "react";
import { ambilDesaTercatat, ambilKejadian, ambilRiwayat, ambilStatus, type Desa, type DesaTercatat, type Kejadian, type Riwayat, type Status, type Tingkat, type Titik } from "./api";
import { isiPanel } from "./teks";

const AWAL: Desa = { adm4: "35.15.06.2010", desa: "Kedungbanteng", kecamatan: "Tanggulangin", kotkab: "Kabupaten Sidoarjo" };

export function useDesa() {
  const [desa, setDesa] = useState<Desa>(() => {
    try { return JSON.parse(localStorage.getItem("desa") ?? "null") ?? AWAL; } catch { return AWAL; }
  });
  const [dipilihSendiri, setDipilihSendiri] = useState(() => { try { return !!localStorage.getItem("desa"); } catch { return false; } });
  const simpan = useCallback((d: Desa) => {
    setDesa(d); setDipilihSendiri(true);
    try { localStorage.setItem("desa", JSON.stringify(d)); } catch { /* mode privat: cukup di memori */ }
  }, []);
  return [desa, simpan, dipilihSendiri] as const;
}

/** ?simulasi=bahaya menampilkan keadaan yang jarang terjadi, untuk uji tampilan. */
export const simulasi = new URLSearchParams(location.search).get("simulasi") as Tingkat | null;
const URUTAN: Tingkat[] = ["normal", "tidak-diketahui", "info", "waspada", "bahaya"];

function buatSimulasi(s: Status, tingkat: Tingkat): Status {
  const sampai = new Date(); sampai.setHours(sampai.getHours() + 3, 0, 0, 0);
  const besok = new Date(Date.now() + 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  return {
    ...s, tingkat, masalah: tingkat === "tidak-diketahui" ? ["Peringatan dini BMKG tidak bisa dibaca."] : [],
    peringatan: tingkat === "waspada" ? { judul: "Hujan Lebat dan Petir", mulai: s.diperbarui, sampai: sampai.toISOString() } : null,
    hujanLebat: tingkat === "info" ? { tanggal: besok, jam: "15.00", keterangan: "Hujan Lebat" } : null,
  };
}

export function useStatus(desa: Desa) {
  const [hasil, setHasil] = useState<{ adm4: string; status: Status | null; gagal: boolean }>({ adm4: "", status: null, gagal: false });
  const lalu = useRef<{ adm4: string; tingkat: Tingkat } | null>(null);

  useEffect(() => {
    const batal = new AbortController();
    const muat = async () => {
      try {
        let s = await ambilStatus(desa.adm4, batal.signal);
        if (simulasi) s = buatSimulasi(s, simulasi);
        setHasil({ adm4: desa.adm4, status: s, gagal: false });
        const naik = lalu.current?.adm4 === desa.adm4 && URUTAN.indexOf(s.tingkat) > URUTAN.indexOf(lalu.current.tingkat);
        if (naik && s.tingkat !== "tidak-diketahui") beriTahu(s, desa);
        lalu.current = { adm4: desa.adm4, tingkat: s.tingkat };
      } catch {
        // Jangan biarkan status lama terlihat seolah masih berlaku.
        if (!batal.signal.aborted) setHasil({ adm4: desa.adm4, status: null, gagal: true });
      }
    };
    muat();
    const jeda = setInterval(muat, 3 * 60_000);
    const lagi = () => { if (document.visibilityState === "visible") muat(); };
    document.addEventListener("visibilitychange", lagi);
    window.addEventListener("online", muat);
    return () => { batal.abort(); clearInterval(jeda); document.removeEventListener("visibilitychange", lagi); window.removeEventListener("online", muat); };
  }, [desa]);

  const cocok = hasil.adm4 === desa.adm4;
  return { status: cocok ? hasil.status : null, gagal: cocok && hasil.gagal };
}

function beriTahu(s: Status, desa: Desa) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const { judul, isi } = isiPanel(s, null);
  try { new Notification(`${judul} (${desa.desa})`, { body: isi, icon: "/ikon.svg", tag: "siaga", requireInteraction: s.tingkat !== "info" }); }
  catch { /* Chrome Android butuh push lewat service worker, menyusul */ }
}

/** Letak desa hanya ada di jawaban BMKG, jadi diingat supaya riwayat tetap terbuka saat BMKG bermasalah. */
export function letakDesa(desa: Desa, status: Status | null): { lat: number; lon: number } | null {
  const kunci = `letak:${desa.adm4}`;
  try {
    if (status?.lokasi) {
      const { lat, lon } = status.lokasi;
      localStorage.setItem(kunci, JSON.stringify({ lat, lon }));
      return { lat, lon };
    }
    return JSON.parse(localStorage.getItem(kunci) ?? "null");
  } catch { return status?.lokasi ?? null; }
}

export function useRiwayat(titik: { lat: number; lon: number } | null) {
  const [hasil, setHasil] = useState<{ kunci: string; riwayat: Riwayat | null; gagal: boolean } | null>(null);
  const kunci = titik ? `${titik.lat},${titik.lon}` : "";
  useEffect(() => {
    if (!titik) return;
    const batal = new AbortController();
    ambilRiwayat(titik.lat, titik.lon, batal.signal)
      .then((riwayat) => setHasil({ kunci, riwayat, gagal: false }))
      .catch(() => { if (!batal.signal.aborted) setHasil({ kunci, riwayat: null, gagal: true }); });
    return () => batal.abort();
  }, [kunci]);
  const cocok = hasil?.kunci === kunci && kunci !== "";
  return { riwayat: cocok ? hasil!.riwayat : null, gagal: cocok && hasil!.gagal };
}

/** Catatan banjir satu desa. adm4 null berarti titiknya tidak punya desa. */
export function useKejadian(adm4: string | null) {
  const [hasil, setHasil] = useState<{ adm4: string; kejadian: Kejadian | null; gagal: boolean } | null>(null);
  useEffect(() => {
    if (!adm4) return;
    const batal = new AbortController();
    ambilKejadian(adm4, batal.signal)
      .then((kejadian) => setHasil({ adm4, kejadian, gagal: false }))
      .catch(() => { if (!batal.signal.aborted) setHasil({ adm4, kejadian: null, gagal: true }); });
    return () => batal.abort();
  }, [adm4]);
  const cocok = !!adm4 && hasil?.adm4 === adm4;
  return { kejadian: cocok ? hasil!.kejadian : null, gagal: cocok && hasil!.gagal };
}

/** Desa yang punya catatan, untuk titik dan daftar di peta. Diambil saat peta pertama kali terlihat. */
export function useDesaTercatat(perlu: boolean) {
  const [daftar, setDaftar] = useState<DesaTercatat[] | null>(null);
  const [gagal, setGagal] = useState(false);
  const muat = useCallback(() => { ambilDesaTercatat().then((d) => { setDaftar(d); setGagal(false); }, () => setGagal(true)); }, []);
  useEffect(() => {
    if (!perlu || daftar) return;
    muat(); addEventListener("online", muat);
    return () => removeEventListener("online", muat);
  }, [perlu, !daftar]);
  return { daftar, gagal: gagal && !daftar, muat };
}
export type DaftarPeta = ReturnType<typeof useDesaTercatat>;
export const titikDesa = ({ adm4, desa, kecamatan, kotkab, lat, lon }: DesaTercatat): Titik | null =>
  lat == null || lon == null ? null : { nama: desa, lat, lon, desa: { adm4, desa, kecamatan, kotkab } };

export function useLayarLebar() {
  const [lebar, setLebar] = useState(() => matchMedia("(min-width: 960px)").matches);
  useEffect(() => {
    const m = matchMedia("(min-width: 960px)"), ubah = () => setLebar(m.matches);
    m.addEventListener("change", ubah);
    return () => m.removeEventListener("change", ubah);
  }, []);
  return lebar;
}
