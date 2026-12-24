import { useState } from "react";
import { ambilStatus, type Desa, type Titik } from "../api";
import { useRiwayat } from "../data";
import { DaftarLangkah, GrafikTahun, LencanaContoh, TanpaRiwayat } from "../komponen/Bagian";
import { CariDesa } from "../komponen/CariDesa";
import { Peta } from "../komponen/Peta";
import type { Langkah } from "../teks";

interface Props { titik: Titik | null; desa: Desa; onTitik: (t: Titik) => void; onSimpan: (d: Desa) => void }

export function CekLokasi({ titik, desa, onTitik, onSimpan }: Props) {
  const { riwayat, gagal } = useRiwayat(titik);
  const [dipilih, setDipilih] = useState<Desa | null>(null);
  const [pesan, setPesan] = useState("");
  const pilih = async (d: Desa) => {
    setPesan(""); setDipilih(d);
    const l = (await ambilStatus(d.adm4).catch(() => null))?.lokasi;
    if (l) onTitik({ nama: d.desa, lat: l.lat, lon: l.lon }); else setPesan("Letak desa ini belum bisa dibaca dari BMKG. Coba lagi sebentar.");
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
      <CariDesa onPilih={pilih} isiAwal={titik?.nama === desa.desa ? `${desa.desa}, ${desa.kecamatan}` : ""} />
      {pesan && <p role="status">{pesan}</p>}
      {titik && <>
        <div className="hasil">
          <p className="redup">{titik.nama}</p>
          {ada ? <>
            <h1>{ada.total ? `Tergenang ${ada.total} kali` : "Belum ada genangan yang terdeteksi"}</h1>
            <p className="redup">{ada.total ? `Terlihat dari satelit sejak ${ada.tahun[0]!.tahun}.` : "Ini bukan jaminan bebas banjir."}</p>
            {ada.contoh && <LencanaContoh />}
          </> : <TanpaRiwayat riwayat={riwayat} gagal={gagal} />}
        </div>
        {ada && <div className="kartu"><GrafikTahun riwayat={ada} /></div>}
        <div className="peta-kecil"><Peta titik={titik} diam zoom={13.2} /></div>
        {ada && <div className="kartu rapat"><DaftarLangkah langkah={fakta} /></div>}
        <p className="kecil redup">Hasil ini untuk satu titik, bukan seluruh desa. Genangan singkat di antara bangunan bisa tidak terlihat satelit, jadi tanyakan juga ke warga sekitar.</p>
      </>}
      {dipilih && dipilih.adm4 !== desa.adm4 && <button className="tombol utama" onClick={() => onSimpan(dipilih)}>Jadikan {dipilih.desa} lokasiku</button>}
    </div>
  );
}
