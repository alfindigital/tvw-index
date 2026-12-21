# StackCap: Index Kustom IDX untuk TradingView

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Bikin watchlist saham IDX yang bobotnya ditimbang market cap, lalu salin formula siap tempel ke TradingView untuk melihat chart index buatanmu sendiri. Untuk investor dan trader yang ingin membandingkan keranjang saham, misalnya 4 bank besar atau saham energi. Repo ini bernama `tvw-index`, tetapi aplikasi live bernama StackCap.

**Coba langsung: https://tv.lotmetrik.my.id**

## Yang bisa dilakukan

- Tambah saham lewat kode emiten (misalnya BBCA), atau mulai dari starter pack: 4 Big Banks, Blue Chip 10, Energy & Coal, Pak PP.
- Pilih bobot Market cap atau Free float (`src/lib/weight.ts`).
- Dapatkan formula TradingView dan skrip Pine Script, tinggal salin.
- Harga diambil dari Yahoo Finance lewat server aplikasi, dan bisa di-refresh.
- Simpan template watchlist di browser, urutkan daftar, dan bagikan lewat tautan berisi daftar kode saham.
- Halaman per saham (`/saham/KODE`) berisi saham beredar dan market cap.

## Cara menjalankan di komputer sendiri

```bash
git clone https://github.com/alfindigital/tvw-index.git
cd tvw-index
npm install      # atau: bun install (ada bun.lock)
npm run dev      # server pengembangan, alamat tampil di terminal
npm run build    # build produksi
npm run test     # tes unit (vitest)
npm run lint     # ESLint
```

Dibangun dengan TanStack Start, React, Tailwind CSS, shadcn/ui, dan Vite, dijalankan di Cloudflare Workers.

## Catatan privasi

Template watchlist disimpan di penyimpanan lokal browser kamu. Harga saham diminta lewat server aplikasi ke Yahoo Finance. Situs live memakai Microsoft Clarity untuk statistik pengunjung, dan hosting Lovable menambahkan skrip statistiknya sendiri.

## Catatan

Alat bantu hitung dan informasi, bukan saran investasi. Harga dari Yahoo Finance bisa tertunda atau tidak lengkap.

## Kontribusi dan lisensi

Lihat [CONTRIBUTING.md](CONTRIBUTING.md). Lisensi [MIT](LICENSE).
