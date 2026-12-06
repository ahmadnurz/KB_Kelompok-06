# SUHUIN Agent

**Sistem Pemantauan Suhu Laptop dan Klasifikasi Risiko Overheating Berbasis Jaringan Saraf Tiruan (JST)**

## 1. Nama dan Deskripsi Proyek

SUHUIN Agent adalah aplikasi desktop Windows untuk memantau kondisi perangkat keras laptop secara lokal dan mengklasifikasikan risiko overheating menggunakan Jaringan Saraf Tiruan (JST) Multilayer Perceptron (MLP). Aplikasi membaca telemetri sensor, menjalankan model secara offline, menampilkan status risiko, menyimpan riwayat ke SQLite, dan menyediakan sinkronisasi Firebase opsional.

Repository ini disusun ulang mengikuti struktur pengumpulan UAS Kecerdasan Buatan: `knowledge/`, `data/`, `src/`, `app/`, dan `docs/`.

## 2. Latar Belakang

Laptop yang bekerja pada beban tinggi dapat mengalami kenaikan suhu CPU dan GPU. Pemantauan manual terhadap angka suhu saja belum tentu memberi gambaran risiko yang mudah dipahami. SUHUIN Agent menggabungkan pembacaan sensor perangkat keras dengan model JST untuk menghasilkan klasifikasi risiko `NORMAL`, `WASPADA`, atau `OVERHEATING`, beserta tingkat keyakinan dan rekomendasi tindakan.

Model tidak menggantikan pengukuran sensor. Jika sensor suhu tidak tersedia, aplikasi tidak mengarang nilai dan akan menampilkan status `TIDAK TERSEDIA`.

## 3. Tujuan Sistem

1. Memantau suhu CPU/GPU serta penggunaan CPU, GPU, dan RAM secara berkala.
2. Menjalankan inferensi JST MLP secara lokal tanpa ketergantungan internet.
3. Mengklasifikasikan risiko overheating ke dalam tiga kelas.
4. Memberikan rekomendasi operasional berdasarkan hasil klasifikasi.
5. Menyimpan telemetri dan riwayat ke SQLite lokal.
6. Menyediakan sinkronisasi cloud Firebase sebagai fitur opsional.

## 4. Fitur Utama

- Dashboard pemantauan suhu dan penggunaan perangkat keras.
- Prediksi status overheating beserta probabilitas tiap kelas dan tingkat keyakinan.
- Estimasi waktu throttling berdasarkan ambang suhu.
- Riwayat telemetri dan grafik tren.
- Penyimpanan lokal SQLite yang bekerja offline.
- Pengaturan perangkat lokal dan ambang suhu aman.
- Sinkronisasi Firebase opsional.
- Ekspor data untuk kebutuhan dashboard XAMPP/PHP legacy.
- Worker sensor Python yang berkomunikasi dengan Electron melalui JSON-lines.

## 5. Teknologi yang Digunakan

| Bagian | Teknologi |
|---|---|
| Antarmuka desktop | Electron, React, TypeScript, Vite, Tailwind CSS, Lucide React, Chart.js |
| Penyimpanan lokal | better-sqlite3 (SQLite) |
| Sinkronisasi opsional | Firebase |
| Sensor perangkat keras | Python, psutil, LibreHardwareMonitor (REST/WMI), NVML, WMI, pywin32, ACPI thermal fallback |
| JST / machine learning | scikit-learn (`MLPClassifier`), NumPy, joblib |
| Packaging worker | PyInstaller |
| Backend web legacy | PHP + MySQL (XAMPP), tersedia di `app/xampp/` |

Versi dependensi utama tercatat pada `requirements.txt` (Python) dan `app/package.json` (Node.js).

## 6. Penjelasan Implementasi JST

Implementasi JST yang digunakan aplikasi berada di `src/`:

- `src/train_model.py` — melatih model JST dan menyimpan model serta scaler.
- `src/prediction.py` — memuat model dan menjalankan inferensi melalui class `JSTPredictor`.
- `knowledge/model/mlp_model.joblib` — bobot model terlatih.
- `knowledge/model/scaler.joblib` — `StandardScaler` untuk normalisasi fitur.
- `knowledge/config.py` — parameter runtime dan resolusi lokasi model.
- `app/python/desktop_worker.py` — menjalankan sensor dan memanggil `JSTPredictor`.
- `app/electron/services/pythonAgentManager.ts` — menjalankan serta mengelola worker dari Electron.

Detail model:

- Lima fitur input: `cpu_temp`, `gpu_temp`, `cpu_usage`, `gpu_usage`, `ram_usage`.
- Tiga kelas: `NORMAL` (0), `WASPADA` (1), `OVERHEATING` (2).
- Arsitektur: MLP dengan hidden layer `(16, 8)`, aktivasi `relu`, optimizer `adam`, `max_iter=2500`, `random_state=42`.
- Praproses: `StandardScaler`.
- Pembagian data: 75% training dan 25% testing, dengan stratifikasi kelas.
- Lapisan keselamatan operasional: suhu ≥ 90 °C dipaksa `OVERHEATING`; suhu ≥ ambang aman (default 75 °C) dengan prediksi `NORMAL` dinaikkan menjadi `WASPADA`.
- Jika suhu GPU tidak tersedia, suhu CPU dipakai sebagai imputasi dan respons menandai `gpu_temperature_imputed=true`.

Catatan: file `app/src/jst/mlp.ts` hanya berisi tipe/interface TypeScript untuk telemetri dan hasil prediksi. Inferensi JST yang sebenarnya dijalankan oleh kode Python di `src/prediction.py`.

### Dataset

- File utama: `data/training_data.csv`.
- Jumlah data: 10.000 baris.
- Kolom: `cpu_temp`, `gpu_temp`, `cpu_usage`, `gpu_usage`, `ram_usage`, `temp_delta`, `label`.
- Distribusi label: 3.333 `NORMAL`, 3.333 `WASPADA`, 3.334 `OVERHEATING`.
- Kolom `temp_delta` tersedia di dataset, tetapi tidak dipakai oleh model saat ini.
- Pembagian data training/testing dilakukan di `src/train_model.py` dengan `test_size=0.25`, `random_state=42`, dan `stratify=y`; tidak ada file dataset testing terpisah.
- Sebagian nilai dataset memiliki `cpu_usage` atau `gpu_usage` di atas 100%. Nilai tersebut tidak diubah pada dataset asli; pembersihan data perlu dilakukan dan didokumentasikan secara terpisah bila akan dipakai untuk evaluasi resmi.

## 7. Struktur Repository

```text
KB_Kelompok-06/
├── README.md
├── requirements.txt
├── knowledge/
│   ├── config.py
│   └── model/
│       ├── mlp_model.joblib
│       └── scaler.joblib
├── data/
│   └── training_data.csv
├── src/
│   ├── train_model.py
│   └── prediction.py
├── app/
│   ├── electron/
│   ├── src/                  (antarmuka React)
│   ├── python/               (worker sensor dan monitoring)
│   ├── public/               (aset aplikasi)
│   ├── build/                (ikon aplikasi)
│   ├── database/             (skema SQL)
│   ├── xampp/                (backend web legacy)
│   ├── tests/
│   ├── package.json
│   └── README.md
└── docs/
    ├── laporan/
    ├── manual-book/
    ├── presentasi/
    ├── pengujian/
    └── README.md
```

## 8. Persyaratan Instalasi

- Windows 10/11.
- Node.js **≥ 24.12.0** dan npm.
- Visual Studio C++ Build Tools untuk modul native `better-sqlite3`.
- Python 3.11 atau lebih baru, dengan interpreter yang kompatibel dengan `scikit-learn==1.8.0` (divalidasi pada Python 3.12).
- LibreHardwareMonitor untuk laptop yang tidak menyediakan sensor suhu melalui WMI.
- Koneksi internet hanya diperlukan saat instalasi dependensi atau bila fitur Firebase digunakan.

## 9. Cara Instalasi

Jalankan dari root repository:

```bat
py -3 -m pip install -r requirements.txt
cd app
npm.cmd install
```

Jika `py -3` tidak tersedia, sesuaikan perintah dengan interpreter Python yang terpasang dan atur variabel `SUHUIN_PYTHON_PATH` saat menjalankan aplikasi. Skrip build worker memakai `py -3` dan juga dapat dioverride melalui `SUHUIN_PYTHON_PATH`.

Konfigurasi opsional disediakan sebagai contoh di `app/`:

- `app/.env.example`
- `app/.env.firebase.example`
- `app/.env.production.example`

Jangan menyimpan API key, password, atau service-account key di dalam repository.

## 10. Cara Menjalankan Aplikasi

Mode pengembangan:

```bat
cd app
npm.cmd run electron:dev
```

Aplikasi akan memakai worker EXE di `app/python/dist/suhuin-sensor-worker.exe` bila tersedia. Jika tidak, aplikasi mencoba menjalankan `app/python/desktop_worker.py` dengan Python 3 yang terpasang.

Membangun ulang worker sensor:

```bat
app\python\build_desktop_worker.bat
```

Membuat installer Windows:

```bat
cd app
npm.cmd run dist:win
```

Installer dihasilkan di `app/release/`.

Untuk pembacaan suhu yang tidak tersedia lewat WMI, jalankan LibreHardwareMonitor, aktifkan Remote Web Server pada port `8085`, lalu pastikan `http://localhost:8085/data.json` dapat dibuka.

## 11. Cara Menjalankan Training Model

Jalankan dari root repository:

```bat
py -3 src/train_model.py
```

Skrip membaca `data/training_data.csv`, membagi data menjadi training dan testing, melatih MLP, mencetak akurasi serta classification report, lalu menyimpan hasil ke:

- `knowledge/model/mlp_model.joblib`
- `knowledge/model/scaler.joblib`

Perintah ini menimpa model yang sudah ada. Cadangkan model lama terlebih dahulu bila diperlukan.

## 12. Cara Menjalankan Pengujian

```bat
:: Pemeriksaan TypeScript frontend dan Electron
cd app
npm.cmd run lint

:: Uji koneksi SQLite di runtime Electron
npx electron tests/test-sqlite.cjs

:: Uji satu sampel worker sensor
cd ..
py -3 app/python/desktop_worker.py --once
```

Panduan pengujian lengkap dan keterbatasan test tersedia di `docs/pengujian/README.md`.

Catatan: `app/src/jst/mlp.test.ts.bak` tidak dapat dijalankan apa adanya karena masih berekstensi `.bak` dan mengimpor fungsi yang tidak tersedia pada `mlp.ts` saat ini. Hasil evaluasi pada salinan sementara dan pemeriksaan restrukturisasi dicatat di `docs/pengujian/HASIL_VALIDASI_RESTRUKTURISASI.md`.

## 13. Dokumentasi

- Laporan UAS: `docs/laporan/LAPORAN KCB KELOMPOK 6.pdf`
- Manual book: `docs/manual-book/Manual_Book_SUHUIN_Agent.pdf`
- Presentasi: `docs/presentasi/PPT_KELOMPOK_6.pptx`
- Panduan pengujian: `docs/pengujian/README.md`
- Hasil validasi restrukturisasi: `docs/pengujian/HASIL_VALIDASI_RESTRUKTURISASI.md`
- Indeks dokumentasi: `docs/README.md`
