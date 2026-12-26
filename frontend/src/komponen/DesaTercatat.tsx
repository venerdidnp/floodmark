import type { DesaTercatat } from "../api";
import type { DaftarPeta } from "../data";
import { labelDicek, tinggiAir } from "../teks";
import { masihBaru, tanggalLengkap } from "../waktu";
import { Ikon } from "./Ikon";

const Tanda = ({ baru }: { baru: boolean }) => <i data-tanda={baru ? "baru" : "lama"} aria-hidden="true" />;

/** Arti titik di peta. Kalau daftarnya gagal dimuat, peta tanpa titik tidak boleh terbaca sebagai "tidak ada catatan". */
export function Keterangan({ gagal, muat, terbuka = false }: Pick<DaftarPeta, "gagal" | "muat"> & { terbuka?: boolean }) {
  if (gagal) return (
    <div className="keterangan" role="alert">
      <p><strong>Catatan banjir gagal dimuat.</strong> Titik dan daftarnya belum tampil. Bukan berarti tidak ada catatan.</p>
      <button className="tombol sekunder" onClick={muat}>Coba lagi</button>
    </div>
  );
  return (
    <details className="keterangan" open={terbuka}>
      <summary><span><span><Tanda baru />Tercatat 30 hari terakhir</span><span><Tanda baru={false} />Tercatat lebih lama</span><small>Bukan kondisi saat ini</small></span><Ikon nama="bawah" ukuran={20} /></summary>
      <p>Catatan dari berita dan BPBD, bukan kondisi saat ini. Daerah tanpa titik bukan berarti tidak pernah banjir.</p>
      <p>Angka di lingkaran adalah jumlah desa yang berdekatan. Lingkarannya penuh kalau ada desa yang tercatat 30 hari terakhir.</p>
    </details>
  );
}

/** Isi yang sama dengan titik di peta, untuk yang tidak bisa memakai petanya. */
export function DaftarDesa({ daftar, dipilih, onPilih }: { daftar: DesaTercatat[]; dipilih?: string; onPilih: (d: DesaTercatat) => void }) {
  return (
    <section className="daftar-desa">
      <h2>Daftar per kecamatan</h2>
      {[...new Set(daftar.map((d) => d.kecamatan))].map((k) => {
        const isi = daftar.filter((d) => d.kecamatan === k);
        return (
          <details key={k}>
            <summary><span><strong>{k}</strong> {isi.length} desa</span><Ikon nama="bawah" ukuran={20} /></summary>
            <ul>{isi.map((d) => (
              <li key={d.adm4}><button aria-current={d.adm4 === dipilih || undefined} onClick={() => onPilih(d)}>
                <Tanda baru={masihBaru(d.terbaru)} />
                <span><strong>{d.desa}</strong> <span>Tercatat {tanggalLengkap(d.terbaru)}. {tinggiAir(d)}. {labelDicek(d.dicek)}.</span></span>
              </button></li>
            ))}</ul>
          </details>
        );
      })}
    </section>
  );
}
