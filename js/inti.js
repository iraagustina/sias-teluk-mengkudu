/* inti.js — alat bantu, penyimpanan di perangkat, panggilan API, dan sinkronisasi.
   Prinsip kecepatan: layar selalu digambar dari data di perangkat. Server hanya mengirim yang berubah. */
'use strict';

/* ---------- alat bantu */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const h = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ikon = (n, kelas = '') => `<svg class="ik ${kelas}" viewBox="0 0 24 24" aria-hidden="true">${IKON[n] || ''}</svg>`;
const idBaru = (awal) => awal + '-' + (crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16)));
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const tgl = (t) => { if (!t) return '–'; const p = String(t).slice(0, 10).split('-'); return +p[2] + ' ' + BULAN[+p[1] - 1] + ' ' + p[0]; };
const tglS = (t) => { if (!t) return '–'; const p = String(t).slice(0, 10).split('-'); return +p[2] + ' ' + BULAN[+p[1] - 1].slice(0, 3) + ' ' + p[0]; };
const jam = (t) => String(t || '').slice(11, 16);
const waktu = (t) => t ? tglS(t) + ', ' + jam(t) : '–';
const namaBulan = (b) => BULAN[+b.slice(5, 7) - 1] + ' ' + b.slice(0, 4);
const wib = () => new Date(Date.now() + 7 * 3600e3).toISOString();
const hariIni = () => wib().slice(0, 10);
const geser = (t, n) => { const d = new Date(t + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const bulanLalu = (n) => { const d = new Date(hariIni().slice(0, 7) + '-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() - n); return d.toISOString().slice(0, 7); };
const angka = (n) => Number(n || 0).toLocaleString('id-ID');
const inisial = (n) => String(n || '?').replace(/^(drs?a?|hj?|ir|prof)\.\s*/gi, '').split(/\s+/).slice(0, 2).map((x) => x[0] || '').join('').toUpperCase();
const tunda = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const cocok = (teks, q) => q.toLowerCase().split(/\s+/).every((k) => teks.toLowerCase().includes(k));

/* ---------- IndexedDB: data tabel, foto kecil, dan antrean unggah */
const IDB = {
  buka() {
    return this._p ||= new Promise((ok, no) => {
      const r = indexedDB.open('sias', 1);
      r.onupgradeneeded = () => ['tabel', 'foto', 'keluar'].forEach((s) => r.result.createObjectStore(s));
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    });
  },
  async op(s, mode, fn) { try { const db = await this.buka(); return await new Promise((ok, no) => { const t = db.transaction(s, mode), q = fn(t.objectStore(s)); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); }); } catch (e) { console.warn('penyimpanan perangkat:', e); } },
  ambil(s, k) { return this.op(s, 'readonly', (o) => o.get(k)); },
  semua(s) { return this.op(s, 'readonly', (o) => o.getAll()); },
  taruh(s, k, v) { return this.op(s, 'readwrite', (o) => o.put(v, k)); },
  hapus(s, k) { return this.op(s, 'readwrite', (o) => o.delete(k)); },
  kosongkan(s) { return this.op(s, 'readwrite', (o) => o.clear()); }
};

/* ---------- sesi */
const Sesi = {
  muat() { try { const s = JSON.parse(localStorage.getItem('sias.sesi') || 'null'); this.token = s && s.token; this.profil = s && s.profil; } catch (e) { this.token = null; } },
  simpan(token, profil) { this.token = token; this.profil = profil; try { localStorage.setItem('sias.sesi', JSON.stringify({ token, profil })); } catch (e) { /* mode privat */ } },
  hapus() { this.token = this.profil = null; try { localStorage.removeItem('sias.sesi'); } catch (e) { /* mode privat */ } }
};
/* Pengesahan khusus Kepala Sekolah: tidak ikut terbuka untuk Admin. Server memeriksa hal yang sama. */
const KHUSUS_KEPSEK = ['disposisi.beri', 'legalisir.setuju', 'laporan.setuju', 'kegiatan.verifikasi', 'rkas.setuju', 'buku.buka'];
const izinku = () => (Sesi.profil && Sesi.profil.izin) || [];
const adminkah = () => izinku().includes('*');
const boleh = (z) => izinku().includes(z) || (adminkah() && !KHUSUS_KEPSEK.includes(z));
const peran = (p) => !!Sesi.profil && Sesi.profil.peran.includes(p);

/* ---------- API */
class GalatApi extends Error { constructor(m, kode) { super(m); this.kode = kode; } }
const GAS_URL = ((window.APP_CONFIG || {}).GAS_URL || '').trim();
const SIAP = /^(https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec|\/exec)$/.test(GAS_URL);
/* Aksi ini membawa ID dari perangkat, jadi aman dikirim ulang bila sinyal putus di tengah jalan. */
const AMAN_ULANG = /^(sinkron|publik\.|surat\.ambil|masuk\.simpan|legalisir\.|mutasi\.simpan|kegiatan\.(simpan|bulan)|usulan\.simpan|program\.simpan|aset\.|rkas\.(item|pagu|catat)|hapus\.data|sampah\.daftar|belanja\.|kas\.simpan|spj\.|buku\.(simpan|sedia)|eksemplar\.status|pinjam\.(baru|kembali)|paket\.|kunjungan\.|absen\.|libur\.|perpus\.|stok\.mutasi|foto\.|laporan\.bulanan|crm\.(daftar|riwayat)|wa\.ringkas|sistem\.log|berkas\.ambil)/;
const sedang = new Map();
async function kirim(action, data, sisa) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 60000); let r;
  try {
    r = await fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, token: Sesi.token, data }), signal: c.signal });
    r = await r.json();
  } catch (e) {
    clearTimeout(t);
    if (sisa > 0 && navigator.onLine) { await new Promise((z) => setTimeout(z, 1200)); return kirim(action, data, sisa - 1); }
    throw new GalatApi(navigator.onLine ? 'Tidak bisa terhubung ke server. Periksa sinyal, lalu coba lagi.' : 'Tidak ada sinyal internet.', 'JARINGAN');
  }
  clearTimeout(t);
  if (r.success) return r;
  if (r.kode === 'SIBUK' && sisa > 0) { await new Promise((z) => setTimeout(z, 1500)); return kirim(action, data, sisa - 1); }
  if (r.kode === 'SESI' && Sesi.token) keluar('Sesi berakhir. Silakan masuk kembali.');
  if (r.kode === 'GANTI_SANDI') keluar('Masuk kembali untuk mengganti kata sandi.');
  throw new GalatApi(r.message || 'Permintaan ditolak server.', r.kode);
}
async function api(action, data = {}) {
  if (!SIAP) throw new GalatApi('Alamat server belum diisi di js/config.js.', 'SETUP');
  const baca = /^(sinkron|publik\.|crm\.(daftar|riwayat)|wa\.ringkas|sistem\.log|laporan\.bulanan|kegiatan\.bulan|aset\.riwayat|sampah\.daftar|foto\.ambil)/.test(action), kunci = action + JSON.stringify(data);
  if (baca && sedang.has(kunci)) return sedang.get(kunci); // permintaan kembar menumpang yang sudah jalan
  const p = kirim(action, data, AMAN_ULANG.test(action) ? 2 : 0).then((r) => {
    if (r.ubah) Data.terapkanUbah(r.ubah);
    if (r.nq) setTimeout(() => kirim('wa.dorong', {}, 0).catch(() => {}), 300); // WA dikirim di belakang layar
    return r.data;
  });
  if (baca) { sedang.set(kunci, p); p.finally(() => sedang.delete(kunci)).catch(() => {}); }
  return p;
}

/* ---------- data di perangkat */
const Data = {
  t: {}, v: {}, lapis: new Map(), memo: {}, penghitung: {}, terakhir: 0, pendengar: () => {},
  urai: (k, d) => d.map((r) => { const o = {}; for (let i = 0; i < k.length; i++) o[k[i]] = r[i]; return o; }),
  async muat() {
    const u = Sesi.profil.id, s = await IDB.ambil('tabel', u); if (!s) return false;
    this.v = s.v; this.t = s.t; this.penghitung = s.penghitung || {}; this.memo = {}; return Object.keys(this.t).length > 0;
  },
  simpan: tunda(function () { if (Sesi.profil) IDB.taruh('tabel', Sesi.profil.id, { v: Data.v, t: Data.t, penghitung: Data.penghitung }); }, 400),
  /* Baris tabel + perubahan yang sedang dikirim (tampil seketika). */
  semua(t) {
    if (this.memo[t]) return this.memo[t];
    let a = this.t[t] || []; const l = [...this.lapis.values()].filter((x) => x.t === t);
    if (l.length) { const m = new Map(a.map((r) => [r.ID, r])); l.forEach((x) => x.b._hapus ? m.delete(x.b.ID) : m.set(x.b.ID, { ...(m.get(x.b.ID) || {}), ...x.b, _tunda: 1 })); a = [...m.values()]; }
    return this.memo[t] = a;
  },
  peta(t) { const k = '#' + t; return this.memo[k] ||= new Map(this.semua(t).map((r) => [r.ID, r])); },
  satu(t, id) { return this.peta(t).get(id); },
  setelan(k) { const r = this.satu('Pengaturan', k); return r ? r.Nilai : ''; },
  basi(t) { delete this.memo[t]; delete this.memo['#' + t]; },
  terapkanUbah(u) {
    const kena = [];
    for (const t in u) {
      const x = u[t], m = new Map((this.t[t] || []).map((r) => [r.ID, r]));
      this.urai(x.k, x.d).forEach((r) => m.set(r.ID, r)); x.hapus.forEach((id) => m.delete(id));
      this.t[t] = [...m.values()]; if (this.v[t] === x.dari) this.v[t] = x.ke;
      this.basi(t); if (x.d.length || x.hapus.length) kena.push(t);
    }
    this.simpan(); if (kena.length) this.pendengar(kena);
  },
  terapkanSinkron(s) {
    const kena = Object.keys(s.tabel);
    kena.forEach((t) => { const x = s.tabel[t]; this.t[t] = this.urai(x.k, x.d); this.v[t] = x.v; this.basi(t); });
    if (s.profil && Sesi.profil && s.profil.id === Sesi.profil.id && JSON.stringify(s.profil) !== JSON.stringify(Sesi.profil)) { Sesi.simpan(Sesi.token, s.profil); hakBerubah(); }
    if (s.penghitung) this.penghitung = s.penghitung; this.terakhir = Date.now();
    if (kena.length) { this.simpan(); this.pendengar(kena); }
  },
  async sinkron() { if (!Sesi.token || !SIAP) return; const id = Sesi.profil.id, s = await api('sinkron', { v: this.v }); if (Sesi.profil && Sesi.profil.id === id) this.terapkanSinkron(s); },
  async bersihkan() { this.t = {}; this.v = {}; this.memo = {}; this.lapis.clear(); this.penghitung = {}; await IDB.kosongkan('tabel'); await IDB.kosongkan('foto'); }
};
/* Menyimpan dengan tampilan seketika: baris langsung berubah di layar, lalu dibatalkan bila server menolak. */
async function simpanCepat(action, data, t, baris) {
  const kunci = [].concat(baris).map((b) => { const k = idBaru('L'); Data.lapis.set(k, { t, b }); return k; }); Data.basi(t); Data.pendengar([t]);
  const lepas = () => { kunci.forEach((k) => Data.lapis.delete(k)); Data.basi(t); };
  try { const r = await kirimTulis(action, data, lepas); return r; } catch (e) { lepas(); Data.pendengar([t]); throw e; }
}
async function kirimTulis(action, data, sebelumTerap) {
  const asli = Data.terapkanUbah; let r;
  const p = kirim(action, data, AMAN_ULANG.test(action) ? 2 : 0); r = await p; sebelumTerap();
  if (r.ubah) asli.call(Data, r.ubah); if (r.nq) setTimeout(() => kirim('wa.dorong', {}, 0).catch(() => {}), 300); return r.data;
}

/* ---------- sinkron berkala yang hemat: berhenti saat aplikasi tidak dilihat */
let aktifTerakhir = Date.now();
['pointerdown', 'keydown'].forEach((e) => addEventListener(e, () => { aktifTerakhir = Date.now(); }, { passive: true }));
function jagaSinkron() {
  setInterval(() => {
    if (document.visibilityState !== 'visible' || !navigator.onLine || !Sesi.token) return;
    const jeda = Date.now() - aktifTerakhir < 120000 ? 45000 : 180000;
    if (Date.now() - Data.terakhir > jeda) { Data.terakhir = Date.now(); Data.sinkron().catch(() => {}); }
  }, 5000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - Data.terakhir > 20000) Data.sinkron().catch(() => {}); });
  addEventListener('online', () => { statusSinyal(); Data.sinkron().catch(() => {}); Keluar.jalan(); Pindaian.kirim(); });
  addEventListener('offline', statusSinyal);
}

/* ---------- foto: hanya yang terlihat, sekali unduh lalu tersimpan di perangkat */
const Foto = {
  m: new Map(), minta: new Set(),
  async isi(akar) {
    const el = $$('img[data-foto]:not([src])', akar || document), cari = [];
    for (const e of el) {
      const id = e.dataset.foto; let d = this.m.get(id); if (!d) { d = await IDB.ambil('foto', id); if (d) this.m.set(id, d); }
      if (d) e.src = d; else if (!this.minta.has(id)) { this.minta.add(id); cari.push(id); }
    }
    for (let i = 0; i < cari.length; i += 12) api('foto.ambil', { ids: cari.slice(i, i + 12) }).then((r) => {
      for (const id in r) { const d = 'data:image/jpeg;base64,' + r[id]; this.m.set(id, d); IDB.taruh('foto', id, d); $$(`img[data-foto="${id}"]`).forEach((e) => { e.src = d; }); }
    }).catch(() => {}).finally(() => cari.slice(i, i + 12).forEach((id) => this.minta.delete(id)));
  }
};

/* ---------- antrean unggah laporan kegiatan: tetap aman walau sinyal hilang atau aplikasi ditutup */
const Keluar = {
  d: new Map(), jalanKah: false,
  async muat() { this.d = new Map(((await IDB.semua('keluar')) || []).filter((x) => x.userId === Sesi.profil.id).map((x) => [x.laporan.ID, x])); },
  async taruh(x) { x.userId = Sesi.profil.id; x.galat = ''; this.d.set(x.laporan.ID, x); await IDB.taruh('keluar', x.laporan.ID, x); Data.pendengar(['LaporanKegiatan']); this.jalan(); },
  async buang(id) { this.d.delete(id); await IDB.hapus('keluar', id); Data.pendengar(['LaporanKegiatan']); },
  async jalan() {
    if (this.jalanKah || !navigator.onLine || !Sesi.token) return; this.jalanKah = true;
    try {
      for (const x of [...this.d.values()]) {
        if (x.galat) continue; const id = x.laporan.ID;
        try {
          await api('kegiatan.simpan', { ...x.laporan, kirim: false });
          for (const f of x.hapus || []) await api('foto.hapus', { ID: f }); x.hapus = [];
          for (const f of x.foto) { if (f.sudah) continue; await api('foto.unggah', { ID: f.ID, LaporanID: id, Urutan: f.Urutan, data: f.data, thumb: f.thumb }); f.sudah = 1; const s = 'data:image/jpeg;base64,' + f.thumb; Foto.m.set(f.ID, s); IDB.taruh('foto', f.ID, s); await IDB.taruh('keluar', id, x); Data.pendengar(['LaporanKegiatan']); }
          if (x.kirim) await api('kegiatan.simpan', { ...x.laporan, kirim: true });
          await this.buang(id); toast(x.kirim ? 'Laporan "' + x.laporan.Judul + '" terkirim.' : 'Draf tersimpan.');
        } catch (e) {
          if (e.kode === 'JARINGAN' || e.kode === 'SIBUK' || e.kode === 'SESI') break;
          x.galat = e.message; await IDB.taruh('keluar', id, x); Data.pendengar(['LaporanKegiatan']); toast('Laporan "' + x.laporan.Judul + '" gagal: ' + e.message, 'salah');
        }
      }
    } finally { this.jalanKah = false; }
  }
};
/* Foto dikecilkan ke 150–200 KB dan diberi cap tanggal serta nama sebelum diunggah. */
async function olahFoto(file, cap) {
  let b; try { b = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { throw new Error('Foto "' + file.name + '" tidak bisa dibaca. Pakai JPG atau PNG.'); }
  const gambar = (maks, denganCap) => {
    const s = Math.min(1, maks / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * s); c.height = Math.round(b.height * s);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
    if (denganCap) {
      const u = Math.max(15, Math.round(Math.min(c.width, c.height) / 32)), t = u * 3.1; x.fillStyle = 'rgba(20,40,26,.72)'; x.fillRect(0, c.height - t, c.width, t); x.fillStyle = '#fff'; x.textBaseline = 'middle';
      x.font = `700 ${u}px "Plus Jakarta Sans", sans-serif`; x.fillText(cap[0], u, c.height - t * .68, c.width - 2 * u); x.font = `500 ${Math.round(u * .85)}px "Plus Jakarta Sans", sans-serif`; x.fillText(cap[1], u, c.height - t * .29, c.width - 2 * u);
    } return c;
  };
  const isi = (c, q) => c.toDataURL('image/jpeg', q).split(',')[1]; let hasil;
  for (const [maks, q] of [[1280, .78], [1280, .66], [1120, .62], [960, .58], [800, .5]]) { hasil = isi(gambar(maks, true), q); if (hasil.length * .75 <= 200 * 1024) break; }
  let kecil; for (const [maks, q] of [[420, .6], [320, .5], [240, .45]]) { kecil = isi(gambar(maks, false), q); if (kecil.length <= 55000) break; }
  b.close(); return { data: hasil, thumb: kecil };
}
const bacaB64 = (file) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(file); });
