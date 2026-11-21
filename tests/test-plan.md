# QA Test Plan — CastipIn Katalog

**Dokumen:** Rencana & Matriks Pengujian Kompatibilitas, Fungsionalitas, Visual, dan Keamanan  
**Versi:** 1.0 (Berdasarkan PRD v1.2)  
**Lingkungan:** Komputer Lokal (`http://localhost:5173`) & Perangkat Mobile Jaringan Lokal  

---

## 1. Matriks 15 Kombinasi Filter (Fungsional Utama)
Notasi: `M` = Mall, `K` = Kategori, `L` = Lantai, `T` = Toko. Setiap kombinasi diuji **tanpa search** dan **dengan search `q`**.

| No | Kode Kombinasi | Skenario Uji | Kriteria Lolos (Pass) |
|---|---|---|---|
| 1 | `M` | Pilih Mall saja (cth: Grand Indonesia) | Hanya menampilkan barang di mall terpilih. Opsi Kategori, Lantai, Toko terfilter sesuai mall. |
| 2 | `K` | Pilih Kategori saja (cth: Sepatu & Sandal) | Menampilkan semua sepatu dari mall manapun. Dropdown Mall, Lantai, Toko menampilkan jumlah yang relevan. |
| 3 | `L` | Pilih Lantai saja (cth: Lt. 1) | Menampilkan barang yang ada di toko-toko Lt. 1. |
| 4 | `T` | Pilih Toko saja (cth: Zara) | Menampilkan semua barang dari toko Zara di semua mall yang memilikinya. |
| 5 | `M + K` | Mall + Kategori | Irisan barang kategori X di mall Y. Opsi Lantai & Toko menyempit. |
| 6 | `M + L` | Mall + Lantai | Barang di lantai tertentu pada mall tertentu. |
| 7 | `M + T` | Mall + Toko | Barang di cabang toko tertentu pada mall tertentu. |
| 8 | `K + L` | Kategori + Lantai | Barang kategori tertentu di lantai tertentu lintas mall. |
| 9 | `K + T` | Kategori + Toko | Barang kategori tertentu di toko tertentu. |
| 10 | `L + T` | Lantai + Toko | Toko di lantai tersebut (apabila valid). |
| 11 | `M + K + L` | Mall + Kategori + Lantai | Irisan tepat 3 kriteria. |
| 12 | `M + K + T` | Mall + Kategori + Toko | Irisan kategori dan toko di mall terpilih. |
| 13 | `M + L + T` | Mall + Lantai + Toko | Toko di lantai dan mall spesifik. |
| 14 | `K + L + T` | Kategori + Lantai + Toko | Kategori spesifik di toko dan lantai tertentu. |
| 15 | `M + K + L + T` | Seluruh 4 filter aktif | Hasil spesifik dan akurat sesuai keempat parameter. |
| + | `Kombinasi + q` | Semua di atas + input pencarian | Hasil mencocokkan teks nama barang/toko/mall AND filter yang aktif. |

---

## 2. Pengujian Reset Berantai & URL State
- **Ganti Mall:** Memilih Mall baru yang tidak memiliki toko terpilih sebelumnya akan mereset Toko secara otomatis dan memberikan notifikasi ringan kepada pengguna.
- **Chip Filter:** Mengklik tombol '×' pada salah satu chip filter hanya mencopot filter tersebut tanpa merusak filter lainnya.
- **Tombol Reset:** Mengembalikan semua filter ke 'Semua' dan mengosongkan search bar.
- **Sinkronisasi URL:** Query parameters (`?mall=..&kategori=..&lt=..&toko=..&q=..`) terupdate di address bar. Refresh halaman mempertahankan filter yang sama. Tombol Back/Forward browser berfungsi presisi.

---

## 3. Pengujian UI, Tampilan & Kompatibilitas Perangkat
- **Breakpoint Desktop (≥ 1024px):** 3 kolom grid, toolbar horizontal dalam 1 baris, hover halus (naik 6px, border pink, zoom gambar).
- **Breakpoint Tablet (640–1023px):** 2 kolom grid, toolbar rapi.
- **Breakpoint Mobile (< 640px):**
  - Search bar lebar penuh di baris atas.
  - Dropdown disusun dalam grid 2×2.
  - Dropdown membuka **bottom sheet** yang mudah dijangkau satu tangan.
  - Target sentuh minimal 44×44px.
  - Input teks berukuran font minimal 16px (mencegah auto-zoom di iOS Safari).
  - Menggunakan CSS dynamic viewport height (`100dvh` dengan fallback `100vh`).
- **Aksesibilitas (WCAG AA):** Kontras warna teks memenuhi rasio 4.5:1. Navigasi keyboard penuh (`Tab`, panah atas/bawah, `Enter`, `Escape`).

---

## 4. Pengujian Halaman Admin (`/admin/`)
- **Autentikasi:** Form login Supabase Auth (email + password). Sesi disimpan aman di LocalStorage/SessionStorage.
- **Proteksi Akses:** Percobaan membuka data atau melakukan CRUD tanpa token admin ditolak dengan pesan error.
- **Kompresi Gambar di Browser:**
  - Gambar foto kamera/galeri di-resize ke resolusi max 960px dan 480px.
  - Dikonversi ke WebP (atau fallback JPEG jika WebP tidak didukung browser).
  - Ukuran file hasil kompresi terbukti ≤ 120 KB sebelum dikirim ke Supabase Storage.
- **Form Katalog 4 Filter:** Input nama barang, harga estimasi, deskripsi, pilih Mall → Kategori → Lantai → Toko.
- **Master Data:** Tambah Mall baru, Kategori baru, Toko baru langsung dari dashboard admin.
- **Backup Data:** Tombol Export JSON dan Export CSV menghasilkan unduhan file lengkap seluruh data katalog.

---

## 5. Pengujian Keamanan & Ketahanan (Security & Resilience)
- **Row Level Security (RLS):** Kunci `anon` hanya bisa membaca data publik (`is_available = true` & `is_active = true`). Upaya `INSERT/UPDATE/DELETE` menggunakan anon key menghasilkan error 401/403.
- **Pendaftaran Publik:** Pendaftaran akun baru publik ditutup. Hanya user yang `user_id`-nya ada di tabel `admins` yang dapat melakukan operasi admin.
- **Supabase Paused / Network Error:** Menampilkan banner ramah ("Koneksi database sedang tertidur atau gangguan jaringan") disertai tombol "Coba Lagi" tanpa merusak tampilan.
