/* sw.js — membuat SIAS terbuka seketika dan tetap bisa dibuka saat sinyal hilang.
   Berkas tampilan diambil dari cache lalu diperbarui di belakang layar. Data dari server tidak pernah disimpan di sini. */
const CACHE = 'sias-v1.4.0';
const BERKAS = ['./', 'css/style.css', 'js/config.js', 'js/ikon.js', 'js/vendor/fflate.js', 'js/vendor/qrcode.js', 'js/inti.js', 'js/ui.js', 'js/hal-utama.js', 'js/hal-data.js', 'js/hal-atur.js', 'js/hal-sarpras.js', 'js/hal-bos.js', 'js/hal-perpus.js', 'js/hal-absen.js', 'js/vendor/jsqr.js', 'js/app.js', 'fonts/jakarta.woff2', 'fonts/jbmono.woff2', 'img/latar.webp', 'img/sekolah.webp', 'img/arsip.webp', 'img/ijazah.webp', 'img/kegiatan.webp', 'img/ikon.svg', 'manifest.json'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BERKAS.map((b) => new Request(b, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('sias-') && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const kunci = e.request.mode === 'navigate' ? './' : e.request;
  const jaringan = fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r.ok) { const s = r.clone(); caches.open(CACHE).then((c) => c.put(kunci, s)); } return r; });
  /* config.js selalu dari jaringan dulu, agar pergantian alamat server langsung terpakai */
  if (u.pathname.endsWith('/js/config.js')) { e.respondWith(jaringan.catch(() => caches.match(kunci))); return; }
  e.waitUntil(jaringan.catch(() => {})); e.respondWith(caches.match(kunci).then((c) => c || jaringan));
});
