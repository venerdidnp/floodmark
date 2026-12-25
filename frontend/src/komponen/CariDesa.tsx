import { useEffect, useId, useState } from "react";
import { cariDesa, type Desa } from "../api";
import { Ikon } from "./Ikon";

export function CariDesa({ onPilih, isiAwal = "" }: { onPilih: (d: Desa) => void; isiAwal?: string }) {
  const id = useId();
  const [kata, setKata] = useState(isiAwal);
  const [hasil, setHasil] = useState<Desa[] | null>(null);
  const [sorot, setSorot] = useState(0);
  const [ketik, setKetik] = useState(false);

  // Ikut berganti kalau desanya dipilih dari luar kotak ini, misalnya dari daftar desa sekitar.
  useEffect(() => { setKetik(false); setKata(isiAwal); }, [isiAwal]);
  useEffect(() => {
    if (!ketik || kata.trim().length < 2) { setHasil(null); return; }
    const batal = new AbortController();
    const tunda = setTimeout(() => cariDesa(kata, batal.signal).then((h) => { setHasil(h); setSorot(0); }).catch(() => {}), 180);
    return () => { clearTimeout(tunda); batal.abort(); };
  }, [kata, ketik]);

  const pilih = (d: Desa) => { setKetik(false); setHasil(null); setKata(`${d.desa}, ${d.kecamatan}`); onPilih(d); };
  return (
    <div className="cari">
      <label className="cari-kotak"><Ikon nama="cari" />
        <input type="search" value={kata} placeholder="Cari desa atau kecamatan" aria-label="Cari desa atau kecamatan" role="combobox"
          aria-expanded={!!hasil} aria-controls={id} aria-activedescendant={hasil?.[sorot] ? `${id}-${sorot}` : undefined} autoComplete="off"
          onChange={(e) => { setKetik(true); setKata(e.target.value); }}
          onFocus={(e) => e.target.select()} onBlur={() => setTimeout(() => setHasil(null), 150)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setHasil(null);
            if (!hasil?.length) return;
            if (e.key === "ArrowDown") { e.preventDefault(); setSorot((sorot + 1) % hasil.length); }
            if (e.key === "ArrowUp") { e.preventDefault(); setSorot((sorot + hasil.length - 1) % hasil.length); }
            if (e.key === "Enter") { e.preventDefault(); pilih(hasil[sorot]!); }
          }} />
      </label>
      {hasil && <ul className="cari-hasil" role="listbox" id={id}>
        {hasil.length === 0 && <li className="redup">Tidak ketemu. Baru ada Lamongan, Sidoarjo, dan Surabaya.</li>}
        {hasil.map((d, i) => <li key={d.adm4} id={`${id}-${i}`} role="option" aria-selected={i === sorot} onPointerDown={(e) => { e.preventDefault(); pilih(d); }}><strong>{d.desa}</strong><span>{d.kecamatan}, {d.kotkab.replace("Kabupaten ", "")}</span></li>)}
      </ul>}
    </div>
  );
}
