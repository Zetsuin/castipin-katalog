# CastipIn Katalog (Katalog Jastip Mall)

Web katalog jastip (jasa titip) mall modern, cepat, minimalis, dan hemat biaya (100% infrastruktur gratis) untuk memudahkan pelanggan mencari barang, toko, dan mall yang bisa dititipkan, serta memudahkan admin mengelola katalog.

> **Catatan:** seluruh barang, toko, mall, dan harga di repo ini adalah **data contoh** untuk demonstrasi dan pengujian, bukan penawaran yang berlaku. Proyek ini masih dalam pengembangan dan belum dipasang untuk publik.
>
> Penjelasan produk, alasan desain, dan model data ada di [`docs/README.md`](docs/README.md).

---

## 🚀 Fitur Utama
1. **Pencarian Cepat & Filter Berantai (Faceted 4 Filter)**:
   - Mall → Kategori → Lantai → Toko + Kolom Pencarian teks bebas (AND logic).
   - Opsi dropdown berantai dan selalu menampilkan jumlah item yang cocok.
2. **Desain Mobile-First & Aksesibel**:
   - Palet warna lembut 60/30/10 (krem hangat, biru navy, aksen pink).
   - Dropdown beradaptasi menjadi *bottom sheet* di layar mobile (< 640px).
   - Touch target ≥ 44×44px, bebas auto-zoom di iOS (font ≥ 16px).
   - Kartu produk seragam rasio 4:3 dengan detail modal dan tombol pesan WhatsApp otomatis.
3. **Admin Dashboard Ringan**:
   - Autentikasi via Supabase Auth (khusus akun admin terdaftar).
   - Kompresi & resize gambar langsung di browser sebelum upload (WebP/JPEG, target ≤ 120 KB).
   - Form input 4 filter terintegrasi + manajemen master data (Mall, Kategori, Toko).
   - Fitur Export data ke format JSON dan CSV untuk backup berkala.
4. **Backend Serverless (Supabase Free Tier)**:
   - PostgreSQL dengan Row Level Security (RLS) anti-bocor.
   - Stored Procedures (RPC): `search_items` dan `get_filter_options` yang dioptimasi dengan indexing dan `pg_trgm`.

---

## 📂 Struktur Folder
```text
CastipIn_katalog/
├── docs/
│   └── README.md                # Ringkasan produk, keputusan desain & model data
├── public/
│   └── favicon.svg              # Logo & favicon aplikasi
├── src/
│   ├── config/
│   │   └── config.js            # Konfigurasi Supabase & nomor WhatsApp
│   ├── services/
│   │   ├── api.js               # Klien fetch API Supabase + Offline Mock Database
│   │   └── image-resize.js      # Utilitas client-side resize & kompresi WebP/JPEG (≤ 120 KB)
│   ├── components/
│   │   ├── dropdown.js          # Komponen dropdown kustom ARIA & bottom-sheet mobile
│   │   └── filters.js           # Filter state manager (15 kombinasi) & sync URL
│   ├── styles/
│   │   ├── tokens.css           # Design tokens: warna, tipografi, radius, bayangan
│   │   ├── base.css             # CSS reset & layout dasar
│   │   └── components.css       # Styling toolbar, cards, modal, admin UI
│   ├── main.js                  # Entry script controller untuk katalog publik
│   └── admin.js                 # Entry script controller untuk halaman admin
├── supabase/
│   ├── schema.sql                   # Skema tabel, foreign key, index, ekstensi
│   ├── functions.sql                # Stored procedures (search_items, get_filter_options)
│   ├── policies.sql                 # Row Level Security (RLS) & storage bucket
│   └── seed.sql                     # Data awal contoh (Mall, Toko, Kategori, Barang)
├── tests/
│   ├── test-plan.md                 # Rencana pengujian fungsional, visual, & keamanan
│   └── reports/                     # Catatan hasil uji lokal
├── .env.example
├── .gitattributes
├── .gitignore
└── README.md
```

---

## 💻 Menjalankan di Komputer Lokal

Cukup jalankan perintah dev standar di terminal (VS Code / PowerShell):

```bash
npm run dev
```

Server akan otomatis berjalan dan membuka browser di:
- **Katalog Publik:** `http://localhost:5173`
- **Dashboard Admin:** `http://localhost:5173/admin/`

> **Catatan Fitur Otomatis:**
> - Mendukung **Hot Reload / Live Reload** otomatis ketika file diedit.
> - Sudah mendukung akses dari HP pada jaringan Wi-Fi yang sama (lihat IP lokal yang tertera di terminal saat `npm run dev` berjalan).

---

## 🗄️ Menghubungkan ke Supabase (Free Tier)

1. Buat project baru gratis di [Supabase Dashboard](https://supabase.com). Pilih region terdekat (misal: Singapore).
2. Buka menu **SQL Editor** di Supabase, jalankan skrip berikut secara berurutan:
   - `supabase/schema.sql` (Membuat tabel & relasi)
   - `supabase/functions.sql` (Membuat fungsi RPC)
   - `supabase/policies.sql` (Mengatur keamanan RLS & Storage)
   - `supabase/seed.sql` (Mengisi data simulasi awal)
3. Buat bucket penyimpanan foto di menu **Storage**:
   - Buat bucket bernama `item-images` (centang *Public bucket*).
4. Buka **Project Settings → API**, salin `Project URL` dan `anon public key`.
5. Masukkan ke file `src/config/config.js`:
   ```javascript
   export const config = {
     SUPABASE_URL: "https://your-project-id.supabase.co",
     SUPABASE_ANON_KEY: "eyJhbGciOi...",
     WHATSAPP_PHONE: "6281234567890" // Nomor WA tujuan jastip
   };
   ```
6. **Akun Admin:**
   - Di Supabase Dashboard, buka **Authentication → Users**, buat user baru (Email & Password).
   - Di **Authentication → Providers → Email**, matikan opsi *Confirm email* (opsional untuk kemudahan) dan matikan *Enable Signups* agar publik tidak bisa mendaftar.
   - Daftarkan `user_id` user tersebut ke tabel `admins`:
     ```sql
     INSERT INTO public.admins (user_id) VALUES ('<UUID_USER_DARI_AUTH>');
     ```
