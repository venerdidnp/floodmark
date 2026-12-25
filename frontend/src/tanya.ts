import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

// Menyimpan kunci AI memuat ulang halaman. Panelnya dibuka lagi supaya pengunjung tidak mencarinya.
const INGAT = "tanya-terbuka";
const ingatan = () => { try { return sessionStorage.getItem(INGAT) === "1"; } catch { return false; } };

/** Panel Tanya ada di index.html, di luar React, supaya percakapannya tidak hilang saat layar berganti. */
export function useTanya(lebar: boolean, onBantuan: () => void) {
  const [buka, setBuka] = useState(ingatan);
  const tombol = useRef<HTMLButtonElement>(null);
  const bantuan = useRef(onBantuan); bantuan.current = onBantuan;
  const ganti = (b: boolean) => {
    flushSync(() => setBuka(b));
    (b ? document.getElementById("assistant-heading") : tombol.current)?.focus();
  };
  useEffect(() => {
    const panel = document.getElementById("assistant")!;
    panel.hidden = !buka;
    try { sessionStorage.setItem(INGAT, buka ? "1" : "0"); } catch { /* mode privat: cukup di memori */ }
    if (!buka) return;
    // Di laptop panelnya mulai di bawah menu atas, jadi "Minta bantuan" tetap terlihat.
    const atas = () => panel.style.setProperty("--atas", `${document.querySelector("main")!.getBoundingClientRect().top}px`);
    const klik = (e: MouseEvent) => {
      const aksi = (e.target as Element).closest<HTMLElement>("[data-tanya]")?.dataset.tanya;
      if (aksi === "tutup") ganti(false); else if (aksi === "bantuan") bantuan.current();
    };
    const esc = (e: KeyboardEvent) => {
      // Dialog dan kotak cari punya Esc sendiri.
      if (e.key !== "Escape" || document.querySelector("dialog[open]") || (e.target as Element).closest?.("main")) return;
      const rincian = panel.querySelector<HTMLElement>(".ns-modal:not([hidden]) .ns-modal-close");
      if (rincian) rincian.click(); else ganti(false);
    };
    atas(); addEventListener("resize", atas); panel.addEventListener("click", klik); document.addEventListener("keydown", esc);
    return () => { removeEventListener("resize", atas); panel.removeEventListener("click", klik); document.removeEventListener("keydown", esc); };
  }, [buka, lebar]);
  return { buka, tombol, ganti };
}
