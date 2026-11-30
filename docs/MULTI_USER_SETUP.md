# OverheatGuard – paket pengembangan multi-pengguna

Paket ini menambahkan **fondasi backend akun pengguna** ke proyek OverheatGuard yang sudah ada. Ini belum berarti website sudah dipublikasikan ke internet: VPS, domain, HTTPS, konfigurasi produksi, integrasi form login React, dan penyesuaian Monitoring Agent agar memakai sesi akun masih harus diselesaikan dan diuji.

## Perubahan dalam paket
- Migrasi database non-destruktif untuk tabel `users`, `auth_sessions`, dan kepemilikan perangkat.
- API `register.php`, `login.php`, `me.php`, `logout.php`.
- `register_device.php` kini mendaftarkan perangkat ke akun yang sedang login.
- `get_devices.php` hanya mengembalikan perangkat milik akun yang login.
- Password disimpan menggunakan `password_hash`; token sesi disimpan sebagai hash.

## Cara menerapkan pada database XAMPP yang sudah ada
1. Cadangkan database `overheatguard` terlebih dahulu melalui phpMyAdmin > Export.
2. Buka phpMyAdmin, pilih database `overheatguard`.
3. Pilih tab Import dan impor `database/migrations/001_multi_user_auth.sql`.
4. Jangan impor ulang `database/overheatguard.sql` jika database sudah berisi data, karena file skema awal proyek mengandung perintah DROP TABLE.
5. Pastikan `xampp/config/secrets.php` sudah tersedia dan kredensialnya benar.
6. Tes API melalui URL:
   - `http://localhost/overheatguard/xampp/api/health.php`
   - Pendaftaran: POST JSON ke `.../api/register.php`
   - Login: POST JSON ke `.../api/login.php`
   - Profil: GET `.../api/me.php` dengan header `Authorization: Bearer TOKEN`
   - Logout: POST `.../api/logout.php` dengan header yang sama.

## Contoh payload pendaftaran akun
```json
{"full_name":"Nama Pengguna","email":"user@example.com","password":"password-minimal-10-karakter"}
```

## Contoh payload login
```json
{"email":"user@example.com","password":"password-minimal-10-karakter"}
```
Login mengembalikan `token`. Simpan token secara aman di frontend; jangan menaruh token di URL atau mencetaknya ke log.

## Pendaftaran Monitoring Agent (perangkat milik akun)
Kirim POST JSON ke `register_device.php` dengan header `Authorization: Bearer TOKEN`:
```json
{"device_name":"Laptop Pribadi","hostname":"LAPTOP-ABC","os":"Windows 11","cpu":"Nama CPU","gpu":"Nama GPU"}
```
Respons memberikan `device_key` yang harus disimpan aman oleh Agent. Telemetri berikutnya memakai header `X-Device-Key`.

## Penting sebelum dipublikasikan
- API login dan registrasi ini merupakan fondasi backend; antarmuka React belum otomatis memiliki form registrasi/login.
- Agent Python pada paket dasar masih menggunakan mekanisme konfigurasi pendaftaran lama. Agent perlu diperbarui agar login akun dan pendaftaran perangkat dilakukan dengan alur di atas sebelum dipakai pengguna umum.
- Endpoint riwayat, prediksi, dan daftar perangkat lain harus ditinjau dan diberi pembatasan berdasarkan `owner_user_id`. Jangan publikasikan sebelum seluruh endpoint dibatasi kepemilikan.
- Untuk VPS: gunakan HTTPS, password database kuat, `secrets.php` di luar repositori atau dibatasi aksesnya, backup database, rate limiting, dan jangan gunakan akun MySQL `root`.
- Jangan menaruh enrollment token atau device key bersama source code publik.
- Model JST harus dievaluasi dengan dataset berlabel representatif. Jangan mengklaim akurasi tinggi dari dataset contoh.
- Agent hanya mengirim data sensor yang tersedia; bila suhu/GPU tidak terbaca, tampilkan N/A, jangan membuat angka simulasi.

## Alur produk yang dituju
Pengguna membuka website publik > membuat akun/login > mengunduh Agent satu kali > mendaftarkan laptop ke akunnya > Agent berjalan di latar belakang > telemetri dikirim ke VPS > JST menganalisis > dashboard akun menampilkan data milik pengguna.
