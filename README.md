# HelmCam: Moto Dodge

> **Cara Menjalankan:** Aplikasi dijalankan secara lokal melalui server HTTP statis (`localhost`), tanpa perlu proses build atau instalasi dependensi npm/Python.  
> Lihat bagian [Cara Instal & Menjalankan Lokal](#cara-instal--menjalankan-lokal) di bawah.

**HelmCam: Moto Dodge** adalah aplikasi filter interaktif berbasis browser. Kamu mengendarai
motor di jalan 2D dari tampilan atas: **miringkan kepala untuk membelok**, **bunyikan suara
(semakin keras semakin kencang)** untuk gas, dan hindari rintangan. Wajah pemain tampil di
pojok layar sebagai "helmet cam" dengan helm AR yang ikut miring mengikuti kepala.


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
| 1 | Motor membelok kiri/kanan | Visual (landmark) | Head roll (kepala miring) | MediaPipe Face Landmarker |
| 2 | Helm AR menempel & ikut miring | Visual (landmark) | Posisi + roll kepala | MediaPipe + Canvas 2D (`assets/helmet.png`) |
| 3 | Kecepatan motor bertambah + suara mesin | Audio & visual | Volume suara (semakin keras semakin kencang) | Web Audio API (`AnalyserNode` + `OscillatorNode`) |
| 4 | Rintangan & tabrakan (game) | Interaksi | Belok (kepala) untuk menghindar | Canvas 2D |

Keterangan syarat TOR:
- >= 1 efek visual berbasis landmark: efek 1 & 2 (head pose).
- >= 1 efek berbasis audio: efek 3 (visual bereaksi ke volume).
- >= 2 efek dipicu gestur/suara (bukan tombol): efek 1 (gestur), 3 (suara), 4 (gestur).
- Input live: webcam (head pose) + mikrofon (volume) keduanya dipakai.

---

## Rancangan Pipeline

```
                    +-------------------+
                    |  getUserMedia     |
                    |  (webcam + mic)   |
                    +---------+---------+
                              |
              +---------------+----------------+
              |                                |
    +---------v---------+             +--------v----------+
    |  MediaPipe Face   |             |  Web Audio API    |
    |  Landmarker (CPU) |             |  AnalyserNode     |
    +---------+---------+             +--------+----------+
              |                                |
      roll (sudut kepala)             RMS volume (0..1)
              |                                |
              v                                v
    +---------+---------+             +--------+----------+
    |  steering (-1..1) |             |  throttle (0..1)  |
    |  + helm AR (PiP)  |             |  + synth mesin    |
    +---------+---------+             +--------+----------+
              |                                |
              +---------------+----------------+
                              |
                              v
              +------------------------------+
              |  Game Loop (track.js)        |
              |  - gerak motor (x)           |
              |  - scroll jalan & rintangan  |
              |  - collision & skor          |
              +--------------+---------------+
                             |
                             v
              +------------------------------+
              |  Render (canvas utama + PiP) |
              |  + HUD (waktu, skor, FPS)    |
              +--------------+---------------+
                             |
                             v
              +------------------------------+
              |  MediaRecorder (recorder.js) |
              |  canvas komposit + audio     |
              +------------------------------+
```

**Alasan rancangan:**
1. **Head roll sebagai pengendali belok:** MediaPipe Face Landmarker memberikan matriks transformasi wajah (`facialTransformationMatrixes`) dan titik landmark mata (`33` & `263`), sehingga sudut kemiringan kepala dapat dibaca stabil dengan *deadzone* (4°) untuk meredam getaran kecil.
2. **Volume RMS sebagai gas:** `AnalyserNode` menghitung RMS sinyal mikrofon tiap frame secara ringan di CPU, sehingga interaksi "semakin keras suara semakin kencang motor" terasa natural.
3. **Pemisahan modul & dua canvas:** Logika game (`src/track.js`) dibuat terpisah dari sensor (`capture.js`, `landmark.js`, `audio.js`), dan canvas utama dipisah dari canvas PiP wajah (`#camOverlay`), lalu digabung saat direkam di `src/recorder.js`.
4. **Pemrosesan sisi klien:** Seluruh pemrosesan video/audio berjalan langsung di browser pengguna tanpa mengirim data ke server, menjaga privasi sekaligus mempertahankan FPS tinggi.



---

## Evaluasi Performa

| Perangkat | FPS rata-rata | Latensi (deteksi AR) |
|---|---|---|
| Laptop Windows - R5 5600H VEGA 7 (Browser Version 159.0.8154.58 (Official Build) (64-bit)) | 56 FPS | 17,5 ms |

---

## Keterbatasan

- Wajah harus menghadap kamera; menoleh terlalu jauh dapat membuat deteksi *head roll* kurang stabil.
- Pencahayaan ruangan yang redup menurunkan akurasi deteksi landmark wajah.
- Suara latar yang bising dapat memengaruhi nilai gas (*throttle*), sehingga perlu tombol **Kalibrasi** dan slider sensitivitas mic.

## Bagian yang Dibantu AI

- Implementasi modul akuisisi (`src/capture.js`), integrasi MediaPipe & helm AR (`src/landmark.js`), analisis audio & synth mesin (`src/audio.js`), perekam video sinkron (`src/recorder.js`), serta penyempurnaan UI/dokumentasi dibantu oleh AI dan ditinjau ulang oleh penulis.
- Ide interaksi, pemetaan pemicu efek, dan rancangan pipeline disusun oleh penulis.



## Sumber Aset

- **MediaPipe Tasks Vision** (`@mediapipe/tasks-vision`, via CDN jsDelivr) — lisensi Apache 2.0.
- **Gambar Helm AR (`https://pin.it/OrzpQiA81`)** — aset gambar helm balap untuk overlay pada PiP kamera.
- **Suara Mesin & SFX** — disintesis secara real-time menggunakan Web Audio API (`OscillatorNode` + `BiquadFilterNode`).



## Logbook

Lihat [`docs/logbook.md`](docs/logbook.md).
