# HelmCam: Moto Dodge

> **Cara Menjalankan:** Aplikasi dijalankan secara lokal melalui server HTTP statis (`localhost`), tanpa perlu proses build atau instalasi dependensi npm/Python.  
> Lihat bagian [Cara Instal & Menjalankan Lokal](#cara-instal--menjalankan-lokal) di bawah.

**HelmCam: Moto Dodge** adalah aplikasi filter interaktif berbasis browser. Kamu mengendarai
motor di jalan 2D dari tampilan atas: **miringkan kepala untuk membelok**, **bunyikan suara
(semakin keras semakin kencang)** untuk gas, dan hindari rintangan. Wajah pemain tampil di
pojok layar sebagai "helmet cam" dengan helm AR yang ikut miring mengikuti kepala.

_(sisipkan GIF demo di sini)_

---

## Identitas

| Nama | NIM | ID GitHub | Pembagian Tugas |
|---|---|---|---|
| Bima Aryaseta | 123140177 | `Bimaaryseta-123140177` | Semua modul (individu) |

---

## Cara Pakai (untuk pengguna)

1. Jalankan server lokal lalu buka `http://localhost:8000` di browser desktop (Chrome/Edge disarankan).
2. Klik **Aktifkan Kamera & Mic**, lalu izinkan akses **kamera** dan **mikrofon**.
3. Posisikan wajah menghadap kamera (klik **Kalibrasi** jika perlu menormalkan posisi kepala & kebisingan ruangan).
4. Klik **Mulai Game** (atau tekan `SPASI`).
5. **Miringkan kepala** kiri/kanan untuk membelok, dan **bunyikan suara** ("vroom", teriak, dll.) — semakin keras, motor semakin kencang.
6. Hindari rintangan selama 30 detik (1 nyawa: tabrak = Game Over).
7. Klik **Rekam Video** sebelum/saat bermain untuk merekam video + suara secara sinkron, lalu klik **Stop Rekam** untuk memutar preview dan mengunduhnya.

## Cara Instal & Menjalankan Lokal

Karena akses kamera & mikrofon (`getUserMedia`) hanya diizinkan browser pada `localhost` atau HTTPS (bukan `file://`), jalankan aplikasi menggunakan server statis lokal:

### Prasyarat
- Browser modern (Google Chrome / Microsoft Edge disarankan).
- Webcam dan mikrofon aktif.
- **Python 3** (atau **Node.js**) untuk menjalankan server HTTP lokal, serta koneksi internet (untuk memuat library MediaPipe Tasks Vision dari CDN).

### Langkah Instalasi & Menjalankan

1. **Clone repositori** (atau unduh & ekstrak folder proyek):
   ```bash
   git clone https://github.com/Bimaaryseta-123140177/helmcam-moto-dodge.git
   cd helmcam-moto-dodge
   ```

2. **Jalankan server HTTP lokal** (pilih salah satu):
   - **Menggunakan Python:**
     ```bash
     python -m http.server 8000
     ```
   - **Atau menggunakan Node.js (`npx`):**
     ```bash
     npx serve -l 8000
     ```

3. **Buka aplikasi di browser:**
   Akses `http://localhost:8000` melalui Chrome atau Edge.

> Tidak ada dependensi build (`npm install` / `pip install`). Library MediaPipe Tasks Vision dimuat langsung dari CDN saat tombol **Aktifkan Kamera & Mic** ditekan.

---

## Tabel Efek & Pemicu

| No | Efek | Jenis | Pemicu | Teknologi |
|---|---|---|---|---|
| 1 | Motor membelok kiri/kanan | Visual (landmark) | Head roll (kepala miring) |  |
| 2 | Helm AR menempel & ikut miring | Visual (landmark) | Posisi + roll kepala |  |
| 3 | Kecepatan motor bertambah | Visual bereaksi ke audio | Volume suara (semakin keras semakin kencang) | ) |
| 4 | Rintangan & tabrakan (game) | Interaksi | Belok (kepala) untuk menghindar | Canvas 2D |

Keterangan syarat TOR:
- >= 1 efek visual berbasis landmark: efek 1 & 2 (head pose).
- >= 1 efek berbasis audio: efek 3 (visual bereaksi ke volume).
- >= 2 efek dipicu gestur/suara (bukan tombol): efek 1 (gestur), 3 (suara), 4 (gestur).
- Input live: webcam (head pose) + mikrofon (volume) keduanya dipakai.

---

## Rancangan Pipeline



---

## Evaluasi Performa

_(isi setelah diukur)_

| Perangkat | FPS rata-rata | Latensi (gerak -> efek) |
|---|---|---|
| _(isi)_ | _(isi)_ | _(isi)_ |

---

## Keterbatasan



## Bagian yang Dibantu AI



## Sumber Aset



## Logbook

Lihat [`docs/logbook.md`](docs/logbook.md).
