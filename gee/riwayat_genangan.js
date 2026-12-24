// Riwayat genangan dari Sentinel-1, untuk code.earthengine.google.com
//
// Cara pakai: tempel di Code Editor, klik Run, lihat petanya, lalu buka tab Tasks dan jalankan
// ekspornya. Unduh hasilnya dari Google Drive ke backend/data/riwayat.tif.
//
// Idenya: air tenang memantulkan gelombang radar menjauh dari satelit, jadi terlihat gelap.
// Setiap citra dibandingkan dengan keadaan musim kemarau di titik yang sama. Kalau jauh lebih
// gelap DAN memang segelap air, titik itu dihitung tergenang.

// ---------- Yang boleh kamu ubah ----------
var AREA = ee.Geometry.Rectangle([112.28, -7.16, 112.52, -6.98]); // sekitar Bengawan Jero, Lamongan
var TAHUN_AWAL = 2014, TAHUN_AKHIR = 2026;
var BATAS_AIR = -15;   // dB. Lebih kecil = lebih ketat.
var BATAS_TURUN = -3;  // dB dibanding kemarau. Lebih kecil = lebih ketat.
var RESOLUSI = 20;     // meter
// Contoh kejadian untuk dicek mata. Ganti dengan tanggal banjir dari berita atau BPBD.
var CEK_AWAL = '2026-01-01', CEK_AKHIR = '2026-02-01';
// ------------------------------------------

var s1 = ee.ImageCollection('COPERNICUS/S1_GRD')
  .filterBounds(AREA)
  .filterDate(TAHUN_AWAL + '-10-01', (TAHUN_AKHIR + 1) + '-01-01')
  .filter(ee.Filter.eq('instrumentMode', 'IW'))
  .filter(ee.Filter.listContains('transmitterReceiverPolarisation', 'VV'))
  .map(function (citra) {
    var sudut = citra.select('angle');
    return citra.select('VV')
      .focalMedian(30, 'circle', 'meters')               // meredam bintik khas radar
      .updateMask(sudut.gt(30).and(sudut.lt(46)))
      .rename('vv')
      .set({
        tgl: citra.date().format('YYYY-MM-dd'),
        orbit: citra.get('relativeOrbitNumber_start'),
        'system:time_start': citra.get('system:time_start')
      });
  });
print('Jumlah citra', s1.size());

// Tiap jalur orbit melihat dari sudut berbeda, jadi pembanding kemaraunya juga dipisah.
var orbit = s1.aggregate_array('orbit').distinct();
var genangan = ee.ImageCollection(ee.FeatureCollection(orbit.map(function (o) {
  var jalur = s1.filter(ee.Filter.eq('orbit', o));
  var kemarau = jalur.filter(ee.Filter.calendarRange(7, 9, 'month')).median();
  var tanggal = jalur.aggregate_array('tgl').distinct();
  return ee.ImageCollection(tanggal.map(function (t) {
    var vv = jalur.filter(ee.Filter.eq('tgl', t)).mosaic();
    return vv.lt(BATAS_AIR).and(vv.subtract(kemarau).lt(BATAS_TURUN))
      .rename('g').toInt16()
      .set('system:time_start', ee.Date.parse('YYYY-MM-dd', t).millis());
  }));
})).flatten());

// Sungai, waduk, tambak, dan rawa tidak dinilai: di sana air bukan tanda banjir.
var lahan = ee.ImageCollection('ESA/WorldCover/v200').first();
var airTetap = ee.Image('JRC/GSW1_4/GlobalSurfaceWater').select('occurrence').unmask(0).gte(50);
var dinilai = airTetap.or(lahan.eq(80)).or(lahan.eq(90)).or(lahan.eq(95)).not();
// Sawah tetap dinilai tapi diberi tanda, karena bisa sengaja digenangi saat musim tanam.
var sawah = lahan.eq(40).rename('sawah').toInt16();

// Banjir yang lama bisa terpotret beberapa kali, jadi satu bulan dihitung paling banyak satu kali.
var nol = ee.Image.constant(0).rename('g').toInt16();
var perTahun = ee.List.sequence(TAHUN_AWAL, TAHUN_AKHIR).getInfo().map(function (th) {
  var setahun = genangan.filter(ee.Filter.calendarRange(th, th, 'year'));
  var perBulan = ee.ImageCollection(ee.List.sequence(1, 12).map(function (b) {
    var sebulan = setahun.filter(ee.Filter.calendarRange(b, b, 'month'));
    return ee.ImageCollection([nol]).merge(sebulan).max().toInt16();
  }));
  return perBulan.sum().multiply(dinilai).rename('y' + th);
});

var jumlahCitra = genangan.count().unmask(0).multiply(dinilai).rename('citra');
var tinggi = ee.ImageCollection('COPERNICUS/DEM/GLO30').filterBounds(AREA).select('DEM').mosaic()
  .setDefaultProjection('EPSG:4326', null, 30);
var beda = tinggi.subtract(tinggi.focalMean(1000, 'circle', 'meters')).multiply(100).round().rename('beda_cm');

var hasil = ee.Image.cat(perTahun.concat([jumlahCitra, beda, sawah])).unmask(0).toInt16().clip(AREA);

// ---------- Cek dengan mata sebelum dipakai ----------
Map.centerObject(AREA, 12);
var cek = s1.filterDate(CEK_AWAL, CEK_AKHIR);
Map.addLayer(cek.min().clip(AREA), { min: -22, max: -4 }, 'Radar pada tanggal cek');
Map.addLayer(genangan.filterDate(CEK_AWAL, CEK_AKHIR).max().selfMask().clip(AREA), { palette: 'red' }, 'Terdeteksi pada tanggal cek');
var total = ee.Image.cat(perTahun).reduce(ee.Reducer.sum());
Map.addLayer(total.updateMask(total.gt(0)).clip(AREA), { min: 1, max: 10, palette: ['B5D7F0', '62A8DD', '1B6BB0'] }, 'Total kali tergenang');

Export.image.toDrive({
  image: hasil, description: 'riwayat', fileNamePrefix: 'riwayat',
  region: AREA, scale: RESOLUSI, crs: 'EPSG:4326', maxPixels: 1e9
});
