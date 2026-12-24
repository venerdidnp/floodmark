import { useCallback, useEffect, useState } from "react";
import { ambilStatus, type Desa, type Status } from "./api";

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
