import { useRef } from "react";
import { flushSync } from "react-dom";
import type { Desa, Titik } from "../api";
import { useKejadian, useRiwayat } from "../data";
import { Bagian, DaftarLangkah, GrafikTahun, LencanaContoh, TanpaRiwayat } from "../komponen/Bagian";
import { CariDesa } from "../komponen/CariDesa";
import { CatatanBanjir } from "../komponen/CatatanBanjir";
import { Peta } from "../komponen/Peta";
import type { Langkah } from "../teks";

interface Props { titik: Titik | null; desa: Desa; dipilih: Desa | null; letakGagal: boolean; onPilih: (d: Desa) => void; onSimpan: (d: Desa) => void }

export function CekLokasi({ titik, desa, dipilih, letakGagal, onPilih, onSimpan }: Props) {
  const judul = useRef<HTMLHeadingElement>(null);
  // Catatan banjir tidak butuh letak, jadi desa yang dipilih langsung dipakai. Titik dari peta atau GPS memang tanpa desa.
  const desaIni = dipilih ?? (titik ? titik.desa ?? null : desa);
  // Riwayat satelit titik lama jangan sampai tampil di bawah nama desa yang baru dipilih.
  const titikIni = dipilih && titik?.desa?.adm4 !== dipilih.adm4 ? null : titik;
  const { kejadian, gagal: kejadianGagal } = useKejadian(desaIni?.adm4 ?? null);
  const { riwayat, gagal } = useRiwayat(titikIni);
  /** Desa sekitar pasti sekecamatan. Fokus pindah ke judul karena tombol yang diketuk ikut hilang. */
  const bukaSekitar = (adm4: string, nama: string) => {
    flushSync(() => { onPilih({ ...desaIni!, adm4, desa: nama }); });
    judul.current?.focus();
  };
  const ada = riwayat?.tersedia ? riwayat : null;
  const fakta: Langkah[] = [];
  if (ada) {
    // Ketelitian data elevasinya hanya beberapa meter, jadi dibulatkan dan disebut perkiraan.
    const m = Math.round(Math.abs(ada.bedaCm) / 100), rendah = ada.bedaCm < 0;
    fakta.push(m < 1
      ? { ikon: "lapisan", judul: "Tanah kira-kira setara sekitarnya", isi: "Perkiraan dari data elevasi satelit." }
      : { ikon: rendah ? "lapisan" : "naik", judul: rendah ? "Tanah lebih rendah" : "Tanah lebih tinggi", isi: `Kira-kira ${m} m ${rendah ? "di bawah" : "di atas"} sekitarnya, perkiraan kasar.` });
    fakta.push({ ikon: "dokumen", judul: `${ada.citra} citra diperiksa`, isi: "Radar Sentinel-1. Satu bulan yang ada genangannya dihitung satu kali." });
    if (ada.sawah) fakta.push({ ikon: "arus", judul: "Titik ini sawah", isi: "Sebagian genangan bisa jadi air irigasi, bukan banjir." });
  }
  return (
    <div className="isi sempit">
      <CariDesa onPilih={onPilih} isiAwal={desaIni ? `${desaIni.desa}, ${desaIni.kecamatan}` : ""} />
      <div className="hasil">
        <h1 ref={judul} tabIndex={-1}>{desaIni?.desa ?? titikIni?.nama}</h1>
        {desaIni && <p className="redup">{desaIni.kecamatan}, {desaIni.kotkab.replace("Kabupaten ", "")}</p>}
      </div>
      <CatatanBanjir adaDesa={!!desaIni} kejadian={kejadian} gagal={kejadianGagal} onDesa={bukaSekitar} />
      <Bagian judul="Riwayat genangan dari satelit">{titikIni ? <>
        <div className="hasil">
          {ada ? <>
            <h3>{ada.total ? `Tergenang ${ada.total} kali` : "Belum ada genangan yang terdeteksi"}</h3>
            <p className="redup">{ada.total ? `Terlihat dari satelit sejak ${ada.tahun[0]!.tahun}.` : "Ini bukan jaminan bebas banjir."}</p>
            {ada.contoh && <LencanaContoh />}
          </> : <TanpaRiwayat riwayat={riwayat} gagal={gagal} />}
        </div>
        {ada && <div className="kartu"><GrafikTahun riwayat={ada} /></div>}
        <div className="peta-kecil"><Peta titik={titikIni} diam zoom={13.2} /></div>
        {ada && <div className="kartu rapat"><DaftarLangkah langkah={fakta} /></div>}
        {ada && <p className="kecil redup">Hasil ini untuk satu titik, bukan seluruh desa. Genangan singkat di antara bangunan bisa tidak terlihat satelit, jadi tanyakan juga ke warga sekitar.</p>}
      </> : <p className="redup" role="status">{letakGagal ? "Letak desa ini belum bisa dibaca dari BMKG. Coba lagi sebentar." : "Mencari letak desa…"}</p>}</Bagian>
      {desaIni && desaIni.adm4 !== desa.adm4 && <button className="tombol utama" onClick={() => onSimpan(desaIni)}>Jadikan {desaIni.desa} lokasiku</button>}
    </div>
  );
}
