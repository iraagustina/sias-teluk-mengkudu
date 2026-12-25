/* app.js — kerangka aplikasi, rute, masuk/keluar, pencarian, dan pemasangan sebagai PWA. */
'use strict';
const VERSI = '1.4.0';
const INFO = (() => { try { return JSON.parse(localStorage.getItem('sias.info') || '{}'); } catch (e) { return {}; } })();
function simpanInfo(o) { Object.assign(INFO, o); try { localStorage.setItem('sias.info', JSON.stringify(INFO)); } catch (e) { /* mode privat */ } }
const logo = () => { const l = (Sesi.profil && Data.setelan('LOGO')) || INFO.LOGO; return l ? `<img src="${h(l)}" alt="">` : ikon('graduation-cap'); };

/* [rute, ikon, label, label pendek, syarat] */
const MENU = () => [
  ['beranda', 'house', 'Beranda', 'Beranda', 1], ['surat/ambil', 'mail', 'Surat', 'Surat', 1], ['legalisir', 'stamp', 'Legalisir', 'Legalisir', boleh('legalisir.lihat')],
  ['induk/siswa', 'book-open', lihatPenuh() || boleh('laporan.lihat') ? 'Buku Induk & Laporan' : 'Siswa Kelas Saya', 'Siswa', 1], ['kegiatan/daftar', 'camera', 'Laporan Kegiatan', 'Kegiatan', 1], [boleh('wa.kelola') ? 'wa/pesan' : 'wa/persetujuan', 'message-circle', 'WhatsApp', 'WhatsApp', boleh('wa.kelola') || boleh('wa.setuju')],
  [boleh('sarpras.lihat') ? 'sarpras/rkas' : 'sarpras/usulan', 'building-2', boleh('sarpras.lihat') ? 'Sarpras & RKAS' : 'Usulan Kebutuhan', boleh('sarpras.lihat') ? 'Sarpras' : 'Usulan', 1], boleh('bos.lihat') ? ['bos/belanja', 'wallet', 'BOS & SPJ', 'BOS', 1] : [0, 0, 0, 0, 0], [kelolaBuku() ? 'perpus/layani' : 'perpus/katalog', 'library', 'Perpustakaan', 'Perpus', 1], pakaiAbsen() ? [absenAwal(), 'calendar-check', 'Absensi', 'Absensi', 1] : [0, 0, 0, 0, 0],
  ['atur/sekolah', 'database', 'Pengaturan & Data Induk', 'Pengaturan', boleh('induk.kelola')]
].filter((m) => m[4]);

/* ---------- rute */
function rute() {
  const p = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/').filter(Boolean); if (!p.length) return { kunci: 'beranda' }; if (p[0] === 'v') return { publik: p[1] || '' };
  const dua = p.slice(0, 2).join('/'); if (HALAMAN[dua] && p.length > 1) return { kunci: dua, arg: p[2] }; if (HALAMAN[p[0]]) return { kunci: p[0], arg: p[1] }; return { kunci: 'beranda' };
}
let kini = null;
function gambar() {
  const r = rute(); if (r.publik !== undefined) return layarVerifikasi(r.publik); if (!Sesi.token) return layarMasuk(); if (!$('.app')) gambarKerangka();
  let H = HALAMAN[r.kunci]; if (H.izin && !boleh(H.izin)) { r.kunci = 'beranda'; H = HALAMAN.beranda; } const el = $('#isi'), pindah = !kini || kini.kunci !== r.kunci;
  /* Pindah baris di halaman yang sama (misalnya memilih siswa) cukup menggambar ulang daftarnya */
  if (!pindah && H.daftar && kini.arg !== r.arg && r.kunci !== 'legalisir') { kini = r; return gambarDaftar(); }
  kini = r; $('.app').dataset.rute = r.kunci; $('#kepala').innerHTML = `<h1>${H.judul()}</h1><p>${h(H.sub())}</p>`; document.title = $('#kepala h1').textContent.trim() + ' — SIAS';
  el.innerHTML = `${H.tab || H.alat ? `<div class="bar">${H.tab ? H.tab() : '<span></span>'}<div class="alat">${H.alat && !r.arg ? H.alat() : r.kunci.startsWith('surat/masuk') && H.alat ? H.alat() : ''}</div></div>` : ''}${H.html(r.arg)}`;
  if (H.daftar) gambarDaftar(); if (H.pasang) H.pasang(el); Foto.isi(el); tandaiMenu(); lonceng(); if (pindah) { const tb = $('.bar .tab [aria-current]'); if (tb) tb.parentNode.scrollLeft = tb.offsetLeft - tb.parentNode.offsetLeft - 60; scrollTo(0, 0); $('#utama').focus({ preventScroll: true }); }
}
function gambarDaftar() { const H = HALAMAN[kini.kunci], d = $('#dft'); if (H.daftar && d) { d.innerHTML = H.daftar(kini.arg); Foto.isi(d); } }
/* Data berubah: gambar ulang seperlunya, tanpa mengganggu yang sedang mengetik */
Data.pendengar = tunda((t) => { if (!Sesi.token || !$('.app') || !kini) return; if (kini.publik !== undefined) return; const H = HALAMAN[kini.kunci]; lonceng(); if (H.saatData) H.saatData(t); if (H.tetap) return; if (H.daftar) { if (!$('#dft form:focus-within')) gambarDaftar(); const tb = $('.bar .tab'); if (tb && H.tab) tb.outerHTML = H.tab(); if (kini.kunci === 'legalisir' && !kini.arg && !$('#isi input:focus')) { const s = $('.saringan'); if (s) { const x = document.createElement('div'); x.innerHTML = H.html(); s.replaceWith($('.saringan', x)); } } } else if (!$('#isi form:focus-within')) gambar(); }, 60);

/* Hak akses berubah di server (misalnya setelah pembaruan aplikasi): bangun ulang menu */
function hakBerubah() { if ($('.app')) setTimeout(() => { if (!Sesi.token) return; gambarKerangka(); kini = null; gambar(); }); }

/* ---------- kerangka */
function gambarKerangka() {
  const u = Sesi.profil, m = MENU(), pr = u.peran.map((p) => PERAN_NAMA[p]).join(', '), tugasnya = (x) => (x[0].startsWith('absen/') && (peran('piket') || kelasku().length)) || ['perpus', 'bos', 'sarpras'].some((p) => peran(p) && x[0].startsWith(p + '/')) ? 0 : 1, kandidat = m.filter((x) => x[3] && !/^(wa|atur)\//.test(x[0])), bawah = [kandidat[0], ...kandidat.slice(1).sort((a, b) => tugasnya(a) - tugasnya(b))].slice(0, 5);
  $('#akar').innerHTML = `<a class="lompat" href="#utama">Lompat ke isi</a><div class="app"><aside class="sisi"><a class="merek" href="#/beranda"><span class="logo">${logo()}</span><span><b>SIAS Teluk Mengkudu</b><small>Administrasi Sekolah Terpadu</small></span></a><nav aria-label="Menu utama">${m.map((x) => `<a href="#/${x[0]}" data-menu="${x[0].split('/')[x[5] ? 1 : 0]}" class="${x[5] ? 'segera' : ''}" title="${x[2]}">${ikon(x[1])}<span>${x[2]}</span>${x[5] ? '<em>Segera</em>' : ''}</a>`).join('')}</nav><div class="kakisisi"><a href="#/bantuan" data-menu="bantuan" title="Bantuan">${ikon('circle-help')}<span>Bantuan</span></a><button type="button" data-aksi="akun" title="Akun saya">${ikon('settings')}<span>Akun Saya</span></button><button type="button" class="merah" data-aksi="keluar" title="Keluar">${ikon('log-out')}<span>Keluar</span></button></div></aside>
    <main id="utama" tabindex="-1"><header class="atas"><div class="merekhp"><span class="logo">${logo()}</span><span><b>SIAS Teluk Mengkudu</b><small>${h(Data.setelan('NAMA_SEKOLAH'))}</small></span></div><div id="kepala"></div><div class="kananatas"><div class="cariglobal"><label class="cari">${ikon('search')}<input type="search" id="cariSemua" placeholder="Cari siswa, surat, legalisir…" aria-label="Cari di seluruh aplikasi" autocomplete="off"></label><div id="hasilCari" hidden></div></div><button type="button" class="ikonbtn lonceng" data-aksi="tugas" aria-label="Tugas menunggu">${ikon('bell')}<i hidden></i></button><button type="button" class="profil" data-aksi="akun">${orang(u.nama)}<span><b>${h(panggilan())}</b><small>${h(pr)}</small></span></button></div></header><p id="sinyal" class="sinyal" role="status" hidden>${ikon('wifi-off')}Tidak ada sinyal. Data terakhir tetap bisa dilihat, dan laporan kegiatan dikirim saat tersambung.</p><div id="isi"></div></main>
    <nav class="bawah" aria-label="Menu utama">${bawah.map((x) => `<a href="#/${x[0]}" data-menu="${x[0].split('/')[0]}">${ikon(x[1])}<span>${x[3]}</span></a>`).join('')}<button type="button" data-aksi="lainnya">${ikon('menu')}<span>Lainnya</span></button></nav></div>`;
  tandaiMenu(); statusSinyal(); lonceng();
}
function tandaiMenu() { const r = rute(), a = (r.kunci || '').split('/'), k = a[0] === 'segera' ? a[1] : a[0]; $$('[data-menu]').forEach((e) => { if (e.dataset.menu === k) e.setAttribute('aria-current', 'page'); else e.removeAttribute('aria-current'); }); }
function lonceng() { const i = $('.lonceng i'); if (i) { const n = tugasku().length; i.hidden = !n; i.textContent = n > 9 ? '9+' : n; } }
function statusSinyal() { const s = $('#sinyal'); if (s) s.hidden = navigator.onLine; }
AKSI.tugas = () => { const t = tugasku(); jendela({ judul: 'Tugas menunggu', isi: t.length ? `<ul class="garis">${t.map((x) => `<li class="${x.w}"><a href="#/${x.u}" data-tutup>${h(x.j)}</a><small>${h(x.s)}</small></li>`).join('')}</ul>` : kosong('circle-check', 'Tidak ada tugas', 'Semua sudah ditindaklanjuti.') }); };
AKSI.lainnya = () => { jendela({ judul: 'Menu lainnya', isi: `<div class="menulain">${MENU().filter((x) => !$$('.bawah a').some((a) => a.getAttribute('href') === '#/' + x[0])).map((x) => `<a href="#/${x[0]}" data-tutup class="${x[5] ? 'segera' : ''}">${ikon(x[1])}<span>${x[2]}</span>${x[5] ? '<em>Segera</em>' : ''}</a>`).join('')}<a href="#/bantuan" data-tutup>${ikon('circle-help')}<span>Bantuan</span></a><button type="button" data-aksi="akun">${ikon('settings')}<span>Akun Saya</span></button><button type="button" class="merah" data-aksi="keluar">${ikon('log-out')}<span>Keluar</span></button></div>` }); };
const isianSandi = () => F.teks('lama', 'Kata sandi sekarang', '', { t: 'password', w: 1, auto: 'current-password' }) + F.teks('baru', 'Kata sandi baru', '', { t: 'password', w: 1, auto: 'new-password', pola: '(?=.*[A-Za-z])(?=.*\\d).{8,}', judul: 'Minimal 8 karakter, ada huruf dan angka.', b: 'Minimal 8 karakter, ada huruf dan angka.' }) + F.teks('ulang', 'Ulangi kata sandi baru', '', { t: 'password', w: 1, auto: 'new-password' });
async function gantiSandi(d) { if (d.baru !== d.ulang) throw new Error('Ulangan kata sandi tidak sama.'); const r = await api('auth.gantiSandi', { lama: d.lama, baru: d.baru }); Sesi.simpan(r.token, r.profil); Data.terapkanSinkron(r.sinkron); return r; }
AKSI.akun = () => { $$('dialog[open]').forEach((d) => d.close()); const u = Sesi.profil; formulir({ judul: 'Akun saya', tombol: 'Ganti Kata Sandi', isi: `<div class="orang besar">${orang(u.nama)}<div><h3>${h(u.nama)}</h3><small>${h(u.peran.map((p) => PERAN_NAMA[p]).join(', '))}</small></div></div><h4>Ganti kata sandi</h4>${isianSandi()}`, kirim: async (d) => { await gantiSandi(d); toast('Kata sandi diganti. Perangkat lain otomatis keluar.'); } }); };
AKSI.keluar = () => { $$('dialog[open]').forEach((d) => d.close()); const n = Keluar.d.size, p = Pindaian.d.length; if (p) Pindaian.kirim(); tanya('Keluar dari SIAS', p ? p + ' pindaian absensi belum terkirim. Tunggu sampai terkirim sebelum keluar. Bila tetap keluar, pindaian tersimpan di HP ini dan terkirim saat Anda masuk lagi (paling lama 3 hari).' : n ? n + ' laporan kegiatan belum terunggah. Laporan tetap tersimpan di perangkat ini dan terkirim saat Anda masuk lagi.' : 'Data di perangkat ini akan dibersihkan.', 'Keluar', async () => { await keluar(); }); };
async function keluar(pesan) { Sesi.hapus(); kini = null; Object.keys(SAR).forEach((k) => delete SAR[k]); PILIH.clear(); [LAPOR, REKAP].forEach((o) => Object.keys(o).forEach((k) => delete o[k])); Object.assign(WA, { r: null, k: null, t: 0, tk: 0 }); LOG.d = null; LOG.t = 0; SAMPAH.d = null; SAMPAH.t = 0; ABSN.draf.clear(); ABSN.rekap.clear(); ABSN.log = []; Pindaian.d = []; Object.assign(LAYANI, { mode: 'pinjam', orang: null, eks: null, log: [], hadir: {} }); Object.keys(BOSS).forEach((k) => { BOSS[k] = ""; }); Foto.m.clear(); Keluar.d.clear(); await Data.bersihkan(); $$('dialog[open]').forEach((d) => d.close()); layarMasuk(); if (pesan) toast(pesan, 'info'); }

/* ---------- pencarian di seluruh aplikasi, langsung dari data di perangkat */
function cariSemua(q) {
  const o = [], t = (j, ik, a) => { if (a.length) o.push(`<h4>${j}</h4>` + a.slice(0, 5).map((x) => `<a href="#/${x[0]}">${ikon(ik)}<span><b>${h(x[1])}</b><small>${h(x[2])}</small></span></a>`).join('')); };
  t('Siswa', 'graduation-cap', Data.semua('Siswa').filter((s) => cocok([s.Nama, s.NIS, s.NISN].join(' '), q)).map((s) => ['induk/siswa/' + s.ID, s.Nama, (namaKelas(s.RombelID) || s.Status) + ' • NISN ' + (s.NISN || '–')]));
  t('Surat keluar', 'mail', Data.semua('SuratKeluar').filter((s) => cocok([s.Nomor, s.Perihal, s.Tujuan].join(' '), q)).map((s) => ['surat/keluar?' + s.Nomor, s.Nomor, s.Perihal]));
  t('Surat masuk', 'inbox', Data.semua('SuratMasuk').filter((s) => cocok([s.NoAgenda, s.Perihal, s.Pengirim].join(' '), q)).map((s) => ['surat/masuk/' + s.ID, s.NoAgenda + ' ' + s.Pengirim, s.Perihal]));
  t('Legalisir', 'stamp', Data.semua('Legalisir').filter((s) => cocok([s.Nomor, s.NamaAlumni, s.NoIjazah].join(' '), q)).map((s) => ['legalisir/' + s.ID, s.NamaAlumni, (s.Nomor || 'Belum bernomor') + ' • ' + s.Status]));
  t('Aset', 'package', Data.semua('Aset').filter((s) => cocok([s.Kode, s.Nama, s.Merek, s.Lokasi].join(' '), q)).map((s) => ['sarpras/aset/' + s.ID, s.Nama, s.Kode + ' • ' + (s.Lokasi || 'Tanpa lokasi')]));
  t('Belanja BOS', 'wallet', Data.semua('Belanja').filter((s) => cocok([s.NoBukti, s.Uraian, s.Penerima].join(' '), q)).map((s) => ['bos/belanja/' + s.ID, s.Uraian, s.NoBukti + ' • ' + rupiah(s.Total)]));
  t('Buku', 'library', Data.semua('Buku').filter((s) => cocok([s.Judul, s.Pengarang].join(' '), q)).map((s) => ['perpus/katalog/' + s.ID, s.Judul, s.Pengarang || s.Jenis]));
  return o.join('') || '<p class="samar">Tidak ditemukan.</p>';
}

/* ---------- masuk */
function layarMasuk() {
  document.title = 'Masuk — SIAS Teluk Mengkudu'; kini = null;
  $('#akar').innerHTML = `<main class="masuk"><section class="kartu"><span class="logo besar">${logo()}</span><h1>Masuk ke SIAS</h1><p>${h(INFO.NAMA_SEKOLAH || 'SMP Negeri 1 Teluk Mengkudu')}</p>${SIAP ? '' : `<p class="catatan merah">${ikon('triangle-alert')}<span><b>Konfigurasi belum lengkap.</b> Isi alamat server (berakhiran /exec) di berkas js/config.js.</span></p>`}<form id="fMasuk" novalidate><div class="isian"><label for="mN">Email atau Username <b class="wajib">*</b></label><div class="berikon">${ikon('user')}<input id="mN" name="nama" required autocomplete="username" autocapitalize="none" spellcheck="false"></div><small class="salahnya"></small></div><div class="isian"><label for="mS">Kata sandi <b class="wajib">*</b></label><div class="berikon">${ikon('lock')}<input id="mS" name="sandi" type="password" required autocomplete="current-password"><button type="button" class="ikonbtn" id="mata" aria-label="Tampilkan kata sandi">${ikon('eye')}</button></div><small class="salahnya"></small></div><p class="galat-form" role="alert" hidden></p><button type="submit" class="btn penuh">Masuk</button><p class="kecil samar">Lupa sandi? Hubungi Admin sekolah.</p></form><small>Administrasi Sekolah Terpadu • Versi ${VERSI}</small></section></main>`;
  $('#mata').onclick = (e) => { const i = $('#mS'), l = i.type === 'password'; i.type = l ? 'text' : 'password'; e.currentTarget.innerHTML = ikon(l ? 'eye-off' : 'eye'); e.currentTarget.setAttribute('aria-label', l ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'); };
  const f = $('#fMasuk'), g = $('.galat-form', f), b = $('button[type=submit]', f);
  f.addEventListener('submit', async (e) => { e.preventDefault(); if (!periksa(f)) return; g.hidden = true; muat(b, true); try { const r = await api('auth.masuk', dataForm(f)); Sesi.simpan(r.token, r.profil); if (r.harusGanti) { Sesi.hapus(); return layarGanti(r, f.sandi.value); } await mulai(r.sinkron); } catch (x) { g.textContent = x.message; g.hidden = false; } finally { muat(b, false); } });
  if (SIAP) api('publik.info').then((i) => { const beda = i.LOGO !== INFO.LOGO; simpanInfo(i); if (beda && $('.masuk .logo')) $('.masuk .logo').innerHTML = logo(); }).catch(() => {});
}
function layarGanti(r, lama) {
  $('#akar').innerHTML = `<main class="masuk"><section class="kartu"><span class="logo besar">${ikon('key-round')}</span><h1>Buat kata sandi baru</h1><p>Halo ${h(r.profil.nama)}, ganti sandi awal dengan sandi Anda sendiri.</p><form id="fG" novalidate>${isianSandi()}<p class="galat-form" role="alert" hidden></p><button type="submit" class="btn penuh">Simpan & Masuk</button></form></section></main>`;
  const f = $('#fG'), g = $('.galat-form', f), b = $('button[type=submit]', f); f.lama.value = lama; f.baru.focus();
  f.addEventListener('submit', async (e) => { e.preventDefault(); if (!periksa(f)) return; g.hidden = true; muat(b, true); Sesi.token = r.token; try { await gantiSandi(dataForm(f)); await mulai(); } catch (x) { Sesi.token = null; g.textContent = x.message; g.hidden = false; } finally { muat(b, false); } });
}
async function mulai(s) {
  if (s) Data.terapkanSinkron(s); await Keluar.muat(); Pindaian.muat(); $('#akar').innerHTML = ''; if (/^#\/?v\//.test(location.hash)) location.hash = '#/beranda'; gambar(); Keluar.jalan();
  /* Alamat aplikasi dicatat otomatis sekali agar QR dan tautan WA benar */
  if (adminkah() && !Data.setelan('APP_URL') && location.protocol === 'https:') api('setelan.simpan', { isi: { APP_URL: alamatApp() } }).catch(() => {});
}

/* ---------- halaman publik dari QR */
async function layarVerifikasi(kode) {
  kini = { publik: kode }; document.title = 'Verifikasi Legalisir — SIAS'; const bg = (x) => { $('#akar').innerHTML = `<main class="masuk verif"><section class="kartu"><span class="logo besar">${logo()}</span>${x}</section></main>`; }; bg(rangka(4));
  try {
    const r = await api('publik.verifikasi', { kode }), s = `<small>${h(r.sekolah || '')}</small>`;
    if (!r.ada) return bg(`<span class="tanda merah">${ikon('circle-x')}</span><h1>Tidak Ditemukan</h1><p>Kode ini tidak tercatat di sekolah. Periksa ulang dokumen atau hubungi sekolah.</p>${s}`);
    const w = r.sah ? 'hijau' : r.status === 'Dibatalkan' ? 'merah' : 'kuning'; bg(`<span class="tanda ${w}">${ikon(r.sah ? 'circle-check' : r.status === 'Dibatalkan' ? 'circle-x' : 'clock')}</span><h1>${r.sah ? 'Legalisir Tercatat' : r.status}</h1><p>${r.sah ? 'Dokumen terverifikasi dalam sistem sekolah.' : r.status === 'Dibatalkan' ? 'Legalisir ini sudah dibatalkan sekolah dan tidak berlaku.' : 'Legalisir tercatat, tetapi belum disahkan Kepala Sekolah.'}</p><dl>${[['Nama alumni', h(r.nama)], ['Nomor', `<span class="mono">${h(r.nomor)}</span>`], ['Tanggal', tgl(r.tanggal)], ['Jumlah salinan', r.salinan + ' lembar']].map((x) => `<div><dt>${x[0]}</dt><dd>${x[1]}</dd></div>`).join('')}</dl><small>Diterbitkan oleh ${h(r.sekolah)}. Cocokkan nama di atas dengan ijazah.</small>`);
  } catch (e) { bg(`${kosong('cloud-off', 'Belum bisa memeriksa', e.message)}<button type="button" class="btn" data-aksi="ulangVerif">Coba lagi</button>`); }
}
AKSI.muatUlang = () => location.reload();
AKSI.ulangVerif = () => gambar();

/* ---------- pendengar umum */
document.addEventListener('click', (e) => {
  const hal = e.target.closest('[data-hal]'); if (hal) { const [k, p] = hal.dataset.hal.split('|'); HAL[k] = +p; gambarDaftar(); const d = $('#dft'); if (d && d.getBoundingClientRect().top < 0) d.scrollIntoView(); return; }
  const a = e.target.closest('[data-aksi]'); if (a && AKSI[a.dataset.aksi]) { AKSI[a.dataset.aksi](a, e); }
  if (!e.target.closest('.cariglobal') || e.target.closest('#hasilCari a')) { const c = $('#hasilCari'); if (c) c.hidden = true; }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('tr[data-aksi]')) e.target.click(); if (e.key === 'Escape') { const c = $('#hasilCari'); if (c) c.hidden = true; } if (e.key === '/' && !e.target.closest('input,textarea,select,dialog')) { const c = $('#cariSemua'); if (c) { e.preventDefault(); c.focus(); } } });
document.addEventListener('input', (e) => {
  const t = e.target; if (t.dataset.sar && kini) { const k = kini.kunci; sar(k)[t.dataset.sar] = t.value; Object.keys(HAL).forEach((x) => { HAL[x] = 1; }); gambarDaftar(); }
  if (t.id === 'cariSemua') { const c = $('#hasilCari'), q = t.value.trim(); c.hidden = q.length < 2; if (q.length > 1) c.innerHTML = cariSemua(q); }
});
document.addEventListener('change', (e) => { const t = e.target; if (t.dataset.pilih) { if (t.checked) PILIH.add(t.dataset.pilih); else PILIH.delete(t.dataset.pilih); gambarDaftar(); } if (t.dataset.pilihsemua !== undefined) { saringSiswa().forEach((r) => t.checked ? PILIH.add(r.ID) : PILIH.delete(r.ID)); gambarDaftar(); } });
document.addEventListener('submit', async (e) => { const f = e.target.closest('form[data-kirim]'); if (!f) return; e.preventDefault(); if (!periksa(f)) return; const b = $('button[type=submit]', f); muat(b, true); try { await KIRIM[f.dataset.kirim](dataForm(f)); } catch (x) { galat(x); } finally { muat(b, false); } });
addEventListener('hashchange', () => { const m = /^#\/surat\/keluar\?(.+)$/.exec(location.hash); if (m) { const s = sar('surat/keluar'); s.q = decodeURIComponent(m[1]); s.b = s.j = s.s = ''; kini = null; history.replaceState(null, '', '#/surat/keluar'); } gambar(); });

/* ---------- mulai: gambar dari data di perangkat dulu, baru sinkron */
(async () => {
  Sesi.muat(); jagaSinkron(); if (rute().publik !== undefined) return gambar(); if (!Sesi.token) return layarMasuk();
  const ada = await Data.muat(); if (ada) { await mulai(); Data.sinkron().catch(() => {}); }
  else { $('#akar').innerHTML = `<main class="masuk"><section class="kartu">${rangka(5)}<p>Menyiapkan data…</p></section></main>`; try { await Data.sinkron(); await mulai(); } catch (e) { if (Sesi.token) $('#akar').innerHTML = `<main class="masuk"><section class="kartu">${kosong('cloud-off', 'Belum bisa memuat data', e.message)}<button type="button" class="btn" data-aksi="muatUlang">Coba lagi</button></section></main>`; } }
})();
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  /* Versi baru terpasang di belakang layar: beri tahu, jangan memuat ulang saat orang sedang mengetik */
  const lama = !!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (lama) toast('SIAS sudah diperbarui.', 'info', { label: 'Muat ulang', fn: () => location.reload() }); });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
