# Carlo Commerce — MVP

SaaS multi-tenant untuk operasional UMKM: kasir (POS), layar dapur (KDS), pesanan WhatsApp, produk & stok.

**Stack:** Next.js 14 (App Router) · TypeScript · Tailwind · Supabase (Auth + Postgres + RLS + Realtime) · Google Apps Script (webhook WhatsApp) · Vercel

## Fitur

| Halaman | Fungsi |
|---|---|
| `/login` | Masuk / daftar (email + kata sandi) |
| onboarding | Akun baru membuat bisnis → otomatis jadi owner, dibuatkan kasir, metode bayar, kanal |
| `/` Overview | Omzet hari ini, jumlah pesanan, kanal, pesanan terbaru, stok menipis (real-time) |
| `/pos` Kasir | Buka/tutup shift, kas masuk/keluar, produk, keranjang + catatan item, diskon Rp/%, tunai (uang pas/cepat), QRIS/transfer, struk cetak 80mm |
| `/kds` Dapur | Papan Baru → Diproses → Siap, timer + peringatan terlambat, filter kanal, suara tiket baru, layar penuh, real-time |
| `/orders` Pesanan | Konfirmasi/tolak pembayaran QRIS & transfer, batalkan (stok kembali), refund (pengajuan → persetujuan owner/admin), tugas kurir |
| `/products` Produk | CRUD produk, kategori, HPP, lacak stok, batas stok rendah |
| `/settings` Pengaturan | Stok minus, tim (tambah staf via email), nomor WhatsApp pemesan, metode bayar |
| Webhook | `apps-script/Code.gs`: pesan `ORDER …` dari WhatsApp → order di KDS |

Peran: **owner, admin, cashier, operator, courier** — menu dan aksi mengikuti peran, dan semuanya dipaksa lagi oleh database.

## Keamanan (ringkas)

- Browser **tidak pernah menulis langsung** ke `orders`, `order_items`, `payments`, `cashier_shifts`, `cash_movements`, `refunds`, `receipts`. Semua lewat fungsi `SECURITY DEFINER` (migrasi 0003) yang memeriksa peran tenant.
- Harga, diskon, total dan stok dihitung di database. Stok dikunci (`FOR UPDATE`) dan dikurangi **sekali** per order (unique index).
- Checkout idempoten (`client_ref`) dan webhook idempoten (`message_id`): retry tidak menggandakan order/stok.
- QRIS/transfer **tidak pernah otomatis lunas**; harus dikonfirmasi kasir/admin.
- Isolasi antar-tenant lewat RLS; fungsi `ingest_whatsapp_order` hanya bisa dipanggil dengan service-role key.
- `SUPABASE_SERVICE_ROLE_KEY` hanya ada di Script Properties Apps Script, bukan di Next.js/Vercel.

## Setup

### 1. Supabase
1. Buat project Supabase.
2. SQL Editor → jalankan **berurutan**: `0001_core.sql`, `0002_pos.sql`, `0003_hardening_rpc.sql`.
3. Authentication → Providers → Email aktif. Untuk uji coba cepat, matikan “Confirm email” (nyalakan lagi untuk produksi).
4. Database → Replication: pastikan tabel `orders`, `order_items`, `payments` ada di publikasi `supabase_realtime` (migrasi 0003 sudah mencoba menambahkannya).

### 2. Vercel / lokal
```bash
cp .env.example .env.local   # isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY
npm install
npm run dev
```
Di Vercel: tambahkan dua variabel yang sama di Project Settings → Environment Variables.

### 3. Mulai memakai
1. Buka `/login` → Daftar → masuk → beri nama bisnis (jadi owner).
2. `/products` → tambah produk (isi stok & batas stok rendah bila perlu).
3. `/pos` → Buka Shift → jual.
4. `/kds` di tablet dapur → aktifkan suara (butuh satu ketukan karena aturan browser).
5. Staf: mereka daftar sendiri di `/login`, lalu owner menambahkan di Pengaturan → Tim.

### 4. WhatsApp (opsional)
1. Pengaturan → tambahkan nomor pemesan yang diizinkan.
2. Apps Script: tempel `apps-script/Code.gs`, isi Script Properties (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `WEBHOOK_SECRET`, opsional `FONNTE_TOKEN`).
3. Deploy sebagai Web app (Execute as: Me, access: Anyone). URL webhook untuk Fonnte: `<URL web app>?secret=<WEBHOOK_SECRET>`.
4. Format pesan pelanggan:
   ```
   ORDER
   Chiclin Original x2
   Es Teh x1
   Catatan: tanpa pedas
   ```
   Nama produk harus sama persis (tidak peka huruf besar/kecil) dengan nama di katalog.

> Cocokkan nama field payload webhook dengan pengaturan device Fonnte Anda; skrip menerima `sender/from`, `message/text`, `id/message_id`, dalam JSON maupun form.

## Alur status pesanan

`new → preparing → ready → (delivering) → completed`, dengan `cancelled` dari status mana pun sebelum lunas. Pesanan yang sudah dibayar tidak bisa dibatalkan, harus lewat refund.

## Catatan & batasan yang diketahui

- Shift wajib dibuka untuk berjualan di `/pos` (agar kas tercatat).
- Refund tunai memerlukan shift yang sedang terbuka saat disetujui; refund tidak mengembalikan stok otomatis (batalkan sebelum bayar bila ingin stok kembali).
- Satu nomor WhatsApp hanya bisa terdaftar di satu tenant.
- Daftar tim menampilkan ID pengguna (email tidak dapat dibaca dari sisi klien).
- Belum ada: resep/BOM, laporan terjadwal, cetak ke printer thermal langsung (struk memakai dialog cetak browser), pembayaran QRIS dinamis.
- “Hari ini” pada Overview memakai zona waktu perangkat.
- Aplikasi ini belum dibuild/dijalankan di sandbox pembuatnya (tanpa akses npm): SQL dan webhook sudah diuji, UI diverifikasi dengan harness React; jalankan `npm run build` pertama kali di lingkungan Anda dan laporkan error bila ada.

## Struktur
```
supabase/migrations/   0001 core · 0002 POS · 0003 hardening + RPC
src/app/(app)/         overview, pos, kds, orders, products, settings (di balik login)
src/app/login/         halaman login
src/lib/               supabase client, konteks tenant, format
src/middleware.ts      refresh sesi + redirect ke /login
apps-script/Code.gs    webhook WhatsApp
```
