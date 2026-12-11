/* Website publik EIGER Rajawali Surabaya — data dari API publik Apps Script (hanya konten tayang). */
(function () {
  'use strict';
  var CFG = window.EIGER_CONFIG || {};
  var $ = function (id) { return document.getElementById(id); };
  var DATA = null;
  var lastFetch = 0;
  var shown = CFG.pageSize || 12;
  var refreshTimer = null;

  // ---------- util ----------
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function rp(n) { return 'Rp ' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  var BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function fdt(ms) {
    var d = new Date(ms + 7 * 3600 * 1000);
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getUTCDate() + ' ' + BULAN[d.getUTCMonth()] + ' ' + d.getUTCFullYear() + ', ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ' WIB';
  }
  // Hanya izinkan URL https ke host yang diharapkan (pertahanan berlapis terhadap data rusak).
  function safeUrl(u, hosts) {
    if (typeof u !== 'string') return null;
    var m = /^https:\/\/([^/?#:@]+)/i.exec(u);
    if (!m) return null;
    var h = m[1].toLowerCase();
    return hosts.some(function (x) { return h === x || h.slice(-(x.length + 1)) === '.' + x; }) ? u : null;
  }
  var IMG_HOSTS = ['lh3.googleusercontent.com'];
  function img(u) { return safeUrl(u, IMG_HOSTS); }
  function waLink(text) {
    var n = DATA && DATA.whatsapp ? DATA.whatsapp.number : (!DATA && CFG.fallback ? CFG.fallback.whatsapp : null);
    if (!n || !/^62\d{8,13}$/.test(n)) return null;
    return 'https://wa.me/' + n + (text ? '?text=' + encodeURIComponent(text) : '');
  }
  function chatUrl() { return waLink('Halo admin EIGER ' + (DATA ? DATA.branch.shortName : 'Rajawali Surabaya') + ', saya ingin bertanya.'); }
  var chatIcon = '<svg class="icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M12 2.5a9.5 9.5 0 0 0-8.2 14.3L2.6 21.4l4.7-1.2A9.5 9.5 0 1 0 12 2.5Zm0 2a7.5 7.5 0 1 1-3.8 14l-.4-.2-2.4.6.6-2.3-.2-.4A7.5 7.5 0 0 1 12 4.5Z"/></svg>';
  function setLink(el, href) { if (!el) return; if (href) { el.href = href; el.hidden = false; } else { el.hidden = true; el.removeAttribute('href'); } }

  // ---------- data ----------
  function load() {
    if (!CFG.apiUrl || /GANTI_DENGAN/.test(CFG.apiUrl)) { showError('Konfigurasi API belum diisi (assets/config.js).'); return Promise.resolve(); }
    return fetch(CFG.apiUrl + '&t=' + Date.now(), { cache: 'no-store', redirect: 'follow', credentials: 'omit' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) {
        if (!d || !d.branch || !Array.isArray(d.products)) throw new Error('Data tidak valid');
        // Penjaga tambahan: jangan tampilkan promo yang (menurut jam perangkat) sudah lewat. Hanya menyembunyikan, tidak pernah menampilkan.
        var t = Date.now();
        d.promos = d.promos.filter(function (p) { return p.endsAt > t; });
        d.products = d.products.filter(function (p) { return p.endsAt > t; });
        if (d.featured && d.featured.endsAt <= t) d.featured = null;
        DATA = d; lastFetch = Date.now();
        renderAll();
        scheduleRefresh(d.validUntil);
      })
      .catch(function (e) { if (!DATA) showError('Promo belum bisa dimuat. Periksa koneksi lalu coba lagi.'); console.warn(e); });
  }
  function scheduleRefresh(validUntil) {
    clearTimeout(refreshTimer);
    var wait = Math.min(Math.max((validUntil || 0) - Date.now() + 2000, 15000), 10 * 60 * 1000);
    refreshTimer = setTimeout(load, wait);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - lastFetch > 60000) load(); });

  function showError(msg) {
    var wa = waLink('Halo admin EIGER Rajawali Surabaya, saya ingin bertanya promo terbaru.');
    var box = '<div class="empty" role="alert"><p>' + esc(msg) + '</p><div class="btn-row"><button class="btn btn-primary" type="button" data-retry>Coba lagi</button>' +
      (wa ? '<a class="btn btn-wa" href="' + esc(wa) + '" target="_blank" rel="noopener noreferrer">Tanya admin via WhatsApp</a>' : '') + '</div></div>';
    $('promo-list').innerHTML = box; $('promo-list').removeAttribute('aria-busy');
    $('product-grid').innerHTML = ''; $('product-grid').removeAttribute('aria-busy');
    $('hero').querySelector('.hero-benefit').textContent = 'Perlengkapan petualangan dan gaya hidup outdoor EIGER di Surabaya.';
    $('hero').querySelector('.hero-media').innerHTML = '';
    setLink($('wa-float'), chatUrl());
    Array.prototype.forEach.call(document.querySelectorAll('[data-retry]'), function (b) { b.addEventListener('click', load); });
  }

  // ---------- render ----------
  function renderAll() {
    var d = DATA; var b = d.branch;
    // Pengumuman
    $('announce').innerHTML = d.announcements.length ? '<div class="announce" role="region" aria-label="Pengumuman"><div class="wrap announce-inner">' + d.announcements.map(function (a) {
      var target = { promo: '#promo', katalog: '#katalog', lokasi: '#lokasi', komunitas: '#komunitas' }[a.link];
      return '<p>' + (target ? '<a href="' + target + '">' + esc(a.message) + '</a>' : esc(a.message)) + '</p>';
    }).join('') + '</div></div>' : '';
    // Header
    var logo = img(b.logo);
    // Logo lengkap dari dashboard (Info Cabang) menggantikan simbol + tulisan bawaan; bila kosong pakai simbol bawaan.
    $('brand-word').outerHTML = logo ? '<img class="brand-logo" id="brand-word" src="' + esc(logo) + '" alt="EIGER" width="120" height="32">' : '<span class="brand-word sr-only" id="brand-word">EIGER</span>';
    $('brand-mark').hidden = !!logo;
    setLink($('header-wa'), chatUrl()); setLink($('wa-float'), chatUrl()); setLink($('loc-wa'), chatUrl());
    renderHero(); renderInfoStrip(); renderPromos(); renderCategories(); renderFilters(); renderCatalog();
    // Lokasi
    $('loc-name').textContent = b.name;
    $('loc-address').textContent = b.address;
    $('loc-hours').textContent = b.openTime + '–' + b.closeTime + ' WIB' + (b.hoursNote ? ' (' + b.hoursNote + ')' : '');
    var open = isOpen(b.openTime, b.closeTime);
    $('open-state').textContent = open ? 'Sedang buka' : 'Sedang tutup';
    $('open-state').className = 'open-state ' + (open ? 'is-open' : 'is-closed'); $('open-state').hidden = false;
    $('loc-landmark-wrap').hidden = !b.landmark; $('loc-landmark').textContent = b.landmark || '';
    setLink($('maps-btn'), safeUrl(b.mapsUrl, ['share.google', 'maps.app.goo.gl', 'goo.gl', 'google.com', 'google.co.id', 'maps.google.com']));
    $('store-photo').innerHTML = img(b.storePhoto) ? '<img class="store-photo" src="' + esc(img(b.storePhoto)) + '" alt="Tampak toko ' + esc(b.name) + '" width="1200" height="800" loading="lazy">' : '';
    // Komunitas
    var c = d.community;
    $('komunitas').hidden = !c;
    if (c) {
      $('com-heading').textContent = c.name;
      $('com-desc').textContent = c.description || '';
      $('com-benefits').innerHTML = c.benefits.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
      $('com-activities').innerHTML = c.activities ? '<h3>Kegiatan</h3>' + c.activities.split('\n').filter(Boolean).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') : '';
      var invite = safeUrl(c.inviteUrl, ['whatsapp.com', 'chat.whatsapp.com', 't.me', 'telegram.me', 'instagram.com', 'facebook.com', 'line.me', 'discord.gg']);
      var req = waLink('Halo admin EIGER ' + b.shortName + ', saya ingin bergabung dengan ' + c.name + '. Boleh minta tautan undangannya?');
      $('com-cta').innerHTML = invite ? '<a class="btn btn-primary" href="' + esc(invite) + '" target="_blank" rel="noopener noreferrer">Gabung Komunitas<span class="sr-only"> (tab baru)</span></a>'
        : req ? '<a class="btn btn-wa" href="' + esc(req) + '" target="_blank" rel="noopener noreferrer">' + chatIcon + '<span>Minta Undangan via WhatsApp</span><span class="sr-only"> (tab baru)</span></a>' : '';
      $('com-photo').innerHTML = img(c.photo) ? '<img class="store-photo" src="' + esc(img(c.photo)) + '" alt="Kegiatan ' + esc(c.name) + '" width="1200" height="800" loading="lazy">' : '';
    }
    // Footer
    $('ft-brand').textContent = b.name; $('ft-address').textContent = b.address;
    $('ft-hours').textContent = 'Buka ' + b.openTime + '–' + b.closeTime + ' WIB' + (b.hoursNote ? ' · ' + b.hoursNote : '');
    if (d.whatsapp) { $('ft-wa').innerHTML = 'WhatsApp: <a href="' + esc(chatUrl()) + '" target="_blank" rel="noopener noreferrer">' + esc(d.whatsapp.display) + '</a>'; $('ft-wa').hidden = false; } else $('ft-wa').hidden = true;
    $('ft-social-wrap').hidden = !b.social.length;
    $('ft-social-list').innerHTML = b.social.map(function (s) {
      var u = safeUrl(s.url, ['instagram.com', 'tiktok.com', 'facebook.com', 'fb.com']);
      return u ? '<li><a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(s.label) + '</a></li>' : '';
    }).join('');
    $('ft-status').textContent = (b.official ? 'Website resmi ' + b.name + '. ' : 'Website promosi cabang ' + b.name + '. Bukan kanal resmi EIGER pusat. ') +
      'Harga dan promo berlaku di cabang ini sesuai periode & syarat yang tercantum. Ketersediaan stok dikonfirmasi melalui admin.';
    $('ft-note').hidden = !b.footerNote; $('ft-note').textContent = b.footerNote || '';
    $('ft-year').textContent = String(new Date().getFullYear());
    route();
  }

  function isOpen(o, c) {
    var d = new Date(Date.now() + 7 * 3600 * 1000);
    var m = d.getUTCHours() * 60 + d.getUTCMinutes();
    var a = o.split(':'); var z = c.split(':');
    var open = +a[0] * 60 + +a[1]; var close = +z[0] * 60 + +z[1];
    return close > open ? m >= open && m < close : m >= open || m < close;
  }

  function renderHero() {
    var d = DATA; var f = d.featured; var b = d.branch; var h = $('hero');
    if (f) {
      var banner = img(f.banner);
      h.innerHTML = '<div class="hero-copy"><p class="eyebrow">Promo unggulan · ' + esc(b.shortName) + '</p><h1 id="hero-title">' + esc(f.title) + '</h1>' +
        (f.summary ? '<p class="hero-benefit">' + esc(f.summary) + '</p>' : '') + '<p class="hero-period"><strong>Berakhir ' + esc(fdt(f.endsAt)) + '</strong></p>' +
        (f.branchOnly ? '<p class="tag-scope">Khusus cabang ' + esc(b.name) + '</p>' : '') +
        '<div class="hero-actions">' + (f.productCount ? '<a class="btn btn-primary btn-lg" href="#katalog" data-promo-filter="' + esc(f.slug) + '">Lihat Produk Diskon</a>' : '') +
        '<a class="btn btn-ghost-light btn-lg" href="#promo">Lihat Semua Promo</a></div></div>' +
        '<div class="hero-media">' + (banner ? '<img src="' + esc(banner) + '" alt="' + esc(f.bannerAlt || 'Banner ' + f.title) + '" width="1600" height="900" fetchpriority="high">' : '') + '</div>';
    } else {
      // Tanpa promo aktif: identitas cabang + tombol utama toko, tanpa klaim diskon.
      var hero = img(b.heroImage) || img(b.storePhoto);
      var chat = chatUrl();
      h.innerHTML = '<div class="hero-copy"><p class="eyebrow">' + esc(b.city) + ' · Buka ' + esc(b.openTime) + '–' + esc(b.closeTime) + ' WIB</p><h1 id="hero-title">' + esc(b.name) + '</h1>' +
        '<p class="hero-benefit">Perlengkapan petualangan dan gaya hidup outdoor EIGER di ' + esc(b.address.split(',')[0]) + ', ' + esc(b.city) + '.</p><div class="hero-actions">' +
        (chat ? '<a class="btn btn-primary btn-lg" href="' + esc(chat) + '" target="_blank" rel="noopener noreferrer">Chat Admin<span class="sr-only"> (WhatsApp, tab baru)</span></a>' : '') +
        (b.mapsUrl ? '<a class="btn btn-ghost-light btn-lg" href="' + esc(b.mapsUrl) + '" target="_blank" rel="noopener noreferrer">Buka di Google Maps<span class="sr-only"> (tab baru)</span></a>' : '') + '</div></div>' +
        '<div class="hero-media">' + (hero ? '<img src="' + esc(hero) + '" alt="Suasana toko ' + esc(b.name) + '" width="1600" height="900" fetchpriority="high">' : '') + '</div>';
    }
  }

  // Strip informasi utama (fakta dari data cabang; tidak ada klaim yang tidak bisa dibuktikan)
  var ICON = {
    clock: '<path d="M12 7v5l3 2"/><circle cx="12" cy="12" r="9"/>',
    pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    chat: '<path d="M4 19l1.4-3.6A8 8 0 1 1 8.5 19.3z"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>',
  };
  function svg(name) { return '<svg aria-hidden="true" focusable="false" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICON[name] + '</svg>'; }
  function renderInfoStrip() {
    var b = DATA.branch; var chat = chatUrl();
    var items = [
      ['clock', 'Buka ' + b.openTime + '–' + b.closeTime + ' WIB', (isOpen(b.openTime, b.closeTime) ? 'Sedang buka' : 'Sedang tutup') + (b.hoursNote ? ' · ' + b.hoursNote : ''), '#lokasi', false],
      ['pin', b.address.split(',')[0], b.city, '#lokasi', false],
      chat ? ['chat', 'Tanya stok via WhatsApp', DATA.whatsapp.display, chat, true] : null,
      ['tag', DATA.promos.length ? DATA.promos.length + ' promo aktif' : 'Promo cabang', DATA.products.length ? DATA.products.length + ' produk diskon' : 'Info promo terbaru', '#promo', false],
    ].filter(Boolean);
    $('info-strip').innerHTML = items.map(function (i) {
      return '<li><a href="' + esc(i[3]) + '"' + (i[4] ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + svg(i[0]) +
        '<span class="info-text"><strong>' + esc(i[1]) + '</strong><span>' + esc(i[2]) + '</span>' + (i[4] ? '<span class="sr-only"> (WhatsApp, tab baru)</span>' : '') + '</span></a></li>';
    }).join('');
    $('info-strip').hidden = false;
  }

  function promoCard(p) {
    var b = DATA.branch; var s = img(p.bannerSmall);
    return '<article class="promo-card"><div class="promo-media">' + (s ? '<img src="' + esc(s) + '" alt="' + esc(p.bannerAlt || 'Banner ' + p.title) + '" width="600" height="338" loading="lazy">' : '<div class="promo-noimg" aria-hidden="true"><span>PROMO</span></div>') + '</div>' +
      '<div class="promo-body">' + (p.branchOnly ? '<p class="tag-scope">Khusus cabang ' + esc(b.name) + '</p>' : '') +
      '<h3 class="promo-title"><a href="#promo/' + esc(p.slug) + '">' + esc(p.title) + '</a></h3>' + (p.summary ? '<p class="promo-summary">' + esc(p.summary) + '</p>' : '') +
      '<p class="promo-period"><span class="label">Periode:</span> ' + esc(fdt(p.startsAt)) + ' – ' + esc(fdt(p.endsAt)) + '</p>' +
      (p.terms.length ? '<div class="promo-terms"><p class="label">Syarat utama:</p><ul>' + p.terms.slice(0, 2).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>' : '') +
      '<div class="promo-actions">' + (p.productCount ? '<a class="btn btn-primary" href="#katalog" data-promo-filter="' + esc(p.slug) + '">Lihat Produk Diskon</a>' : '') +
      '<a class="btn btn-ghost" href="#promo/' + esc(p.slug) + '">Detail &amp; syarat<span class="sr-only"> ' + esc(p.title) + '</span></a></div></div></article>';
  }
  function renderPromos() {
    var el = $('promo-list'); el.removeAttribute('aria-busy');
    el.innerHTML = DATA.promos.length ? '<div class="promo-grid">' + DATA.promos.map(promoCard).join('') + '</div>' : '<p class="empty">Belum ada promo aktif saat ini.</p>';
  }
  function renderCategories() {
    var cats = DATA.categories;
    $('kategori-section').hidden = cats.length < 2;
    $('cat-list').innerHTML = cats.map(function (c) {
      var sample = DATA.products.filter(function (p) { return p.categorySlug === c.slug && p.image; })[0];
      var im = img(c.image) || (sample && img(sample.image));
      return '<li><a class="cat-card" href="#katalog" data-cat-filter="' + esc(c.slug) + '">' + (im ? '<img src="' + esc(im) + '" alt="" width="300" height="300" loading="lazy">' : '') +
        '<span class="cat-name">' + esc(c.name) + '</span><span class="cat-count">' + c.count + ' produk diskon</span></a></li>';
    }).join('');
  }
  function renderFilters() {
    var d = DATA;
    $('filters').hidden = !d.products.length;
    $('fw-cat').hidden = d.categories.length < 2;
    var curCat = $('f-cat').value;
    $('f-cat').innerHTML = '<option value="">Semua kategori</option>' + d.categories.map(function (c) { return '<option value="' + esc(c.slug) + '"' + (c.slug === curCat ? ' selected' : '') + '>' + esc(c.name) + ' (' + c.count + ')</option>'; }).join('');
    var promosWithProducts = d.promos.filter(function (p) { return p.productCount; });
    $('fw-promo').hidden = promosWithProducts.length < 2;
    var curPromo = $('f-promo').value;
    $('f-promo').innerHTML = '<option value="">Semua promo</option>' + promosWithProducts.map(function (p) { return '<option value="' + esc(p.slug) + '"' + (p.slug === curPromo ? ' selected' : '') + '>' + esc(p.title) + '</option>'; }).join('');
  }

  function productCard(p) {
    var b = DATA.branch;
    var msg = 'Halo, saya ingin tanya ketersediaan ' + p.name + ' dengan harga promo ' + rp(p.promoPrice) + ' di EIGER ' + b.shortName + '. Apakah masih tersedia?';
    var wa = waLink(msg); var im = img(p.image); var big = img(p.imageLarge);
    return '<article class="product-card"><div class="product-media">' +
      (im ? '<img src="' + esc(im) + '"' + (big ? ' srcset="' + esc(im) + ' 600w, ' + esc(big) + ' 1200w" sizes="(min-width: 1100px) 260px, (min-width: 700px) 33vw, 50vw"' : '') + ' alt="' + esc(p.name) + '" width="600" height="600" loading="lazy" decoding="async">'
        : '<div class="product-noimg"><span>Foto belum tersedia</span></div>') +
      (p.discountPct ? '<span class="badge-discount">Hemat ' + p.discountPct + '%</span>' : '') + '</div><div class="product-body">' +
      '<p class="product-cat">' + esc(p.category) + '</p><h3 class="product-name">' + esc(p.name) + '</h3>' +
      '<dl class="price"><div class="price-normal"><dt>Harga normal</dt><dd><del>' + rp(p.normalPrice) + '</del></dd></div><div class="price-promo"><dt>Harga promo</dt><dd>' + rp(p.promoPrice) + '</dd></div></dl>' +
      '<p class="product-promo"><span class="label-promo">Promo</span> <a href="#promo/' + esc(p.promoSlug) + '">' + esc(p.promoTitle) + '</a><span class="product-until">Berlaku s.d. ' + esc(fdt(p.endsAt)) + '</span></p>' +
      (wa ? '<a class="btn btn-wa btn-block" href="' + esc(wa) + '" target="_blank" rel="noopener noreferrer">' + chatIcon + '<span>Tanya Produk via WhatsApp</span><span class="sr-only">: ' + esc(p.name) + ' (tab baru)</span></a>' : '') + '</div></article>';
  }

  function filtered() {
    var q = $('f-q').value.trim().toLowerCase(); var cat = $('f-cat').value; var promo = $('f-promo').value; var sort = $('f-sort').value;
    var list = DATA.products.filter(function (p) {
      return (!q || p.name.toLowerCase().indexOf(q) >= 0) && (!cat || p.categorySlug === cat) && (!promo || p.promoSlugs.indexOf(promo) >= 0);
    });
    var by = {
      termurah: function (a, b) { return a.promoPrice - b.promoPrice; }, termahal: function (a, b) { return b.promoPrice - a.promoPrice; },
      diskon: function (a, b) { return (b.discountPct || 0) - (a.discountPct || 0); }, nama: function (a, b) { return a.name.localeCompare(b.name, 'id'); },
    }[sort] || function (a, b) { return (a.categorySort - b.categorySort) || (a.promoPrice - b.promoPrice); };
    return list.sort(by);
  }
  function renderCatalog() {
    var list = filtered(); var g = $('product-grid'); g.removeAttribute('aria-busy');
    var anyFilter = $('f-q').value || $('f-cat').value || $('f-promo').value;
    if (!list.length) {
      var wa = chatUrl();
      g.innerHTML = '<div class="empty catalog-empty"><p>' + (anyFilter ? 'Tidak ada produk diskon yang cocok dengan pencarian ini.' : 'Belum ada produk diskon yang berlaku saat ini.') + '</p>' +
        (wa ? '<p><a class="btn btn-wa" href="' + esc(wa) + '" target="_blank" rel="noopener noreferrer">Tanya admin via WhatsApp</a></p>' : '') + '</div>';
    } else {
      g.innerHTML = list.slice(0, shown).map(productCard).join('');
    }
    $('result-count').textContent = DATA.products.length ? list.length + ' produk ditemukan.' : '';
    $('load-more').hidden = list.length <= shown;
  }
  ['f-q', 'f-cat', 'f-promo', 'f-sort'].forEach(function (id) {
    $(id).addEventListener(id === 'f-q' ? 'input' : 'change', function () { shown = CFG.pageSize || 12; if (DATA) renderCatalog(); });
  });
  $('filters').addEventListener('submit', function (e) { e.preventDefault(); });
  $('load-more').addEventListener('click', function () {
    var before = shown; shown += CFG.pageSize || 12; renderCatalog();
    var next = $('product-grid').children[before]; if (next) { var a = next.querySelector('a'); if (a) a.focus(); }
  });
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-promo-filter],[data-cat-filter]');
    if (!a || !DATA) return;
    $('f-q').value = '';
    $('f-promo').value = a.getAttribute('data-promo-filter') || '';
    $('f-cat').value = a.getAttribute('data-cat-filter') || '';
    shown = CFG.pageSize || 12; renderCatalog();
  });

  // ---------- detail promo: #promo/<slug> ----------
  function route() {
    var m = /^#promo\/([a-z0-9-]{1,80})$/.exec(location.hash);
    var home = $('view-home'); var view = $('view-promo');
    if (!m || !DATA) { home.hidden = false; view.hidden = true; return; }
    var p = DATA.promos.filter(function (x) { return x.slug === m[1]; })[0];
    home.hidden = true; view.hidden = false;
    if (!p) {
      view.innerHTML = '<section class="section"><div class="wrap"><h1>Promo tidak ditemukan atau sudah berakhir</h1><p class="lead">Lihat promo lain yang sedang berlaku.</p><a class="btn btn-primary" href="#promo">Lihat promo aktif</a></div></section>';
    } else {
      var banner = img(p.banner); var b = DATA.branch;
      var items = DATA.products.filter(function (x) { return x.promoSlugs.indexOf(p.slug) >= 0; });
      view.innerHTML = '<article class="section"><div class="wrap"><nav aria-label="Remah roti" class="crumbs"><a href="#promo">Promo</a> <span aria-hidden="true">/</span> <span aria-current="page">' + esc(p.title) + '</span></nav>' +
        '<div class="promo-detail"><div class="promo-detail-media">' + (banner ? '<img src="' + esc(banner) + '" alt="' + esc(p.bannerAlt || 'Banner ' + p.title) + '" width="1600" height="900">' : '<div class="promo-noimg" aria-hidden="true"><span>PROMO</span></div>') + '</div><div>' +
        (p.branchOnly ? '<p class="tag-scope">Khusus cabang ' + esc(b.name) + '</p>' : '') + '<h1>' + esc(p.title) + '</h1>' + (p.summary ? '<p class="hero-benefit dark">' + esc(p.summary) + '</p>' : '') +
        '<p class="promo-period"><span class="label">Periode:</span> ' + esc(fdt(p.startsAt)) + ' – ' + esc(fdt(p.endsAt)) + '</p>' +
        (p.description ? '<div class="prose">' + p.description.split('\n').filter(Boolean).map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('') + '</div>' : '') +
        (p.terms.length ? '<h2 class="h3">Syarat &amp; ketentuan</h2><ul class="terms">' + p.terms.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '') + '</div></div>' +
        '<h2 id="pp-h">Produk dalam promo ini</h2>' + (items.length ? '<div class="product-grid">' + items.map(productCard).join('') + '</div>' : '<p class="empty">Belum ada produk diskon yang ditampilkan untuk promo ini.</p>') + '</div></article>';
    }
    document.title = (p ? p.title + ' — ' : '') + DATA.branch.name;
    view.querySelector('h1').setAttribute('tabindex', '-1'); view.querySelector('h1').focus(); window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', function () {
    var wasDetail = !$('view-promo').hidden;
    route();
    if (wasDetail && $('view-promo').hidden) {
      document.title = 'EIGER Adventure Store Rajawali Surabaya — Promo & Katalog Diskon';
      var target = document.getElementById(location.hash.slice(1)); if (target) target.scrollIntoView();
    }
  });

  // ---------- menu HP ----------
  var btn = document.querySelector('.nav-toggle'); var nav = $('site-nav');
  document.documentElement.classList.add('js');
  function setOpen(o) { btn.setAttribute('aria-expanded', String(o)); nav.classList.toggle('is-open', o); }
  btn.addEventListener('click', function () { setOpen(btn.getAttribute('aria-expanded') !== 'true'); });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') { setOpen(false); btn.focus(); } });

  // Penanda menu aktif sesuai bagian yang sedang dilihat
  if ('IntersectionObserver' in window) {
    var links = Array.prototype.slice.call(nav.querySelectorAll('a'));
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) {
          var on = a.getAttribute('href') === '#' + en.target.id;
          a.classList.toggle('is-active', on);
          if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    ['promo', 'katalog', 'lokasi', 'komunitas'].forEach(function (id) { var el = $(id); if (el) io.observe(el); });
  }

  setLink($('wa-float'), chatUrl());
  load();
})();
