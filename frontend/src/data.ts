import { useCallback, useEffect, useState } from "react";
import { ambilRiwayat, ambilStatus, type Desa, type Riwayat, type Status } from "./api";

const AWAL: Desa = { adm4: "35.24.21.2001", desa: "Geger", kecamatan: "Turi", kotkab: "Kabupaten Lamongan" };

export function useDesa() {
  const [desa, setDesa] = useState<Desa>(() => {
    try { return JSON.parse(localStorage.getItem("desa") ?? "null") ?? AWAL; } catch { return AWAL; }
  });
  const simpan = useCallback((d: Desa) => {
    setDesa(d);
    try { localStorage.setItem("desa", JSON.stringify(d)); } catch { /* mode privat: cukup di memori */ }
  }, []);
  return [desa, simpan] as const;
}

export function useStatus(desa: Desa) {
  const [hasil, setHasil] = useState<{ adm4: string; status: Status | null; gagal: boolean }>({ adm4: "", status: null, gagal: false });

  useEffect(() => {
    const batal = new AbortController();
    const muat = async () => {
      try {
        const s = await ambilStatus(desa.adm4, batal.signal);
        setHasil({ adm4: desa.adm4, status: s, gagal: false });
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

export function useLayarLebar() {
  const [lebar, setLebar] = useState(() => matchMedia("(min-width: 960px)").matches);
  useEffect(() => {
    const m = matchMedia("(min-width: 960px)"), ubah = () => setLebar(m.matches);
    m.addEventListener("change", ubah);
    return () => m.removeEventListener("change", ubah);
  }, []);
  return lebar;
}
