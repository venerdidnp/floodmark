import type { ReactNode } from "react";
import type { Riwayat } from "../api";
import type { Langkah } from "../teks";
import { Ikon } from "./Ikon";

export const Bagian = ({ judul, children }: { judul: string; children: ReactNode }) => <section className="bagian"><h2>{judul}</h2>{children}</section>;

export const DaftarLangkah = ({ langkah }: { langkah: Langkah[] }) => (
  <ol className="langkah">
    {langkah.map((l) => <li key={l.judul}><Ikon nama={l.ikon} ukuran={28} /><div><strong>{l.judul}</strong><span>{l.isi}</span></div></li>)}
  </ol>
);

export const LencanaContoh = () => <span className="lencana">Data contoh, bukan data asli</span>;

export function GrafikTahun({ riwayat }: { riwayat: Extract<Riwayat, { tersedia: true }> }) {
  const puncak = Math.max(2, ...riwayat.tahun.map((t) => t.kali));
  return (
    <div className="grafik" role="img" aria-label={`Genangan terdeteksi per tahun: ${riwayat.tahun.map((t) => `${t.tahun} ${t.kali} kali`).join(", ")}`}>
      {riwayat.tahun.map((t) => (
        <div key={t.tahun}>
          {t.kali > 0 && <b>{t.kali}</b>}
          <i style={{ height: t.kali ? (t.kali / puncak) * 52 : 3 }} data-isi={t.kali === 0 ? "kosong" : t.kali > puncak / 2 ? "sering" : "jarang"} />
          <span>’{String(t.tahun).slice(2)}</span>
        </div>
      ))}
    </div>
  );
}

/** Isi riwayat satelit di Beranda, sama untuk HP dan laptop. */
export const RiwayatSatelit = ({ riwayat, gagal }: { riwayat: Riwayat | null; gagal: boolean }) => riwayat?.tersedia ? <>
  {riwayat.contoh && <LencanaContoh />}
  <h3>{riwayat.total ? `${riwayat.total} kali sejak ${riwayat.tahun[0]!.tahun}` : "Belum ada yang terdeteksi"}</h3>
  <GrafikTahun riwayat={riwayat} />
</> : <TanpaRiwayat riwayat={riwayat} gagal={gagal} />;

/** Kalimat pengganti saat riwayat satelit tidak ada. */
export function TanpaRiwayat({ riwayat, gagal }: { riwayat: Riwayat | null; gagal: boolean }) {
  if (gagal) return <p className="redup">Riwayat genangan gagal dimuat. Coba lagi sebentar.</p>;
  if (!riwayat) return <p className="redup">Membaca riwayat genangan…</p>;
  if (riwayat.tersedia) return null;
  return <p className="redup">{riwayat.alasan === "belum-tersedia" ? "Data satelit belum tersedia. Bukan berarti tidak pernah tergenang." : "Citra satelit untuk titik ini belum diolah, jadi riwayat genangannya belum diketahui."}</p>;
}
