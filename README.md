# CastipIn Katalog (Katalog Jastip Mall)

Web katalog jastip (jasa titip) mall modern, cepat, minimalis, dan hemat biaya (100% infrastruktur gratis) untuk memudahkan pelanggan mencari barang, toko, dan mall yang bisa dititipkan, serta memudahkan admin mengelola katalog.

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
│   └── PRD.md                       # Dokumen Spesifikasi Produk (PRD v1.2)
├── frontend/                        # Aplikasi web frontend (Vanilla HTML/CSS/JS)
│   ├── index.html                   # Halaman katalog publik
│   ├── admin/
│   │   └── index.html               # Halaman admin katalog & master data
│   └── assets/
│       ├── css/
│       │   ├── tokens.css           # Variabel desain warna & tipografi
│       │   ├── base.css             # Reset & styling dasar
│       │   └── components.css       # Komponen: dropdown, kartu, modal, admin
│       ├── js/
│       │   ├── config.js            # URL & anon key Supabase (publik)
│       │   ├── api.js               # Klien fetch API Supabase murni
│       │   ├── dropdown.js          # Komponen dropdown kustom ARIA + bottom sheet
│       │   ├── filters.js           # Manajemen state filter & sinkronisasi URL
│       │   ├── image-resize.js      # Utility client-side resize & kompres WebP/JPEG
│       │   ├── app.js               # Controller utama katalog publik
│       │   └── admin.js             # Controller halaman admin
│       ├── fonts/
│       └── img/
├── supabase/
│   ├── schema.sql                   # Skema tabel, foreign key, index, ekstensi
│   ├── functions.sql                # Stored procedures (search_items, get_filter_options)
│   ├── policies.sql                 # Row Level Security (RLS) & storage bucket
│   └── seed.sql                     # Data awal contoh (Mall, Toko, Kategori, Barang)
├── qa/
│   ├── test-plan.md                 # Rencana pengujian fungsional, visual, & keamanan
│   └── reports/                     # Catatan hasil uji lokal
├── .env.example
├── .gitattributes
├── .gitignore
└── README.md
```

---

## 💻 Menjalankan di Komputer Lokal

Frontend tidak memerlukan proses build (*no build step required*). Cukup jalankan web server statis:

### Menggunakan Python (bawaan Windows/Mac/Linux):
```bash
python -m http.server 5173 --directory frontend
```

### Atau menggunakan Node.js (npx serve):
```bash
npx serve frontend -l 5173
```

- Buka Katalog Publik: `http://localhost:5173`
- Buka Dashboard Admin: `http://localhost:5173/admin/`

### Menguji dari HP (Satu Jaringan Wi-Fi):
1. Cari IP lokal komputer Anda (`ipconfig` di Windows, cari IPv4 Address misal: `192.168.1.50`).
2. Jalankan server:
   ```bash
   python -m http.server 5173 --bind 0.0.0.0 --directory frontend
   ```
3. Buka browser HP: `http://192.168.1.50:5173`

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
5. Masukkan ke file `frontend/assets/js/config.js`:
   ```javascript
   window.CASTIPIN_CONFIG = {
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
