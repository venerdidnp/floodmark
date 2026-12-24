import { useEffect, useState } from "react";
import { DaftarLangkah } from "../komponen/Bagian";
import { Ikon } from "../komponen/Ikon";
import { NOMOR, PANDUAN } from "../teks";

export function Panduan() {
  const [dibaca, setDibaca] = useState("");
  const bisa = "speechSynthesis" in window;
  useEffect(() => () => { if (bisa) speechSynthesis.cancel(); }, []);
  const bacakan = (p: (typeof PANDUAN)[number]) => {
    speechSynthesis.cancel();
    if (dibaca === p.id) { setDibaca(""); return; }
    const u = new SpeechSynthesisUtterance(`${p.judul}. ${p.langkah.map((l, i) => `${i + 1}. ${l.judul}. ${l.isi}`).join(" ")}`);
    u.lang = "id-ID"; u.rate = 0.95; u.onend = u.onerror = () => setDibaca((d) => (d === p.id ? "" : d));
    setDibaca(p.id); speechSynthesis.speak(u);
  };
  return (
    <div className="isi sempit">
      <div className="hasil"><h1>Panduan banjir</h1><p className="redup">Setelah pernah dibuka, halaman ini tetap bisa dibaca tanpa internet.</p></div>
      <div className="lipatan">
        {PANDUAN.map((p) => (
          <details key={p.id} className="kartu" name="panduan" open={p.id === "naik"}>
            <summary><Ikon nama={p.ikon} /><h2>{p.judul}</h2><Ikon nama="bawah" /></summary>
            <DaftarLangkah langkah={p.langkah} />
            {bisa && <button className="tombol sekunder" onClick={() => bacakan(p)}><Ikon nama={dibaca === p.id ? "berhenti" : "suara"} ukuran={20} />{dibaca === p.id ? "Berhenti" : "Bacakan langkahnya"}</button>}
          </details>
        ))}
      </div>
      <div className="tiga">{NOMOR.map((n) => <a key={n.nomor} className="tombol darurat" href={`tel:${n.nomor}`} aria-label={`Telepon ${n.nama} ${n.nomor}`}><Ikon nama="telepon" ukuran={20} />{n.nomor}</a>)}</div>
      <p className="kecil redup">Isi panduan mengacu pada <a href="https://sma.kemdikbud.go.id/data/files/buku/Buku_Saku_Siaga_Bencana_bnpb_2019.pdf" target="_blank" rel="noreferrer">Buku Saku BNPB</a>. Aplikasi ini pelengkap. Ikuti selalu arahan petugas di lapangan.</p>
    </div>
  );
}
