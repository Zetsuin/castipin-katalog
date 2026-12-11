# CastipIn Katalog — Ringkasan Produk

Dokumen ini menjelaskan **apa itu CastipIn Katalog dan keputusan apa yang ada di dalamnya**.
Untuk cara menjalankan dan menyambungkan ke Supabase, lihat [`../README.md`](../README.md).

---

## 1. Apa ini

**CastipIn Katalog** adalah web katalog untuk layanan **jastip** (jasa titip) barang dari mall.

Pelanggan membuka satu halaman, lalu bisa mencari tahu:

- barang apa saja yang bisa dititipkan,
- dijual di toko mana,
- tokonya ada di mall mana dan lantai berapa.

Pemesanan tetap lewat WhatsApp seperti jastip biasa. Aplikasi ini **tidak** punya keranjang, pembayaran online, atau akun pelanggan. Tugasnya satu: menghapus pertanyaan berulang "ada nggak di mall X?" dan "lantainya berapa?".

Admin (pemilik) mengisi katalog lewat halaman admin sederhana: tambah barang, ubah harga perkiraan, kelola daftar mall, kategori, dan toko.

---

## 2. Siapa yang memakai

| Pengguna | Yang dikerjakan | Yang tidak perlu dilakukan |
|---|---|---|
| Pelanggan | Mencari barang, memfilter per mall/kategori/lantai/toko, membuka detail, menekan tombol WhatsApp | Daftar akun, login, memasang aplikasi |
| Admin | Menambah dan mengubah isi katalog, mengunggah foto, mengekspor data | Menyentuh database secara langsung |

---

## 3. Masalah utama yang diselesaikan

Katalog jastip biasanya disampaikan lewat **satu foto daftar harga yang dikirim berulang kali di WhatsApp**. Cara itu punya tiga kelemahan:

1. Pelanggan tidak bisa mencari, hanya bisa menggulir.
2. Daftar cepat usang dan tidak ada yang tahu versi mana yang terbaru.
3. Admin harus mengirim ulang gambar yang sama setiap kali ada yang bertanya.

Katalog web memindahkan daftar itu ke satu alamat yang selalu terbarui, dan tiap barang terhubung ke tombol pesan WhatsApp yang sudah terisi otomatis (nama barang, toko, mall, lantai). Pelanggan tidak perlu mengetik ulang apa pun.

---

## 4. Keputusan desain produk

Bagian ini yang paling layak dinilai, karena tiap keputusan punya alasan yang bisa diperiksa.

### 4.1 Pencarian harus selesai dalam ≤ 3 interaksi

Pelanggan jastip biasanya sudah tahu mall tujuannya, tapi tidak tahu tokonya di lantai berapa. Karena itu urutan filter dibuat mengikuti cara orang berpikir: **Mall → Kategori → Lantai → Toko**, ditambah satu kolom pencarian teks bebas.

Urutan itu hanya panduan tampilan, bukan syarat. Semua filter **opsional dan independen** — pelanggan boleh memakai satu filter saja, atau mencampur keempatnya dalam urutan apa pun (15 kombinasi kombinasi filter, ditambah kondisi tanpa filter sama sekali).

### 4.2 Dropdown berantai: tidak boleh ada kombinasi yang menghasilkan nol hasil

Ini keputusan teknis yang paling berpengaruh pada pengalaman.

Pada dropdown biasa, pelanggan memilih "Mall A" lalu "Toko yang cuma ada di Mall B" dan mendapat halaman kosong. Mereka menyimpulkan katalognya rusak, lalu pergi.

Karena itu daftar opsi tiap dropdown **dihitung ulang dari filter lain yang sedang aktif**. Kalau pelanggan sudah memilih Mall A, dropdown Toko hanya menampilkan toko yang benar-benar ada di Mall A. Setiap opsi juga membawa jumlah barangnya, jadi pelanggan tahu ada isinya sebelum menekan.

Konsekuensinya di sisi database: perhitungan opsi ini tidak boleh dilakukan di browser (akan butuh mengunduh seluruh katalog). Itu sebabnya ada fungsi SQL `get_filter_options` yang mengembalikan empat daftar opsi berhitung dalam satu permintaan.

### 4.3 Keadaan filter disimpan di URL

Setiap pilihan filter dan kata pencarian ditulis ke query string, contoh:

```
/?mall=3&kategori=5&lt=2&toko=17&q=sepatu
```

Pelanggan bisa membagikan tautan pencarian ke teman, menekan Back, atau memuat ulang halaman tanpa kehilangan posisinya. Tanpa ini, tombol Back akan membuang seluruh pekerjaan memfilter.

### 4.4 Di ponsel, filter muncul dari bawah

Lebar layar ponsel tidak cukup untuk empat dropdown sejajar. Di layar di bawah 640px, toolbar berubah menjadi grid 2×2, dan dropdown terbuka sebagai panel yang naik dari bawah layar (*bottom sheet*) — posisi yang bisa dijangkau jempol tanpa mengubah pegangan.

Semua kontrol interaktif minimal 44×44 px, dan ukuran huruf tidak pernah di bawah 16px agar Safari iOS tidak memperbesar halaman sendiri saat kolom disentuh.

### 4.5 Kartu barang dibuat seragam

Semua kartu memakai rasio gambar 4:3 dan tinggi teks yang dikunci dua baris. Tujuannya agar katalog bisa dipindai dengan mata tanpa tersandung kartu yang tingginya berbeda-beda.

### 4.6 Warna dipakai dengan porsi tetap

Palet krem hangat, biru navy, dan pink aksen disusun dengan aturan 60/30/10: krem dan putih mendominasi, biru untuk tombol dan tautan, pink hanya sebagai aksen kecil.

Aturan kerasnya: seluruh teks harus lolos kontras **WCAG AA (minimal 4.5:1)**. Warna pink aksen sengaja tidak dipakai untuk teks kecil di atas latar putih karena kontrasnya tidak cukup.

---

## 5. Cakupan

**Sudah ada di versi ini**

- Katalog publik: pencarian, empat filter berantai, chip filter aktif, tombol reset, pagination "muat lebih banyak".
- Detail barang dalam modal, termasuk tombol pesan WhatsApp otomatis.
- Halaman admin: login, tambah/ubah/hapus barang, kelola mall/kategori/toko, unggah foto, ekspor JSON dan CSV.
- Keamanan data lewat Row Level Security: publik hanya bisa membaca, hanya akun admin terdaftar yang bisa menulis.
- Pengujian otomatis: uji fungsional dan audit tampilan di 9 ukuran layar (360px sampai 2560px).

**Sengaja tidak dibuat**

- Keranjang belanja, pembayaran online, akun pelanggan, chat internal.
- Beberapa admin dengan peran berbeda.
- Notifikasi otomatis atau integrasi API WhatsApp berbayar.

---

## 6. Arsitektur ringkas

| Lapisan | Pilihan | Alasan |
|---|---|---|
| Frontend | HTML, CSS, dan JavaScript murni tanpa framework | Tidak ada proses build yang berat; hasilnya jalan di semua browser modern dan tetap ringan di ponsel kelas menengah |
| Database | PostgreSQL di Supabase | Filter berantai dan pencarian dijalankan sebagai fungsi SQL, bukan disaring di browser |
| Login admin | Supabase Auth | Tidak perlu menulis sistem login sendiri |
| Penyimpanan foto | Supabase Storage | Foto tidak membebani database |
| Keamanan | Row Level Security | Aturan akses ditegakkan di database, bukan di kode frontend |
| Pesan | Tautan `wa.me` dengan teks terisi otomatis | Tidak butuh API berbayar |

Satu catatan penting soal keamanan: kunci Supabase yang dipakai frontend adalah **kunci publik (`anon`)**, dan memang akan terlihat siapa pun yang membuka kode halaman. Itu normal. Yang melindungi data bukan kerahasiaan kunci itu, melainkan aturan RLS di `supabase/policies.sql`. Kunci `service_role` tidak pernah boleh diletakkan di frontend.

### Model data

```
malls       (id, name, slug, is_active)
categories  (id, name, slug, sort_order)
stores      (id, mall_id, floor_label, floor_sort, name, slug, is_active)
items       (id, name, image_path, category_id, store_id,
             description, price_estimate, is_available, created_at, updated_at)
admins      (user_id)          -- akun yang boleh menulis
```

---

## 7. Status

Proyek ini **masih dalam pengembangan**. Belum ada versi yang dipasang di internet untuk publik, dan belum ada pengguna.

Seluruh katalog yang tampil saat ini adalah **data contoh** untuk demonstrasi: nama barang, toko, mall, dan harga diisi sebagai bahan uji, bukan penawaran yang berlaku.

---

## 8. Dokumen lain

- [`../README.md`](../README.md) — cara menjalankan, menyambungkan Supabase, dan struktur folder.
- [`../tests/test-plan.md`](../tests/test-plan.md) — rencana pengujian fungsional, visual, dan keamanan.
- [`../supabase/`](../supabase/) — skema tabel, fungsi RPC, kebijakan RLS, dan data contoh.

Dokumen perencanaan dan catatan internal tidak dipublikasikan.
