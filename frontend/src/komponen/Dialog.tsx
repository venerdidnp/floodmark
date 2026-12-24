import { useEffect, useRef, useState, type ReactNode } from "react";
import { NOMOR } from "../teks";
import { Ikon } from "./Ikon";

export function Dialog({ judul, onTutup, children }: { judul: string; onTutup: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onTutup} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }} aria-label={judul}>
      <div className="dialog-isi">
        <header><h2>{judul}</h2><button className="ikon-tombol" aria-label="Tutup" onClick={() => ref.current?.close()}><Ikon nama="tutup" /></button></header>
        {children}
      </div>
    </dialog>
  );
}

const posisi = () => new Promise<GeolocationPosition>((ok, gagal) =>
  navigator.geolocation ? navigator.geolocation.getCurrentPosition(ok, gagal, { enableHighAccuracy: true, timeout: 10_000 }) : gagal());

/** Mengirim pesan plus lokasi lewat menu bagikan HP, atau WhatsApp kalau menunya tidak ada. */
export async function kabari(pesan: string): Promise<string> {
  let lokasi = "";
  try { const { coords: c } = await posisi(); lokasi = ` Lokasiku: https://maps.google.com/?q=${c.latitude.toFixed(5)},${c.longitude.toFixed(5)}`; } catch { /* tetap kirim tanpa lokasi */ }
  const text = pesan + lokasi;
  if (navigator.share) { try { await navigator.share({ text }); } catch { return ""; } }
  else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  return lokasi ? "" : "Lokasimu tidak terbaca, jadi tulis alamatmu di pesan.";
}

export function DialogBantuan({ onTutup }: { onTutup: () => void }) {
  const [pesan, setPesan] = useState("");
  return (
    <Dialog judul="Minta bantuan" onTutup={onTutup}>
      <ul className="nomor">
        {NOMOR.map((n) => <li key={n.nomor}><a className="tombol darurat" href={`tel:${n.nomor}`}><Ikon nama="telepon" /><span>{n.nama}</span><b>{n.nomor}</b></a></li>)}
      </ul>
      <p className="redup">Sebutkan alamat, jumlah orang, dan siapa yang sakit atau lansia.</p>
      <button className="tombol sekunder" onClick={async () => setPesan(await kabari("Aku butuh bantuan karena banjir."))}><Ikon nama="bagikan" />Kirim lokasiku ke keluarga</button>
      {pesan && <p role="status">{pesan}</p>}
    </Dialog>
  );
}
