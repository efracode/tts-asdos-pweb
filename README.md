# Kasir Restoran (Point of Sale & Backoffice)

Aplikasi web kasir restoran (POS) berbasis **PHP Native (MVC)**, **PDO MySQL**, **PHP Session**, **Tailwind CSS**, dan **Vanilla JavaScript**. Dikembangkan untuk Tugas Rancang (TR) Praktikum Pemrograman Web Kelas E.

## Anggota Kelompok

> Lengkapi dengan data anggota kelompok sebelum pengumpulan:
- `[Nama Anggota 1]` (`[NIM 1]`)
- `[Nama Anggota 2]` (`[NIM 2]`)

## Fitur Utama

- **Autentikasi & Multi-Role Session**: Login, Register akun kasir baru (`password_hash`), Logout, serta proteksi URL dan API berdasarkan peran (`admin` dan `kasir`).
- **Halaman Kasir POS (`kasir.php`)**:
  - Layout split-screen responsif (desktop & mobile drawer) dengan katalog menu bergambar, pencarian cepat (shortcut `/`), dan filter kategori.
  - Keranjang pesanan, hitung kembalian otomatis dengan tombol nominal cepat, checkout transaksi atomik (`beginTransaction`, `FOR UPDATE`, `GET_LOCK`), dan potong stok otomatis.
  - Cetak struk thermal 80mm serta modal riwayat transaksi terbaru untuk cetak ulang struk.
- **Halaman Admin Backoffice (`admin.php`)**:
  - Ringkasan KPI nyata dari database (Omset Penjualan, Total Menu & peringatan stok menipis/habis, Kategori Aktif, Transaksi Selesai).
  - CRUD Menu lengkap dengan upload, pratinjau, ganti, dan hapus foto produk (validasi MIME `finfo`, `getimagesize`, batas 2 MB, proteksi `uploads/.htaccess`).
  - CRUD Kategori dengan proteksi relasi menu.
  - Riwayat Penjualan beserta cetak ulang struk.
  - Kelola Akun Kasir (tambah, edit, aktifkan/nonaktifkan akun, reset password, dan statistik transaksi per kasir).

## Struktur Proyek (MVC)

```text
TTS_Asdos/
|-- index.php                     # Router tunggal API (?route=...&action=...)
|-- login.php                     # Guard sesi halaman login & register
|-- kasir.php                     # Guard sesi & role kasir
|-- admin.php                     # Guard sesi & role admin
|-- config/
|   `-- database.php              # Koneksi PDO MySQL
|-- models/
|   |-- kategori.php
|   |-- menu.php
|   |-- transaksi.php
|   `-- user.php
|-- controllers/
|   |-- authController.php
|   |-- kategoriController.php
|   |-- menuController.php
|   |-- transaksiController.php
|   `-- userController.php
|-- views/
|   |-- login.view.php
|   |-- kasir.view.php
|   `-- admin.view.php
|-- assets/
|   |-- css/
|   |   |-- app.css
|   |   `-- icons.css
|   |-- images/
|   `-- js/
|       |-- ui.js
|       |-- login.js
|       |-- kasir.js
|       `-- admin.js
|-- sql/
|   |-- kasirrestoran.sql         # Skema tabel + data dummy + 8 foto menu
|   `-- migration_gambar_menu.sql # Migrasi aman kolom gambar (MySQL 8)
`-- uploads/
    |-- .htaccess
    `-- menu/
        `-- menu_01.jpg .. menu_08.jpg
```

## Cara Install & Menjalankan Lokal

1. Pastikan **Laragon** atau **XAMPP** (Apache + PHP 8.1+ + MySQL 8) sudah berjalan.
2. Clone repository ini ke folder web root (`www` di Laragon atau `htdocs` di XAMPP):
   ```bash
   git clone https://github.com/AyakaID/tts-asdos-pweb.git
   ```
3. Impor database `sql/kasirrestoran.sql` ke MySQL (via phpMyAdmin, HeidiSQL, atau CLI).
   - Jika database `kasirrestoran` sudah ada sebelumnya tanpa kolom `gambar`, jalankan `sql/migration_gambar_menu.sql`.
4. Cek konfigurasi koneksi database di `config/database.php` (default: host `localhost`, dbname `kasirrestoran`, user `root`, password kosong).
5. Buka di browser:
   - Via Apache/Laragon: `http://localhost/tts-asdos-pweb/login.php` (sesuaikan nama folder).
   - Atau via PHP built-in server:
     ```bash
     php -S localhost:8000
     ```
     Lalu buka `http://localhost:8000/login.php`.

## Akun Demo Bawaan

| Role | Username | Password |
| :--- | :--- | :--- |
| **Admin** | `admin` | `admin123` |
| **Kasir** | `kasir1` | `kasir123` |

Akun kasir baru juga dapat dibuat langsung melalui tab **Daftar Kasir** pada halaman login.
