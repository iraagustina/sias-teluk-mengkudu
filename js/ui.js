/* ui.js — komponen layar: pemberitahuan, jendela, formulir, tabel, grafik, cetak, dan Excel. */
'use strict';

/* ---------- pemberitahuan */
function toast(pesan, jenis = 'baik', aksi) {
  const t = document.createElement('div'); t.className = 'toast ' + jenis; t.innerHTML = ikon({ baik: 'circle-check', salah: 'triangle-alert', info: 'info' }[jenis]) + `<span>${h(pesan)}</span>` + (aksi ? `<button type="button">${h(aksi.label)}</button>` : '');
  if (aksi) $('button', t).onclick = () => { t.remove(); aksi.fn(); };
  $('#toast').append(t); setTimeout(() => t.remove(), jenis === 'salah' || aksi ? 8000 : 3500);
}
const galat = (e) => { if (e.kode !== 'SESI') toast(e.message || 'Terjadi kesalahan.', 'salah'); };

/* ---------- jendela */
function jendela({ judul, isi, kaki = '', lebar = '', pasang, saatTutup }) {
  const d = document.createElement('dialog'); d.className = 'jendela ' + lebar; d.setAttribute('aria-label', judul);
  d.innerHTML = `<form method="dialog" novalidate><header><h2>${h(judul)}</h2><button type="button" class="ikonbtn" data-tutup aria-label="Tutup">${ikon('x')}</button></header><div class="badan">${isi}</div>${kaki ? `<footer>${kaki}</footer>` : ''}</form>`;
  document.body.append(d); d.addEventListener('close', () => { d.remove(); saatTutup && saatTutup(); });
  d.addEventListener('click', (e) => { if (e.target.closest('[data-tutup]')) d.close(); });
  let turun; d.addEventListener('pointerdown', (e) => { turun = e.target === d; }); d.addEventListener('click', (e) => { if (e.target === d && turun && !$('input,textarea,select', d)) d.close(); });
  $('form', d).addEventListener('submit', (e) => e.preventDefault()); d.showModal(); pasang && pasang(d); return d;
}
/* Formulir di dalam jendela. kirim(data) boleh melempar galat; pesannya tampil di formulir. */
function formulir({ judul, isi, tombol = 'Simpan', bahaya, lebar, kirim: fn, pasang, tutupDulu, hapus }) {
  const d = jendela({
    judul, lebar, isi: isi + '<p class="galat-form" role="alert" hidden></p>', kaki: `${hapus ? `<button type="button" class="btn garis merah kirisendiri" data-aksi="hapusData" data-t="${hapus[0]}" data-id="${h(hapus[1])}">${ikon('trash-2')}Hapus</button>` : ''}<button type="button" class="btn garis" data-tutup>Batal</button><button type="submit" class="btn ${bahaya ? 'bahaya' : ''}">${h(tombol)}</button>`,
    pasang(d) {
      const f = $('form', d), b = $('button[type=submit]', d), g = $('.galat-form', d);
      f.addEventListener('submit', async () => {
        if (!periksa(f)) return; const data = dataForm(f); g.hidden = true;
        if (tutupDulu) { d.close(); fn(data).catch((e) => toast(e.message, 'salah', { label: 'Perbaiki', fn: () => { const n = formulir({ judul, isi, tombol, bahaya, lebar, kirim: fn, pasang, tutupDulu, hapus }); isiForm($('form', n), data); } })); return; }
        muat(b, true); try { await fn(data, d); d.close(); } catch (e) { if (e.kode === 'SESI') { d.close(); return; } g.textContent = e.message; g.hidden = false; g.scrollIntoView({ block: 'nearest' }); } finally { muat(b, false); }
      });
      pasang && pasang(d);
    }
  }); return d;
}
const tanya = (judul, isi, tombol, fn, bahaya) => formulir({ judul, isi: `<p>${h(isi)}</p>`, tombol, bahaya, kirim: fn, lebar: 'kecil' });
const muat = (b, ya) => { if (!b) return; b.disabled = ya; b.classList.toggle('memuat', ya); };
function periksa(f) {
  let ok = true, awal;
  $$('[required],[pattern]', f).forEach((e) => { const s = e.closest('.isian'), salah = !e.checkValidity() || (e.required && !String(e.value).trim()); if (s) { s.classList.toggle('salah', salah); const p = $('.salahnya', s); if (p) p.textContent = salah ? (String(e.value).trim() ? e.title || 'Isian tidak valid.' : 'Wajib diisi.') : ''; } e.setAttribute('aria-invalid', salah); if (salah && !awal) awal = e; ok = ok && !salah; });
  if (awal) awal.focus(); return ok;
}
function dataForm(f) { const o = {}; $$('[name]', f).forEach((e) => { if (e.type === 'checkbox') { if (e.dataset.larik !== undefined) { o[e.name] ||= []; if (e.checked) o[e.name].push(e.value); } else o[e.name] = e.checked; } else if (e.type === 'radio') { if (e.checked) o[e.name] = e.value; } else if (e.type !== 'file') o[e.name] = e.value.trim(); }); return o; }
function isiForm(f, d) { $$('[name]', f).forEach((e) => { const v = d[e.name]; if (v === undefined) return; if (e.type === 'checkbox') e.checked = Array.isArray(v) ? v.includes(e.value) : !!v; else if (e.type === 'radio') e.checked = e.value === v; else if (e.type !== 'file') e.value = v; }); }

/* ---------- isian */
const at = (o) => Object.entries(o).map(([k, v]) => v === true ? ' ' + k : v === false || v == null || v === '' ? '' : ` ${k}="${h(v)}"`).join('');
let noIsian = 0;
function bungkus(l, isi, o, id) { return `<div class="isian ${o.k || ''}"><label for="${id}">${h(l)}${o.w ? ' <b class="wajib">*</b>' : ''}</label>${isi}${o.b ? `<small>${o.b}</small>` : ''}<small class="salahnya" role="alert"></small></div>`; }
const F = {
  teks(n, l, v = '', o = {}) { const id = 'f' + (++noIsian); return bungkus(l, `<input id="${id}" name="${n}" value="${h(v)}"${at({ type: o.t || 'text', required: !!o.w, placeholder: o.p, pattern: o.pola, title: o.judul, inputmode: o.mode, maxlength: o.maks, min: o.min, max: o.max, list: o.list, autocomplete: o.auto || 'off', autocapitalize: o.cap })}>`, o, id); },
  tgl(n, l, v, o = {}) { return F.teks(n, l, v, { ...o, t: 'date' }); },
  area(n, l, v = '', o = {}) { const id = 'f' + (++noIsian); return bungkus(l, `<textarea id="${id}" name="${n}" rows="${o.r || 3}"${at({ required: !!o.w, placeholder: o.p, maxlength: o.maks })}>${h(v)}</textarea>`, o, id); },
  pilih(n, l, v, opsi, o = {}) { const id = 'f' + (++noIsian); return bungkus(l, `<select id="${id}" name="${n}"${at({ required: !!o.w })}>${F.opsi(opsi, v, o.kosong)}</select>`, o, id); },
  opsi: (a, v, kosong) => (kosong !== undefined ? `<option value="">${h(kosong)}</option>` : '') + a.map((x) => { const [k, t] = Array.isArray(x) ? x : [x, x]; return `<option value="${h(k)}"${String(k) === String(v ?? '') ? ' selected' : ''}>${h(t)}</option>`; }).join(''),
  cek: (n, l, v, o = {}) => `<label class="cek ${o.k || ''}"><input type="checkbox" name="${n}"${v ? ' checked' : ''}${o.nilai ? ` value="${h(o.nilai)}" data-larik` : ''}><span>${h(l)}</span></label>`
};

/* 1250000 → "satu juta dua ratus lima puluh ribu" */
function terbilang(n) {
  n = Math.round(Math.abs(n || 0)); const s = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
  const b = (x) => x < 12 ? s[x] : x < 20 ? s[x - 10] + ' belas' : x < 100 ? s[Math.floor(x / 10)] + ' puluh ' + b(x % 10) : x < 200 ? 'seratus ' + b(x - 100) : x < 1000 ? s[Math.floor(x / 100)] + ' ratus ' + b(x % 100) : x < 2000 ? 'seribu ' + b(x - 1000) : x < 1e6 ? b(Math.floor(x / 1000)) + ' ribu ' + b(x % 1000) : x < 1e9 ? b(Math.floor(x / 1e6)) + ' juta ' + b(x % 1e6) : b(Math.floor(x / 1e9)) + ' miliar ' + b(x % 1e9);
  return n ? b(n).replace(/\s+/g, ' ').trim() : 'nol';
}
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'], namaHari = (t) => HARI[new Date(t + 'T00:00:00Z').getUTCDay()];
const rupiah = (n) => 'Rp' + angka(Math.round(n || 0));
/* Rupiah ringkas untuk kartu angka: Rp12,5 jt */
const ringkasRp = (n) => { n = Number(n) || 0; const a = Math.abs(n), f = (x, s) => 'Rp' + x.toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' ' + s; return a >= 1e9 ? f(n / 1e9, 'M') : a >= 1e6 ? f(n / 1e6, 'jt') : rupiah(n); };

/* ---------- lencana, tab, keadaan kosong */
const WARNA = { Aktif: 'hijau', YA: 'hijau', Selesai: 'hijau', Disetujui: 'hijau', Disahkan: 'hijau', Terkirim: 'hijau', Terdaftar: 'hijau', Masuk: 'hijau', Baru: 'biru', Lulus: 'biru', Berjalan: 'biru', Disimpan: 'biru', Menunggu: 'kuning', Diproses: 'kuning', Diverifikasi: 'kuning', Mutasi: 'kuning', Antri: 'kuning', Kirim: 'kuning', Ditandatangani: 'ungu', Batal: 'merah', Gagal: 'merah', Keluar: 'merah', Perbaikan: 'merah', 'Tidak Terdaftar': 'merah', Diajukan: 'kuning', Dikembalikan: 'merah', Diterima: 'hijau', Ditolak: 'merah', Rencana: 'biru', Baik: 'hijau', 'Rusak Ringan': 'kuning', 'Rusak Berat': 'merah', Tinggi: 'merah', Sedang: 'kuning' };
const TULIS = { Perbaikan: 'Perlu perbaikan', YA: 'Aktif', TIDAK: 'Nonaktif', Kirim: 'Mengirim', Draft: 'Draf' };
const lencana = (s, w) => `<span class="lencana ${w || WARNA[s] || 'abu'}">${h(TULIS[s] || s)}</span>`;
const kosong = (ik, judul, isi, aksi = '') => `<div class="kosong">${ikon(ik)}<h3>${h(judul)}</h3><p>${h(isi)}</p>${aksi}</div>`;
const rangka = (n = 5) => `<div class="rangka" aria-label="Memuat">${'<i></i>'.repeat(n)}</div>`;
const tab = (daftar, aktif) => `<nav class="tab" aria-label="Bagian halaman">${daftar.map(([u, l]) => `<a href="#/${u}"${u === aktif ? ' aria-current="page"' : ''}>${h(l)}</a>`).join('')}</nav>`;
const avatar = (n, i = 0) => `<span class="avatar w${i % 4}">${h(inisial(n))}</span>`;
const orang = (n) => { let x = 0; for (const c of String(n)) x += c.charCodeAt(0); return avatar(n, x); };

/* ---------- tabel dengan halaman. kolom: [judul, fungsi isi, kelas] */
const HAL = {};
function tabel(id, kolom, baris, o = {}) {
  if (!baris.length) return o.kosong || kosong('inbox', 'Belum ada data', 'Data akan tampil di sini.');
  const per = o.per || 25, n = Math.ceil(baris.length / per), p = Math.min(HAL[id] || 1, n); HAL[id] = p; const mulai = (p - 1) * per, lihat = baris.slice(mulai, mulai + per);
  let nomor = []; if (n > 1) { nomor = [...new Set([1, p - 1, p, p + 1, n])].filter((x) => x >= 1 && x <= n); }
  return `<div class="tabelbungkus"><table class="tabel"><thead><tr>${kolom.map((k) => `<th scope="col" class="${k[2] || ''}">${h(k[0])}</th>`).join('')}</tr></thead><tbody>${lihat.map((r) => `<tr class="${r._tunda ? 'tunda' : ''} ${o.pilih && o.pilih === r.ID ? 'terpilih' : ''}"${o.aksi ? ` data-aksi="${o.aksi}" data-id="${h(r.ID)}" tabindex="0"` : ''}>${kolom.map((k) => `<td data-l="${h(k[0])}" class="${k[2] || ''}">${k[1](r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
  <div class="halaman"><span>${angka(mulai + 1)}–${angka(mulai + lihat.length)} dari ${angka(baris.length)}</span>${n > 1 ? `<div><button type="button" data-hal="${id}|${p - 1}" ${p === 1 ? 'disabled' : ''} aria-label="Sebelumnya">${ikon('chevron-left')}</button>${nomor.map((x, i) => (i && x - nomor[i - 1] > 1 ? '<em>…</em>' : '') + `<button type="button" data-hal="${id}|${x}"${x === p ? ' aria-current="true"' : ''}>${x}</button>`).join('')}<button type="button" data-hal="${id}|${p + 1}" ${p === n ? 'disabled' : ''} aria-label="Berikutnya">${ikon('chevron-right')}</button></div>` : ''}</div>`;
}

/* ---------- grafik SVG */
const cincin = (persen, ukuran = 96) => { const r = 40, k = 2 * Math.PI * r; return `<svg class="cincin" width="${ukuran}" height="${ukuran}" viewBox="0 0 100 100" role="img" aria-label="${persen} persen"><circle cx="50" cy="50" r="${r}"/><circle class="isi" cx="50" cy="50" r="${r}" stroke-dasharray="${k * persen / 100} ${k}" transform="rotate(-90 50 50)" ${persen ? '' : 'opacity="0"'}/><text x="50" y="50">${persen}%</text></svg>`; };
/* Batang berkelompok. seri = [[nama, kelas warna, [nilai…]]] */
function grafikBatang(label, seri, judul) {
  const maks = Math.max(1, ...seri.flatMap((s) => s[2])), langkah = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000].find((x) => maks / x <= 4) || Math.ceil(maks / 4), atas = Math.ceil(maks / langkah) * langkah, W = 560, H = 210, x0 = 34, y0 = 178, t = 156, lebar = (W - x0) / label.length, b = Math.min(26, lebar * .7 / seri.length);
  let g = ''; for (let v = 0; v <= atas; v += langkah) { const y = y0 - v / atas * t; g += `<line x1="${x0}" x2="${W}" y1="${y}" y2="${y}"/><text class="sumbu" x="${x0 - 8}" y="${y + 4}" text-anchor="end">${v}</text>`; }
  label.forEach((l, i) => { const cx = x0 + lebar * (i + .5); seri.forEach((s, j) => { const v = s[2][i], tg = v / atas * t, x = cx - b * seri.length / 2 + j * b; g += `<rect class="${s[1]}" x="${x + 1}" y="${y0 - tg}" width="${b - 2}" height="${tg}" rx="${Math.min(4, tg / 2)}"><title>${h(l)} · ${h(s[0])}: ${v}</title></rect>`; if (v) g += `<text class="nilai" x="${x + b / 2}" y="${y0 - tg - 5}" text-anchor="middle">${angka(v)}</text>`; }); g += `<text class="sumbu" x="${cx}" y="${y0 + 20}" text-anchor="middle">${h(l)}</text>`; });
  return `<figure class="grafik"><figcaption>${h(judul)}${seri.length > 1 ? `<span>${seri.map((s) => `<i class="${s[1]}"></i>${h(s[0])}`).join(' ')}</span>` : ''}</figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${h(judul)}">${g}</svg></figure>`;
}
/* Batang mendatar untuk membandingkan orang atau kategori */
const grafikDatar = (data, judul, tulis = angka) => { const m = Math.max(1, ...data.map((d) => d[1])); return `<figure class="grafik datar"><figcaption>${h(judul)}</figcaption>${data.map((d) => `<div><span>${h(d[0])}</span><i><b style="width:${d[1] / m * 100}%"></b></i><em>${tulis(d[1])}</em></div>`).join('')}</figure>`; };

/* ---------- QR */
const gambarQR = (teks) => { const q = qrcode(0, 'M'); q.addData(teks); q.make(); return q.createDataURL(6, 12); };
const alamatApp = () => (Data.setelan('APP_URL') || location.origin + location.pathname).replace(/index\.html$/, '');
const alamatVerif = (kode) => alamatApp() + '#/v/' + kode;

/* ---------- cetak / simpan sebagai PDF */
function kopSurat() {
  const s = (k) => Data.setelan(k), logo = s('LOGO');
  return `<div class="kop">${logo ? `<img src="${h(logo)}" alt="">` : ''}<div>${s('KOP_ATAS').split('\n').filter(Boolean).map((x) => `<p>${h(x)}</p>`).join('')}<h1>${h(s('NAMA_SEKOLAH').toUpperCase())}</h1>${s('ALAMAT') || s('KONTAK') ? `<small>${h([s('ALAMAT'), s('KONTAK')].filter(Boolean).join(' · '))}</small>` : ''}</div></div>`;
}
const tandaTangan = (tanggal, kiri) => `<div class="ttd">${kiri ? `<div><p>&nbsp;</p><p>${h(kiri[0])}</p><div class="ruang"></div><p><b>${h(kiri[1] || '........................................')}</b></p></div>` : '<div></div>'}<div><p>${h(Data.setelan('KOTA_TTD'))}, ${tgl(tanggal)}</p><p>Kepala Sekolah,</p><div class="ruang"></div><p><b>${h(Data.setelan('NAMA_KEPSEK') || '........................................')}</b></p><p>NIP ${h(Data.setelan('NIP_KEPSEK') || '................................')}</p></div></div>`;
/* Tanda tangan dua orang: [jabatan di atas nama, nama, NIP] */
const ttdDua = (tanggal, kiri, kanan) => { const s = (o, atas) => `<div><p>${atas}</p><p>${h(o[0])}</p><div class="ruang"></div><p><b>${h(o[1] || '........................................')}</b></p><p>NIP ${h(o[2] || '................................')}</p></div>`; return `<div class="ttd">${s(kiri, 'Mengetahui,')}${s(kanan, h(Data.setelan('KOTA_TTD')) + ', ' + tgl(tanggal))}</div>`; };
const pejabat = { kepsek: () => ['Kepala ' + Data.setelan('NAMA_SEKOLAH'), Data.setelan('NAMA_KEPSEK'), Data.setelan('NIP_KEPSEK')], bendahara: () => ['Bendahara BOS', Data.setelan('NAMA_BENDAHARA'), Data.setelan('NIP_BENDAHARA')], barang: () => ['Pengurus Barang', Data.setelan('NAMA_PENGURUS_BARANG'), Data.setelan('NIP_PENGURUS_BARANG')] };
async function cetak(isi, { nama = 'SIAS', mendatar } = {}) {
  const c = $('#cetak'), judul = document.title; c.innerHTML = isi; $('#gayaCetak').textContent = `@page{size:A4 ${mendatar ? 'landscape' : 'portrait'};margin:14mm}`;
  await Promise.all($$('img', c).map((i) => i.complete ? 0 : new Promise((ok) => { i.onload = i.onerror = ok; }))); await document.fonts.ready;
  document.title = nama.replace(/[\/\\:*?"<>|]/g, '-'); window.print(); setTimeout(() => { document.title = judul; }, 500);
}
const tabelCetak = (kepala, baris) => `<table><thead><tr>${kepala.map((k) => `<th>${h(k)}</th>`).join('')}</tr></thead><tbody>${baris.map((r) => `<tr>${r.map((c) => `<td>${h(c)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${kepala.length}">Tidak ada data.</td></tr>`}</tbody></table>`;
const cetakDaftar = (judul, sub, kepala, baris, mendatar = true) => cetak(`${kopSurat()}<h2>${h(judul)}</h2><p class="sub">${h(sub)}</p>${tabelCetak(kepala, baris)}${tandaTangan(hariIni())}`, { nama: judul, mendatar });

/* ---------- Excel. Sel boleh nilai biasa atau {v, s: gaya, f: rumus}. Lembar boleh punya lebar, gabung, mendatar. */
const GAYA = { judul: 2, tebal: 3, kepala: 4, kotak: 5, kotaktengah: 6, uang: 7, uangtebal: 8, hitam: 9, kotaktebal: 10, tengah: 11 };
const sel = (v, s, f) => ({ v, s, f });
function unduh(blob, nama) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama.replace(/[\/\\:*?"<>|]/g, '-'); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
const huruf = (n) => { let s = ''; for (n++; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
function unduhExcel(nama, lembar) {
  const x = (s) => h(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''), e = fflate.strToU8, X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', N = 'http://schemas.openxmlformats.org/', f = {};
  lembar.forEach((l, i) => {
    let lebar = l.lebar; if (!lebar) { lebar = []; l.baris.forEach((r) => r.forEach((c, j) => { lebar[j] = Math.min(50, Math.max(lebar[j] || 8, String((c && typeof c === 'object' ? c.v : c) ?? '').length + 2)); })); }
    f[`xl/worksheets/sheet${i + 1}.xml`] = e(`${X}<worksheet xmlns="${N}spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><cols>${lebar.map((w, j) => `<col min="${j + 1}" max="${j + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${l.baris.map((r, a) => `<row r="${a + 1}">${r.map((c, j) => { const alamat = `r="${huruf(j)}${a + 1}"`; if (c && typeof c === 'object') { const s = c.s ? ` s="${GAYA[c.s]}"` : '', f = c.f ? `<f>${x(c.f)}</f>` : ''; return c.v === '' || c.v == null ? `<c ${alamat}${s}>${f}</c>` : typeof c.v === 'number' ? `<c ${alamat}${s}>${f}<v>${c.v}</v></c>` : `<c ${alamat} t="inlineStr"${s}><is><t xml:space="preserve">${x(c.v)}</t></is></c>`; } const t = l.polos ? false : l.tebal ? l.tebal.includes(a) : a === 0, s = t ? ' s="1"' : ''; return typeof c === 'number' ? `<c r="${huruf(j)}${a + 1}"${s}><v>${c}</v></c>` : `<c r="${huruf(j)}${a + 1}" t="inlineStr"${s}><is><t xml:space="preserve">${x(c)}</t></is></c>`; }).join('')}</row>`).join('')}</sheetData>${l.gabung && l.gabung.length ? `<mergeCells count="${l.gabung.length}">${l.gabung.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}<pageSetup paperSize="9" orientation="${l.mendatar ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/></worksheet>`);
  });
  f['[Content_Types].xml'] = e(`${X}<Types xmlns="${N}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${lembar.map((l, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
  f['_rels/.rels'] = e(`${X}<Relationships xmlns="${N}package/2006/relationships"><Relationship Id="rId1" Type="${N}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  f['xl/workbook.xml'] = e(`${X}<workbook xmlns="${N}spreadsheetml/2006/main" xmlns:r="${N}officeDocument/2006/relationships"><sheets>${lembar.map((l, i) => `<sheet name="${x(l.nama.replace(/[\[\]:*?\/\\]/g, '-').slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
  f['xl/_rels/workbook.xml.rels'] = e(`${X}<Relationships xmlns="${N}package/2006/relationships">${lembar.map((l, i) => `<Relationship Id="rId${i + 1}" Type="${N}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId99" Type="${N}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  f['xl/styles.xml'] = e(`${X}<styleSheet xmlns="${N}spreadsheetml/2006/main"><fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="13"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3EFE1"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FF000000"/></patternFill></fill></fills><borders count="2"><border/><border>${['left', 'right', 'top', 'bottom'].map((b) => `<${b} style="thin"><color auto="1"/></${b}>`).join('')}</border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="12">${[[0, 0, 0], [1, 2, 0], [2, 0, 0, 0, 'c'], [1, 0, 0], [1, 0, 1, 0, 'cw'], [0, 0, 1, 0, 'w'], [0, 0, 1, 0, 'c'], [0, 0, 1, 3], [1, 0, 1, 3], [3, 3, 1], [1, 0, 1], [0, 0, 0, 0, 'c']].map(([a, b, c, n, r]) => `<xf numFmtId="${n || 0}" fontId="${a}" fillId="${b}" borderId="${c}" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1"${r ? ` applyAlignment="1"><alignment${/c/.test(r) ? ' horizontal="center"' : ''} vertical="center"${/w/.test(r) ? ' wrapText="1"' : ''}/></xf>` : '/>'}`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
  unduh(new Blob([fflate.zipSync(f)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nama + '.xlsx');
}
async function bacaTabel(file) {
  if (/\.csv$/i.test(file.name)) {
    const t = (await file.text()).replace(/^\ufeff/, ''), p = (t.split('\n')[0].match(/;/g) || []).length > (t.split('\n')[0].match(/,/g) || []).length ? ';' : ',', o = [[]]; let s = '', q = false;
    for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { s += '"'; i++; } else q = false; } else s += c; } else if (c === '"') q = true; else if (c === p) { o.at(-1).push(s); s = ''; } else if (c === '\n') { o.at(-1).push(s.replace(/\r$/, '')); s = ''; o.push([]); } else s += c; }
    o.at(-1).push(s); return o.filter((r) => r.some((c) => c.trim()));
  }
  if (!/\.xlsx$/i.test(file.name)) throw new Error('Pakai berkas .xlsx atau .csv. Berkas .xls lama: buka di Excel, lalu Simpan Sebagai .xlsx.');
  let z; try { z = fflate.unzipSync(new Uint8Array(await file.arrayBuffer()), { filter: (f) => /^xl\/(workbook|sharedStrings|worksheets\/sheet\d+)\.xml$|^xl\/_rels\/workbook/.test(f.name) && f.originalSize < 6e7 }); } catch (e) { throw new Error('Berkas Excel rusak atau berkata sandi.'); }
  const xml = (n) => z[n] ? new DOMParser().parseFromString(fflate.strFromU8(z[n]), 'application/xml') : null, tx = (e) => [...e.getElementsByTagName('t')].map((t) => t.textContent).join('');
  const ss = xml('xl/sharedStrings.xml'), teks = ss ? [...ss.getElementsByTagName('si')].map(tx) : [], rel = {}; [...((xml('xl/_rels/workbook.xml.rels') || { getElementsByTagName: () => [] }).getElementsByTagName('Relationship'))].forEach((r) => { rel[r.getAttribute('Id')] = r.getAttribute('Target').replace(/^\/?(xl\/)?/, 'xl/'); });
  const s1 = xml('xl/workbook.xml').getElementsByTagName('sheet')[0], sh = xml(rel[s1.getAttribute('r:id')] || 'xl/worksheets/sheet1.xml'); if (!sh) throw new Error('Lembar pertama tidak terbaca.');
  return [...sh.getElementsByTagName('row')].map((r) => { const o = []; [...r.getElementsByTagName('c')].forEach((c) => { let k = 0; for (const x of c.getAttribute('r').replace(/\d/g, '')) k = k * 26 + x.charCodeAt(0) - 64; const v = c.getElementsByTagName('v')[0], t = c.getAttribute('t'); o[k - 1] = t === 's' ? teks[+v.textContent] : t === 'inlineStr' ? tx(c) : v ? (/e/i.test(v.textContent) && !t ? String(Number(v.textContent)) : v.textContent) : ''; }); return Array.from(o, (x) => x ?? ''); }).filter((r) => r.some(Boolean));
}
/* Daftar akun baru: sandi awal hanya tampil sekali */
function tampilAkun(akun) {
  if (!akun || !akun.length) return;
  jendela({ judul: 'Akun siap dibagikan', isi: `<p class="catatan kuning">${ikon('triangle-alert')}<span>Kata sandi awal <b>hanya tampil sekali</b>. Salin atau unduh sekarang. Pegawai akan diminta menggantinya saat pertama masuk.</span></p><div class="tabelbungkus"><table class="tabel"><thead><tr><th>Nama</th><th>Username</th><th>Sandi awal</th></tr></thead><tbody>${akun.map((a) => `<tr><td data-l="Nama">${h(a.Nama)}</td><td data-l="Username" class="mono">${h(a.Username)}</td><td data-l="Sandi awal" class="mono">${h(a.SandiAwal)}</td></tr>`).join('')}</tbody></table></div>`, kaki: `<button type="button" class="btn garis" id="akSalin">${ikon('copy')}Salin</button><button type="button" class="btn" id="akUnduh">${ikon('download')}Unduh Excel</button>`,
    pasang(d) { $('#akSalin', d).onclick = () => salin(akun.map((a) => `${a.Nama}\nUsername: ${a.Username}\nSandi awal: ${a.SandiAwal}\n${alamatApp()}`).join('\n\n'), 'Data akun'); $('#akUnduh', d).onclick = () => unduhExcel('Akun SIAS', [{ nama: 'Akun', baris: [['Nama', 'Username', 'Sandi awal', 'Alamat'], ...akun.map((a) => [a.Nama, a.Username, a.SandiAwal, alamatApp()])] }]); } });
}
async function salin(teks, nama = 'Teks') { try { await navigator.clipboard.writeText(teks); toast(nama + ' disalin.'); } catch (e) { jendela({ judul: 'Salin manual', isi: `<textarea rows="6" readonly>${h(teks)}</textarea>`, pasang: (d) => $('textarea', d).select() }); } }
