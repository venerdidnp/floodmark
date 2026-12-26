import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Catatan, Kejadian } from "../api";
import { labelDicek, tinggiAir } from "../teks";
import { tanggalLengkap } from "../waktu";
import { Bagian } from "./Bagian";
import { Ikon } from "./Ikon";

interface Props { adaDesa: boolean; kejadian: Kejadian | null; gagal: boolean }
const AWAL = 3;

/** Kalimat pengganti daftar. Gagal dimuat dan belum dikumpulkan tidak boleh terbaca sebagai "tidak ada catatan". */
function pengganti({ adaDesa, kejadian, gagal }: Props): string | null {
  if (!adaDesa) return "Pilih desa untuk melihat catatan banjir.";
  if (gagal) return "Catatan banjir gagal dimuat. Coba lagi sebentar.";
  if (!kejadian) return "Membaca catatan banjir…";
  if (kejadian.catatan.length) return null;
  return kejadian.tercakup ? "Belum ada catatan di sini. Bukan berarti tidak pernah banjir." : "Catatan berita baru dikumpulkan untuk Sidoarjo.";
}

const IsiCatatan = ({ c, awalan = "" }: { c: Catatan; awalan?: string }) => <>
  <div><time dateTime={c.tanggal}>{awalan}{tanggalLengkap(c.tanggal)}</time><span className={`lencana ${c.dicek ? "dicek" : ""}`}>{labelDicek(c.dicek)}</span></div>
  <strong>{tinggiAir(c)}</strong>
  {c.catatan && <p>{c.catatan}</p>}
  <p>Sumber: <a href={c.url} target="_blank" rel="noopener noreferrer">{c.sumber}</a></p>
</>;

/** Catatan terbaru satu desa, untuk kartu di layar Peta. */
export function CatatanTerbaru(p: Props) {
  const kosong = pengganti(p), catatan = p.kejadian?.catatan ?? [];
  if (kosong) return <p className="redup">{kosong}</p>;
  // Satu banjir bisa diberitakan beberapa kali, jadi yang dihitung catatannya, bukan banjirnya.
  return <div className="catatan-isi"><IsiCatatan c={catatan[0]!} awalan="Tercatat " />{catatan.length > 1 && <p>Ini yang terbaru dari {catatan.length} catatan banjir.</p>}</div>;
}

export function CatatanBanjir({ onDesa, onPeta, ...p }: Props & { onDesa?: (adm4: string, nama: string) => void; onPeta?: () => void }) {
  const daftar = useRef<HTMLUListElement>(null);
  const [dibuka, setDibuka] = useState(""); // adm4 yang daftarnya dibuka penuh, jadi desa lain mulai dari 3 terbaru lagi
  const { catatan = [], sekitar = [] } = p.kejadian ?? {};
  const adm4 = catatan[0]?.adm4, semua = dibuka === adm4, kosong = pengganti(p);
  const ubah = () => {
    if (semua) { setDibuka(""); return; }
    flushSync(() => setDibuka(adm4!));
    // Pengguna keyboard lanjut dari catatan pertama yang baru muncul, bukan dari bawah daftar.
    (daftar.current?.children[AWAL] as HTMLElement | undefined)?.focus({ preventScroll: true });
  };
  return (
    <Bagian judul="Catatan banjir di desa ini">
      <div className="kartu">
        {kosong ? <p className="redup">{kosong}</p> : <>
          <h3>{catatan.length} catatan banjir</h3>
          <ul className="catatan" ref={daftar}>
            {(semua ? catatan : catatan.slice(0, AWAL)).map((c) => (
              <li key={c.tanggal + c.url} className="catatan-isi" tabIndex={-1}><IsiCatatan c={c} /></li>
            ))}
          </ul>
          {catatan.length > AWAL && <button className="tombol sekunder" onClick={ubah}>{semua ? "Tampilkan 3 terbaru" : "Lihat semua"}</button>}
        </>}
        {onPeta && <button className="tombol sekunder" onClick={onPeta}><Ikon nama="peta" ukuran={20} />Lihat di peta</button>}
        {sekitar.length > 0 && <div className="sekitar">
          <h3>Desa lain di kecamatan ini yang punya catatan</h3>
          <ul>{sekitar.map((d) => <li key={d.adm4}>{onDesa ? <button onClick={() => onDesa(d.adm4, d.desa)}>{d.desa} ({d.jumlah})</button> : `${d.desa} (${d.jumlah})`}</li>)}</ul>
        </div>}
      </div>
    </Bagian>
  );
}
