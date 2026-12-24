import type { Riwayat, Status } from "../api";
import { isiPanel, NAMA_TINGKAT } from "../teks";
import { jamWib } from "../waktu";
import { Ikon, type NamaIkon } from "./Ikon";
import { PapanDuga } from "./PapanDuga";

const IKON: Record<Status["tingkat"], NamaIkon> = { normal: "awan", info: "hujan", waspada: "peringatan", bahaya: "peringatan", "tidak-diketahui": "tanya" };

export function PanelStatus({ status, riwayat, gagal }: { status: Status | null; riwayat: Riwayat | null; gagal: boolean }) {
  if (!status && !gagal) return <section className="panel" aria-busy="true"><PapanDuga tingkat="tidak-diketahui" /><div className="panel-teks"><p className="tingkat">Memuat</p><h1>Mengecek data BMKG…</h1></div></section>;
  const tingkat = status?.tingkat ?? "tidak-diketahui";
  const { judul, isi } = status ? isiPanel(status, riwayat)
    : { judul: "Tidak bisa terhubung", isi: "Status terbaru tidak diketahui. Ini bukan berarti aman. Panduan tetap bisa dibuka." };
  return (
    <section className="panel" aria-live="polite">
      <PapanDuga tingkat={tingkat} />
      <div className="panel-teks">
        <p className="tingkat"><Ikon nama={IKON[tingkat]} ukuran={20} /> {NAMA_TINGKAT[tingkat]}</p>
        <h1>{judul}</h1>
        <p>{isi}</p>
        {status && <p className="kecil">Sumber: BMKG, dicek {jamWib(status.diperbarui)}</p>}
      </div>
    </section>
  );
}
