// Konfigurasi website publik. Satu-satunya nilai yang WAJIB diganti saat pemasangan: apiUrl.
// apiUrl = URL Web App Apps Script (Deploy -> Web app -> URL .../exec) + "?api=public".
// fallback dipakai HANYA bila API tidak dapat dihubungi, agar pelanggan tetap bisa menghubungi toko.
window.EIGER_CONFIG = {
  apiUrl: 'https://script.google.com/macros/s/AKfycbyEDAzO3yp5twA6Edjo77PuDTtQ1Jj3E4UIURiGILlBPhRQcETDHIVSGeRowqpMVQsZ/exec?api=public',
  pageSize: 12,
  fallback: {
    whatsapp: '6281120213374',
    mapsUrl: 'https://share.google/VamymFPnSKiyuulbc',
  },
};
