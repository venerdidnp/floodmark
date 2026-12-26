import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ambilStatus, type Desa, type DesaTercatat, type Titik } from "../api";
import { useKejadian, useRiwayat, type DaftarPeta } from "../data";
import { LencanaContoh, TanpaRiwayat } from "../komponen/Bagian";
import { CariDesa } from "../komponen/CariDesa";
import { CatatanTerbaru } from "../komponen/CatatanBanjir";
import { DaftarDesa, Keterangan } from "../komponen/DesaTercatat";
import { Ikon } from "../komponen/Ikon";
import { Legenda } from "../komponen/Legenda";
import { Peta } from "../komponen/Peta";

interface Props { titik: Titik | null; tercatat: DaftarPeta; lebar: boolean; onPilih: (t: Titik) => void; onRinci: () => void }

export function LayarPeta({ titik, tercatat, lebar, onPilih, onRinci }: Props) {
  const { daftar, gagal: daftarGagal, muat } = tercatat;
  const { riwayat, gagal } = useRiwayat(titik);
  const { kejadian, gagal: kejadianGagal } = useKejadian(titik?.desa?.adm4 ?? null);
  const [pesan, setPesan] = useState("");
  const [lihatSemua, setLihatSemua] = useState(0);
  const judul = useRef<HTMLHeadingElement>(null);
  const urutan = useRef(0); // jawaban yang datang terlambat tidak menimpa pilihan yang lebih baru
  const pilih = (t: Titik) => { urutan.current++; setPesan(""); onPilih(t); };
  const pilihDesa = async (d: Desa) => {
    const ini = ++urutan.current;
    setPesan("");
    const l = daftar?.find((x) => x.adm4 === d.adm4 && x.lat != null) ?? (await ambilStatus(d.adm4).catch(() => null))?.lokasi;
    if (ini !== urutan.current) return;
    if (l?.lat != null && l.lon != null) onPilih({ nama: d.desa, lat: l.lat, lon: l.lon, desa: { adm4: d.adm4, desa: d.desa, kecamatan: d.kecamatan, kotkab: d.kotkab } });
    else setPesan("Letak desa ini belum bisa dibaca. Geser petanya, lalu ketuk titiknya.");
  };
  /** Dari daftar di bawah, layar kembali ke atas supaya peta dan kartunya terlihat. */
  const pilihDariDaftar = (d: DesaTercatat) => { flushSync(() => { pilihDesa(d); }); scrollTo(0, 0); judul.current?.focus({ preventScroll: !lebar }); };
  const posisiku = () => {
    if (!navigator.geolocation) { setPesan("Browser ini tidak bisa membaca posisi."); return; }
    navigator.geolocation.getCurrentPosition((p) => pilih({ nama: "Posisiku", lat: p.coords.latitude, lon: p.coords.longitude }), () => setPesan("Izin lokasi belum diberikan."));
  };
  return (
    <div className="layar-peta">
      <Peta titik={titik} onPilih={pilih} daftar={daftar} onDesa={pilihDesa} lihatSemua={lihatSemua} tepi={lebar ? { left: 376 } : { top: 74, bottom: 24 }} />
      <div className="peta-atas"><CariDesa onPilih={pilihDesa} /><button className="ikon-tombol apung" aria-label="Pakai posisiku" onClick={posisiku}><Ikon nama="posisi" /></button></div>
      <section className="lembar">
        <div aria-live="polite">
          <h2 ref={judul} tabIndex={-1}>{titik?.nama ?? "Catatan banjir di Sidoarjo"}</h2>
          {titik ? <>
            {titik.desa && <p className="redup">{titik.desa.kecamatan}, {titik.desa.kotkab.replace("Kabupaten ", "")}</p>}
            <CatatanTerbaru adaDesa={!!titik.desa} kejadian={kejadian} gagal={kejadianGagal} />
            {riwayat?.tersedia
              ? <><p className="redup">{riwayat.total ? `Dari satelit, terlihat tergenang ${riwayat.total} kali sejak ${riwayat.tahun[0]!.tahun}` : "Belum ada genangan yang terdeteksi satelit"}</p>{riwayat.contoh && <LencanaContoh />}</>
              : riwayat?.alasan !== "belum-tersedia" && <TanpaRiwayat riwayat={riwayat} gagal={gagal} />}
          </> : daftar ? <p className="redup">{daftar.length} desa punya catatan. Ketuk titiknya, atau pilih dari daftar di bawah.</p>
            : !daftarGagal && <p className="redup">Membaca catatan banjir…</p>}
          {pesan && <p role="status">{pesan}</p>}
        </div>
        {riwayat?.tersedia && <Legenda />}
        {(riwayat?.tersedia || !!kejadian?.catatan.length) && <button className="tombol utama" onClick={onRinci}>Lihat riwayat lengkap</button>}
        <Keterangan gagal={daftarGagal} muat={muat} terbuka={lebar} />
        {!!daftar?.length && <>
          <button className="tombol sekunder" onClick={() => { setLihatSemua(lihatSemua + 1); scrollTo(0, 0); }}>Lihat semua catatan</button>
          <DaftarDesa daftar={daftar} dipilih={titik?.desa?.adm4} onPilih={pilihDariDaftar} />
        </>}
      </section>
    </div>
  );
}
