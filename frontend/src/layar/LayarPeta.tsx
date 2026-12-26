import { useState } from "react";
import { ambilStatus, type Desa, type Titik } from "../api";
import { useKejadian, useRiwayat } from "../data";
import { LencanaContoh, TanpaRiwayat } from "../komponen/Bagian";
import { CariDesa } from "../komponen/CariDesa";
import { RingkasanCatatan } from "../komponen/CatatanBanjir";
import { Ikon } from "../komponen/Ikon";
import { Legenda } from "../komponen/Legenda";
import { Peta } from "../komponen/Peta";

export function LayarPeta({ titik, onPilih, onRinci }: { titik: Titik | null; onPilih: (t: Titik) => void; onRinci: () => void }) {
  const { riwayat, gagal } = useRiwayat(titik);
  const { kejadian, gagal: kejadianGagal } = useKejadian(titik?.desa?.adm4 ?? null);
  const [pesan, setPesan] = useState("");
  const pilihDesa = async (d: Desa) => {
    setPesan("");
    const l = (await ambilStatus(d.adm4).catch(() => null))?.lokasi;
    if (l) onPilih({ nama: d.desa, lat: l.lat, lon: l.lon, desa: d }); else setPesan("Letak desa ini belum bisa dibaca. Geser petanya, lalu ketuk titiknya.");
  };
  const posisiku = () => {
    if (!navigator.geolocation) { setPesan("Browser ini tidak bisa membaca posisi."); return; }
    navigator.geolocation.getCurrentPosition((p) => { setPesan(""); onPilih({ nama: "Posisiku", lat: p.coords.latitude, lon: p.coords.longitude }); }, () => setPesan("Izin lokasi belum diberikan."));
  };
  return (
    <div className="layar-peta">
      <Peta titik={titik} onPilih={onPilih} />
      <div className="peta-atas"><CariDesa onPilih={pilihDesa} /><button className="ikon-tombol apung" aria-label="Pakai posisiku" onClick={posisiku}><Ikon nama="posisi" /></button></div>
      <section className="lembar" aria-live="polite">
        <h2>{titik?.nama ?? "Ketuk peta untuk memilih titik"}</h2>
        {titik && <RingkasanCatatan adaDesa={!!titik.desa} kejadian={kejadian} gagal={kejadianGagal} />}
        {titik && (riwayat?.tersedia
          ? <><p className="redup">{riwayat.total ? `Dari satelit, terlihat tergenang ${riwayat.total} kali sejak ${riwayat.tahun[0]!.tahun}` : "Belum ada genangan yang terdeteksi satelit"}</p>{riwayat.contoh && <LencanaContoh />}</>
          : <TanpaRiwayat riwayat={riwayat} gagal={gagal} />)}
        {pesan && <p role="status">{pesan}</p>}
        {riwayat?.tersedia && <Legenda />}
        {(riwayat?.tersedia || !!kejadian?.catatan.length) && <button className="tombol utama" onClick={onRinci}>Lihat riwayat lengkap</button>}
      </section>
    </div>
  );
}
