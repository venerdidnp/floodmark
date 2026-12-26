// Kartu darurat: harus muncul untuk pesan bahaya, dan isinya harus sama dengan panduan.js.
import assert from "node:assert/strict";
import { test } from "node:test";
import { bahasa, INGGRIS, isiKartu, kenaliBahaya } from "../public/agent/bahaya.js";
import { PANDUAN, SUMBER } from "../public/agent/panduan.js";

const bagian = (id) => PANDUAN.find((p) => p.id === id);
const TERJEBAK = ["Air masuk rumah, aku terjebak", "Rumahku kebanjiran, aku nggak bisa keluar", "kejebak banjir nih", "KAMI TERJEBAK DI LANTAI 2", "gak bisa keluar rumah", "aku ga bs keluar", "tolong", "TOLOOONG!!", "tolong aku", "tolongin kami dong", "minta tolong", "adikku hanyut", "ada orang kebawa arus", "kami di atas atap", "butuh evakuasi", "minta bantuan", "tolong kirim bantuan", "ibu saya tenggelam", "Kapan bantuan datang kami terjebak",
  "aku terjebak kalau naik ke atap gimana", "kalau aku terjebak harus apa", "banyune mlebu omah, aku gak iso metu", "ini darurat", "dikepung banjir", "woi tolongg kejebak di kedungbanteng", "anak saya kebawa air", "ga bisa kemana mana, banjir", "kami butuh pertolongan segera"];
const NAIK = ["air masuk rumah", "Air makin naik", "airnya udah masuk kamar", "air sudah sepinggang", "banjir setinggi dada orang dewasa", "Rumahku kebanjiran", "rumah saya banjir", "rumah kemasukan air", "saat ini air masuk rumah", "gimana ini air masuk rumah", "kalau air udah masuk rumah gini harus gimana", "Air masuk rumah, tolong", "air di jalan terus naik", "airnya udh sampe kasur", "air sampai pinggang", "aernya makin tinggi", "rumah kerendem", "banjir masuk rumah", "kebanjiran", "lantai 1 udah penuh air", "listrik nyala, air udah masuk"];
const TRAPPED = ["I'm trapped", "We are trapped on the second floor", "I can’t get out", "we're stuck on the roof", "help", "Help me!", "please help us", "My son was swept away", "What do I do I'm trapped", "need rescue", "SOS we need a boat", "we can't leave the house", "this is an emergency"];
const RISING = ["water is coming in", "Water is coming into my house", "the water keeps rising", "my house is flooded", "flood water is entering the kitchen", "water is knee-deep in here", "what do I do water is coming in", "the water is up to my waist", "there is water in my house"];
const UMUM = ["apa yang dilakukan kalau terjebak banjir?", "Apa yang harus dilakukan saat air masuk rumah?", "gimana kalau air naik?", "Langkah kalau terjebak di rumah apa aja?", "cara supaya nggak terjebak banjir", "Catatan banjir di Kedungbanteng?", "Ada catatan banjir di Sidodadi?", "cek dong di daerah buduran aman ga ya kalo aku mo kesana", "Apa yang disiapkan sebelum hujan lebat?", "Apakah Kedungbanteng banjir bulan depan?", "Aman nggak ngekos di Trosobo?", "Buduran sekarang banjir nggak?", "Trosobo pernah kebanjiran?",
  "Desa mana yang sering kebanjiran?", "Banjir Kedungbanteng setinggi apa?", "tolong cek Buduran", "Tolong dong, cek Kedungbanteng", "cek kedungbanteng tolong", "tolong kasih tahu catatan banjir Candi", "bisa bantu cek Waru?", "Kapan terakhir air masuk rumah warga di Tanggulangin?", "Nomor darurat berapa?", "halo", "", "air banjirnya sampai kapan?", "Trosobo kebanjiran?", "Apa isi tas darurat?", "Hujan lebat nggak besok di Waru?",
  "What should I do if trapped by a flood?", "What to do when water is rising?", "What flood records does Kedungbanteng have?", "Is it safe to visit Buduran?", "Can you help me check Buduran?", "Help me find flood records", "What should I prepare at home before heavy rain?", "Has Kedungbanteng ever been flooded?", "Will Kedungbanteng flood next month?", "What are the emergency numbers?"];

test("pesan bahaya dikenali, dengan bagian panduan dan bahasa yang tepat", () => {
  for (const [daftar, keadaan, b] of [[TERJEBAK, "terjebak", "id"], [NAIK, "naik", "id"], [TRAPPED, "terjebak", "en"], [RISING, "naik", "en"]]) for (const t of daftar) assert.deepEqual(kenaliBahaya(t), { keadaan, bahasa: b }, t);
});
test("pertanyaan umum dan pertanyaan biasa tidak memunculkan kartu", () => { for (const t of UMUM) assert.equal(kenaliBahaya(t), null, t); });
test("bahasa pesan", () => {
  for (const t of ["What flood records does Kedungbanteng have?", "Is it safe to visit Buduran?", "HELP"]) assert.equal(bahasa(t), "en", t);
  for (const t of ["Aman nggak ngekos di Trosobo?", "Kedungbanteng", "", "tolong help"]) assert.equal(bahasa(t), "id", t);
});
test("langkah di kartu sama dengan panduan.js, dan kartu Inggris menerjemahkan semuanya", () => {
  for (const id of ["terjebak", "naik"]) {
    const { judul, langkah } = bagian(id), kartu = isiKartu({ keadaan: id, bahasa: "id" }), en = isiKartu({ keadaan: id, bahasa: "en" });
    assert.deepEqual([kartu.bagian, kartu.langkah], [judul, langkah.map((l) => [l.judul, l.isi])]);
    assert.ok([en.bagian, ...en.langkah.flat()].every(Boolean)); assert.equal(en.langkah.length, langkah.length);
    for (const k of [kartu, en]) { assert.match(k.judul, /112/); assert.deepEqual(k.telepon.map(([n]) => n), ["112", "115"]); assert.equal(k.url, SUMBER); }
  }
  assert.deepEqual(Object.keys(INGGRIS).sort(), ["terjebak", "naik"].flatMap((id) => [bagian(id).judul, ...bagian(id).langkah.flatMap((l) => [l.judul, l.isi])]).sort());
});
