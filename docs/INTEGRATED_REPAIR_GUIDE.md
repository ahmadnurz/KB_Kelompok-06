# OverheatGuard — Panduan Paket Integrasi

## Apa yang diperbaiki
- Frontend React memiliki halaman masuk/daftar dan menyimpan token sesi di localStorage.
- Dashboard mengirim header `Authorization: Bearer ...` pada permintaan data.
- `get_devices.php` mengembalikan `devices` dan hanya menampilkan perangkat milik akun aktif.
- Endpoint baca perangkat (`get_device`, `get_latest`, `get_history`, `get_events`, `get_prediction`) mewajibkan login dan memeriksa `owner_user_id`.
- `auth.php` membaca header Authorization dari beberapa jalur Apache/PHP.
- Dashboard dapat membuat pendaftaran perangkat dan menampilkan device key satu kali.
- Monitoring Agent menggunakan device key hasil pendaftaran dashboard, bukan enrollment token lama.
- `receive_data.php` tetap menerima telemetri dengan `X-Device-Key` dan menyimpan data perangkat.

## Penting sebelum mengganti folder XAMPP
1. Hentikan Apache dan MySQL tidak diperlukan; cukup tutup tab aplikasi.
2. Backup folder `C:\xampp\htdocs\overheatguard` dengan mengganti nama menjadi `overheatguard_backup`.
3. Ekstrak folder `overheatguard` dari ZIP ini ke `C:\xampp\htdocs\overheatguard`.
4. Salin `xampp/config/secrets.example.php` menjadi `xampp/config/secrets.php` jika belum ada. Isi DB_HOST, DB_USER, DB_PASS, DB_NAME sesuai XAMPP.
5. **Jangan jalankan ulang** `001_multi_user_auth.sql` jika tabel `users`, `auth_sessions`, dan kolom `owner_user_id` sudah ada. Paket ini tidak memerlukan migrasi ulang untuk struktur tersebut.
6. Pastikan database `overheatguard` tetap menggunakan database lama sehingga data monitoring tidak hilang.

## Build frontend
Di folder proyek, jalankan melalui CMD:

```bat
npm.cmd install
npm.cmd run build
```

Untuk XAMPP, jalankan `deploy_xampp.bat` bila sebelumnya memang digunakan pada alur proyek ini. Buka `http://localhost/overheatguard/`.

## Alur pengguna
1. Pengguna membuat akun melalui halaman Daftar.
2. Pengguna masuk melalui halaman Masuk.
3. Klik `+ Daftarkan Laptop`, beri nama laptop. Simpan ID perangkat dan DEVICE KEY yang ditampilkan; key hanya ditampilkan satu kali.
4. Jalankan Monitoring Agent pada laptop tersebut. Saat diminta, masukkan URL API, DEVICE KEY, ID perangkat, dan nama perangkat.
5. Agent menyimpan konfigurasi lokal sekali dan selanjutnya mengirim data menggunakan header `X-Device-Key`.

## Batasan yang belum boleh dianggap selesai
- Paket ini adalah versi pengembangan lokal untuk XAMPP, bukan deployment publik siap produksi.
- Suhu CPU/GPU tergantung sensor laptop dan LibreHardwareMonitor/NVML. Bila sensor tidak tersedia, Agent tidak boleh mengarang nilai; pembacaan CPU temperature yang tidak tersedia akan menampilkan peringatan dan tidak mengirim sampel lengkap.
- Model JST dan dataset bawaan belum membuktikan akurasi pada semua jenis laptop. Validasi dengan dataset sensor nyata masih diperlukan.
- Sebelum internet publik, wajib gunakan HTTPS, password database non-root, backup, pembatasan CORS, rate limiting, kebijakan privasi, dan audit keamanan.
- Penghapusan akun tidak boleh dilakukan sembarangan karena relasi perangkat menggunakan foreign key. Pertimbangkan kebijakan retensi data sebelum produksi.

## Catatan kompatibilitas
API daftar perangkat menggunakan properti JSON `devices`; dashboard pada paket ini sudah membaca properti tersebut. Jangan mencampur file frontend lama dengan API baru.
