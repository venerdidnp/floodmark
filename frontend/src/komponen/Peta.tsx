import { Map as PetaGL, Marker, NavigationControl, setWorkerUrl, type GeoJSONSource, type PaddingOptions, type Point, type StyleSpecification } from "maplibre-gl";
import alamatWorker from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useEffect, useRef, useState } from "react";
import { ambilEvakuasi, ambilGenangan, type DesaTercatat, type Titik } from "../api";
import { titikDesa } from "../data";
import { masihBaru } from "../waktu";

setWorkerUrl(alamatWorker);
const GAYA: string | StyleSpecification = import.meta.env.VITE_GAYA_PETA ?? "https://tiles.openfreemap.org/styles/positron";
// Batas Kabupaten Sidoarjo menurut OpenStreetMap
const [BARAT, SELATAN, TIMUR, UTARA] = [112.457, -7.579, 112.884, -7.33];
const JANGKAUAN = 16; // ketukan yang meleset sejauh ini, dalam px, masih mengenai titiknya

/** Zoom terjauh: kira-kira dua kali Sidoarjo, supaya tidak sampai menampilkan seluruh Jawa Timur. */
const zoomTerjauh = (e: HTMLElement) => Math.log2((Math.min(e.clientWidth / (TIMUR - BARAT), e.clientHeight / (UTARA - SELATAN)) * 360) / 512) - 1;

const keGeojson = (daftar: DesaTercatat[]): Parameters<GeoJSONSource["setData"]>[0] => ({
  type: "FeatureCollection",
  features: daftar.filter(titikDesa).map((d) => ({ type: "Feature", geometry: { type: "Point", coordinates: [d.lon!, d.lat!] }, properties: { adm4: d.adm4, desa: d.desa, baru: masihBaru(d.terbaru) } })),
});

const letak = (f: { geometry: unknown }) => (f.geometry as { coordinates: [number, number] }).coordinates;
/** Menggeser peta sampai semua titik ini terlihat. */
function tampilkan(p: PetaGL, titik: [number, number][], maxZoom: number) {
  const lon = titik.map((t) => t[0]), lat = titik.map((t) => t[1]);
  if (titik.length) p.fitBounds([Math.min(...lon), Math.min(...lat), Math.max(...lon), Math.max(...lat)], { padding: 34, maxZoom, linear: true, duration: 600 });
}

/** Bulat penuh untuk catatan baru, belah ketupat kosong untuk yang lama. Sama dengan [data-tanda] di gaya.css. */
function gambarTanda(baru: boolean, warna: string) {
  const c = Object.assign(document.createElement("canvas"), { width: 48, height: 48 }), x = c.getContext("2d")!;
  x.translate(24, 24);
  if (baru) x.arc(0, 0, 17, 0, 7); else { x.rotate(Math.PI / 4); x.rect(-12, -12, 24, 24); }
  x.lineWidth = baru ? 10 : 13; x.strokeStyle = "#fff"; x.stroke();
  x.fillStyle = baru ? warna : "#fff"; x.fill();
  if (!baru) { x.lineWidth = 6; x.strokeStyle = warna; x.stroke(); }
  return x.getImageData(0, 0, 48, 48);
}

const BUKAN_GABUNGAN: any = ["!", ["has", "point_count"]];
function pasangDesa(p: PetaGL) {
  const warna = (nama: string) => getComputedStyle(document.documentElement).getPropertyValue(nama).trim(), UNGU = warna("--tercatat"), ABU = warna("--redup");
  p.addImage("baru", gambarTanda(true, UNGU), { pixelRatio: 2 }); p.addImage("lama", gambarTanda(false, ABU), { pixelRatio: 2 });
  // Hurufnya harus yang disediakan gaya petanya.
  const huruf = p.getStyle().layers.flatMap((l) => { const f = l.type === "symbol" && l.layout?.["text-font"]; return Array.isArray(f) ? [f as string[]] : []; });
  const font = huruf.find((f) => /bold/i.test(String(f[0]))) ?? huruf[0], adaBaru: any = [">", ["get", "baru"], 0];
  p.addSource("desa", { type: "geojson", data: keGeojson([]), cluster: true, clusterRadius: 38, clusterMaxZoom: 12, clusterProperties: { baru: ["+", ["case", ["get", "baru"], 1, 0]] } });
  p.addLayer({ id: "gabungan", type: "circle", source: "desa", filter: ["has", "point_count"], paint: {
    "circle-radius": ["step", ["get", "point_count"], 16, 5, 19, 15, 23], "circle-color": ["case", adaBaru, UNGU, "#fff"], "circle-stroke-width": 3, "circle-stroke-color": ["case", adaBaru, "#fff", ABU] } });
  // Lapisan teratas ditaruh lebih dulu, jadi nama desa menghindari titik dan angka di atasnya.
  p.addLayer({ id: "desa-nama", type: "symbol", source: "desa", filter: BUKAN_GABUNGAN,
    layout: { "text-field": ["get", "desa"], "text-font": font, "text-size": 13, "text-variable-anchor": ["top", "bottom", "left", "right"], "text-radial-offset": 1.2, "text-padding": 1 },
    paint: { "text-color": warna("--tinta"), "text-halo-color": "#fff", "text-halo-width": 1.5 } });
  p.addLayer({ id: "desa", type: "symbol", source: "desa", filter: BUKAN_GABUNGAN, layout: { "icon-image": ["case", ["get", "baru"], "baru", "lama"], "icon-allow-overlap": true } });
  p.addLayer({ id: "gabungan-angka", type: "symbol", source: "desa", filter: ["has", "point_count"], layout: { "text-field": ["to-string", ["get", "point_count"]], "text-font": font, "text-size": 15, "text-allow-overlap": true, "text-padding": 12 }, paint: { "text-color": ["case", adaBaru, "#fff", warna("--tinta")] } });
}

function penanda(nama: string, jenis: "pilih" | "evakuasi") {
  const el = document.createElement("div");
  el.className = `penanda ${jenis}`;
  el.append(Object.assign(document.createElement("i")), Object.assign(document.createElement("span"), { textContent: nama }));
  return el;
}

interface Props {
  /** null berarti belum ada pilihan, jadi seluruh Sidoarjo yang ditampilkan. */
  titik: Titik | null;
  onPilih?: (t: Titik) => void;
  /** Desa yang punya catatan, sebagai titik di peta. */
  daftar?: DesaTercatat[] | null;
  onDesa?: (d: DesaTercatat) => void;
  /** Setiap kali angkanya naik, semua titik ditampilkan. */
  lihatSemua?: number;
  /** Bagian peta yang tertutup kartu, supaya titiknya tetap di tengah bagian yang terlihat. */
  tepi?: Partial<PaddingOptions>;
  diam?: boolean; zoom?: number;
}

export function Peta({ titik, onPilih, daftar = null, onDesa, lihatSemua = 0, tepi = {}, diam = false, zoom = 12 }: Props) {
  const wadah = useRef<HTMLDivElement>(null);
  const peta = useRef<PetaGL | null>(null);
  const tanda = useRef<Marker | null>(null);
  const kini = useRef({ onPilih, onDesa, daftar }); kini.current = { onPilih, onDesa, daftar };
  const diketuk = useRef(""); // adm4 yang barusan diketuk di peta
  const [siapDesa, setSiapDesa] = useState(false);
  const [gagal, setGagal] = useState(false);
  const [contoh, setContoh] = useState(false);

  useEffect(() => {
    const p = new PetaGL({
      container: wadah.current!, style: GAYA, center: [titik?.lon ?? (BARAT + TIMUR) / 2, titik?.lat ?? (SELATAN + UTARA) / 2], zoom,
      interactive: !diam, attributionControl: { compact: false }, dragRotate: false, pitchWithRotate: false,
    });
    peta.current = p;
    p.setPadding({ top: 0, right: 0, bottom: 0, left: 0, ...tepi });
    if (!diam) {
      p.addControl(new NavigationControl({ showCompass: false }), "bottom-right");
      const batasi = () => { if (wadah.current?.clientWidth) p.setMinZoom(zoomTerjauh(wadah.current)); };
      batasi(); p.on("resize", batasi);
    }
    if (!titik) p.fitBounds([BARAT, SELATAN, TIMUR, UTARA], { padding: 12, duration: 0 });
    let siap = false;
    p.on("error", () => { if (!siap) setGagal(true); });
    p.on("load", async () => {
      siap = true; setGagal(false);
      if (!diam) { pasangDesa(p); setSiapDesa(true); }
      const [g, evakuasi] = await Promise.all([ambilGenangan().catch(() => null), diam ? [] : ambilEvakuasi().catch(() => [])]);
      if (peta.current !== p) return;
      if (g?.tersedia) {
        const [b, s, t, u] = g.kotak;
        p.addSource("genangan", { type: "image", url: g.gambar, coordinates: [[b, u], [t, u], [t, s], [b, s]] });
        // Di bawah nama tempat dan jalan, supaya petanya tetap terbaca.
        const sebelum = p.getStyle().layers.find((l) => l.type === "line" && /highway|road/.test(l.id))?.id;
        p.addLayer({ id: "genangan", type: "raster", source: "genangan", paint: { "raster-resampling": "nearest", "raster-fade-duration": 0 } }, sebelum ?? (diam ? undefined : "gabungan"));
        // Labelnya mengikuti layar: hanya ada selama area data contoh ikut terlihat.
        const cek = () => { const l = p.getBounds(); setContoh(g.contoh && l.getWest() < t && l.getEast() > b && l.getSouth() < u && l.getNorth() > s); };
        cek(); p.on("move", cek);
      }
      for (const e of evakuasi) new Marker({ element: penanda(e.nama, "evakuasi"), anchor: "left", offset: [-17, 0] }).setLngLat([e.lon, e.lat]).addTo(p);
    });
    /** Titik atau gabungan yang paling dekat dengan ketukan. */
    const kena = (t: Point) => {
      if (!p.getLayer("desa")) return;
      const jarak = (f: { geometry: unknown }) => p.project(letak(f)).dist(t);
      const f = p.queryRenderedFeatures([[t.x - JANGKAUAN, t.y - JANGKAUAN], [t.x + JANGKAUAN, t.y + JANGKAUAN]], { layers: ["gabungan", "desa", "desa-nama"] }).sort((a, b) => jarak(a) - jarak(b))[0];
      return f?.properties as { cluster_id?: number; adm4?: string } | undefined;
    };
    p.on("mousemove", (e) => { p.getCanvas().style.cursor = kena(e.point) ? "pointer" : ""; });
    p.on("click", async (e) => {
      const t = kena(e.point);
      if (!t) { kini.current.onPilih?.({ nama: "Titik pilihanmu", lat: +e.lngLat.lat.toFixed(5), lon: +e.lngLat.lng.toFixed(5) }); return; }
      if (t.cluster_id === undefined) {
        const d = kini.current.daftar?.find((x) => x.adm4 === t.adm4);
        if (d) { diketuk.current = d.adm4; kini.current.onDesa?.(d); }
        return;
      }
      const isi = await p.getSource<GeoJSONSource>("desa")!.getClusterLeaves(t.cluster_id, 1000, 0).catch(() => []);
      if (peta.current === p) tampilkan(p, isi.map(letak), 13); // di zoom 13 tidak ada lagi yang digabung
    });
    return () => { peta.current = null; tanda.current = null; p.remove(); };
  }, []);

  useEffect(() => { peta.current?.setPadding({ top: 0, right: 0, bottom: 0, left: 0, ...tepi }); }, [tepi.top, tepi.right, tepi.bottom, tepi.left]);
  useEffect(() => { if (siapDesa && daftar) peta.current?.getSource<GeoJSONSource>("desa")?.setData(keGeojson(daftar)); }, [siapDesa, daftar]);
  // Nama desa yang dipilih sudah ditulis di penandanya.
  const terpilih = titik?.desa?.adm4 ?? "";
  useEffect(() => { if (siapDesa) peta.current?.setFilter("desa-nama", ["all", BUKAN_GABUNGAN, ["!=", ["get", "adm4"], terpilih]]); }, [siapDesa, terpilih]);
  useEffect(() => {
    if (lihatSemua && peta.current) tampilkan(peta.current, (daftar ?? []).filter(titikDesa).map((d) => [d.lon!, d.lat!]), zoom);
  }, [lihatSemua]);

  useEffect(() => {
    const p = peta.current;
    tanda.current?.remove();
    if (!p || !titik) return;
    tanda.current = new Marker({ element: penanda(titik.nama, "pilih"), anchor: "left", offset: [-17, 0] }).setLngLat([titik.lon, titik.lat]).addTo(p);
    const ketukan = !!titik.desa && diketuk.current === titik.desa.adm4, center: [number, number] = [titik.lon, titik.lat];
    diketuk.current = "";
    if (diam) p.jumpTo({ center });
    else if (ketukan) p.easeTo({ center });
    else if (titik.desa || !p.getBounds().contains(center)) p.easeTo({ center, zoom }); // dari daftar, pencarian, atau GPS
  }, [titik?.lat, titik?.lon, titik?.nama]);

  return (
    <div className="peta">
      <div ref={wadah} className="peta-gl" />
      {gagal && <p className="peta-pesan" role="status">Peta dasar gagal dimuat. Cek koneksi internetmu.</p>}
      {contoh && !diam && <span className="lencana peta-contoh">Data contoh, bukan data asli</span>}
    </div>
  );
}
