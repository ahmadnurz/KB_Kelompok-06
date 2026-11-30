# Catatan Implementasi dan Batasan

- Dashboard React sekarang mengambil daftar perangkat, telemetri terbaru, riwayat, dan event melalui PHP API. Simulasi `Math.random()` pada alur utama telah dihapus.
- Agent membuat registrasi satu kali. Server menyimpan SHA-256 hash dari device key; key asli hanya disimpan di file konfigurasi lokal Agent.
- Agent mengirim telemetri tiap 2 detik. Status online ditentukan dari `last_seen` dalam 15 detik terakhir.
- Suhu GPU dan penggunaan GPU bersifat opsional. Tidak tersedia disimpan sebagai SQL NULL dan ditampilkan sebagai N/A.
- Ketika sensor GPU tidak tersedia, JST mengimputasi suhu GPU dengan suhu CPU untuk inferensi dan menyertakan `gpu_temperature_imputed=true`. Data sensor mentah tetap NULL.
- Model MLP menggunakan lima fitur dan tiga kelas. Dataset bawaan hanya 40 baris contoh; hasil evaluasi 100% pada 10 baris holdout tidak boleh diklaim sebagai akurasi umum atau validasi dunia nyata.
- Kontrol kipas otomatis tidak dilakukan. Dashboard hanya menyampaikan rekomendasi aman karena kontrol kipas berbeda-beda menurut vendor, BIOS, dan perangkat.
- Endpoint baca dashboard belum memakai autentikasi akun. Gunakan hanya di jaringan pengujian tepercaya sampai login, otorisasi, rate limit, dan hardening deployment ditambahkan.
