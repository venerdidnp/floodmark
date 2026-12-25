import { useEffect, useState } from "react";
import type { Desa, Titik } from "./api";
import { letakDesa, simulasi, useDesa, useKejadian, useLayarLebar, useRiwayat, useStatus } from "./data";
import { Bagian, RiwayatSatelit } from "./komponen/Bagian";
import { CariDesa } from "./komponen/CariDesa";
import { CatatanBanjir } from "./komponen/CatatanBanjir";
import { Dialog, DialogBantuan } from "./komponen/Dialog";
import { Ikon, type NamaIkon } from "./komponen/Ikon";
import { Legenda } from "./komponen/Legenda";
import { Peta } from "./komponen/Peta";
import { Beranda } from "./layar/Beranda";
import { CekLokasi } from "./layar/CekLokasi";
import { LayarPeta } from "./layar/LayarPeta";
import { Panduan } from "./layar/Panduan";

const MENU: { id: string; nama: string; ikon: NamaIkon }[] = [
  { id: "beranda", nama: "Beranda", ikon: "beranda" }, { id: "peta", nama: "Peta", ikon: "peta" },
  { id: "cek", nama: "Cek lokasi", ikon: "cari" }, { id: "panduan", nama: "Panduan", ikon: "panduan" },
];
const dariAlamat = () => MENU.find((m) => `#${m.id}` === location.hash)?.id ?? "beranda";

export function App() {
  const [layar, setLayar] = useState(dariAlamat);
  const [desa, simpanDesa] = useDesa();
  const [titik, setTitik] = useState<Titik | null>(null);
  const [dialog, setDialog] = useState<"bantuan" | "desa" | "notif" | null>(null);
  const lebar = useLayarLebar();
  const { status, gagal } = useStatus(desa);
  const letak = letakDesa(desa, status);
  const rumah: Titik | null = letak && { nama: desa.desa, lat: letak.lat, lon: letak.lon, desa };
  const { kejadian, gagal: kejadianGagal } = useKejadian(desa.adm4);
  const { riwayat, gagal: gagalMuat } = useRiwayat(rumah);
  const letakGagal = !rumah && (gagal || !!status);
  const riwayatGagal = gagalMuat || letakGagal;
  const tingkat = status?.tingkat ?? "tidak-diketahui";

  useEffect(() => { const f = () => { setLayar(dariAlamat()); scrollTo(0, 0); }; addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  const buka = (id: string) => { location.hash = id; };
  const gantiDesa = (d: Desa) => { simpanDesa(d); setTitik(null); setDialog(null); buka("beranda"); };

  const bilah = (
    <div className="bilah">
      <button className="pilih-lokasi" onClick={() => setDialog("desa")}><Ikon nama="titik" /><span>{desa.desa}, {desa.kecamatan}</span><Ikon nama="bawah" ukuran={20} /></button>
      <button className="ikon-tombol" aria-label="Atur notifikasi" onClick={() => setDialog("notif")}><Ikon nama="lonceng" /></button>
    </div>
  );
  const beranda = <Beranda {...{ status, gagal, kejadian, kejadianGagal, riwayat, riwayatGagal, lebar }} onBantuan={() => setDialog("bantuan")} onPeta={() => { setTitik(rumah); buka("peta"); }} />;
  const menu = MENU.map((m) => <a key={m.id} href={`#${m.id}`} aria-current={layar === m.id ? "page" : undefined}><span><Ikon nama={m.ikon} /></span>{m.nama}</a>);

  return (
    <div className="app" data-tingkat={tingkat} data-layar={layar}>
      {simulasi && <p className="simulasi">Mode simulasi. Status ini bukan keadaan sebenarnya. <a href={location.pathname}>Keluar</a></p>}
      {lebar && <header className="kepala"><a className="merek" href="#beranda">Siaga Banjir</a><nav aria-label="Menu utama">{menu}</nav><button className="tombol darurat" onClick={() => setDialog("bantuan")}><Ikon nama="telepon" ukuran={20} />Minta bantuan</button></header>}
      <main>
        {layar === "beranda" && (lebar
          ? <div className="belah">
              <div className="kiri">{bilah}{beranda}</div>
              <div className="kanan">
                <aside className="kartu apung">
                  <CatatanBanjir adaDesa kejadian={kejadian} gagal={kejadianGagal} />
                  <Bagian judul="Riwayat genangan dari satelit"><RiwayatSatelit riwayat={riwayat} gagal={riwayatGagal} /><Legenda /></Bagian>
                </aside>
                <Peta key={desa.adm4 + !!rumah} titik={rumah} tepiKanan={352} />
              </div>
            </div>
          : <>{bilah}{beranda}</>)}
        {layar === "peta" && <LayarPeta titik={titik ?? rumah} onPilih={setTitik} onRinci={() => { setTitik(titik ?? rumah); buka("cek"); }} />}
        {layar === "cek" && <CekLokasi key={desa.adm4} titik={titik ?? rumah} desa={desa} letakGagal={letakGagal} onTitik={setTitik} onSimpan={gantiDesa} />}
        {layar === "panduan" && <Panduan />}
      </main>
      {!lebar && <nav className="bawah" aria-label="Menu utama">{menu}</nav>}
      {dialog === "bantuan" && <DialogBantuan onTutup={() => setDialog(null)} />}
      {dialog === "desa" && <Dialog judul="Pilih lokasimu" onTutup={() => setDialog(null)}><div className="ruang-cari"><CariDesa onPilih={gantiDesa} /></div></Dialog>}
      {dialog === "notif" && <DialogNotif onTutup={() => setDialog(null)} />}
    </div>
  );
}

function DialogNotif({ onTutup }: { onTutup: () => void }) {
  const [izin, setIzin] = useState(() => ("Notification" in window ? Notification.permission : "tidak-ada"));
  return (
    <Dialog judul="Notifikasi" onTutup={onTutup}>
      <p>Kamu diberi tahu kalau status siaga di lokasimu naik.</p>
      <p className="redup">Di versi web ini, notifikasi hanya jalan selama halaman masih terbuka. Jangan jadikan satu-satunya andalan.</p>
      {izin === "default" && <button className="tombol utama" onClick={async () => setIzin(await Notification.requestPermission())}>Nyalakan notifikasi</button>}
      {izin === "granted" && <p role="status"><strong>Notifikasi sudah menyala.</strong></p>}
      {izin === "denied" && <p role="status">Notifikasi diblokir. Buka pengaturan situs di browser untuk mengizinkannya.</p>}
      {izin === "tidak-ada" && <p role="status">Browser ini tidak mendukung notifikasi.</p>}
    </Dialog>
  );
}
