# HelmCam: Moto Dodge

> **URL Aplikasi:** _(isi setelah deploy, letakkan di baris paling atas)_  
> contoh: `https://<username>.github.io/helmcam-moto-dodge`

**HelmCam: Moto Dodge** adalah aplikasi filter interaktif berbasis browser. Kamu mengendarai
motor di jalan 2D dari tampilan atas: **miringkan kepala untuk membelok**, **bunyikan suara
(semakin keras semakin kencang)** untuk gas, dan hindari rintangan. Wajah pemain tampil di
pojok layar sebagai "helmet cam" dengan helm AR yang ikut miring mengikuti kepala.

_(sisipkan GIF demo di sini)_

---

## Identitas

| Nama | NIM | ID GitHub | Pembagian Tugas |
|---|---|---|---|
| Bima Aryaseta | 123140177 | _(isi)_ | Semua modul (individu) |

---

## Cara Pakai (untuk pengguna)

1. Buka URL aplikasi (HTTPS) di browser desktop (Chrome/Edge disarankan).
2. Izinkan akses **kamera** dan **mikrofon**.
3. Posisikan wajah menghadap kamera.
4. **Miringkan kepala** kiri/kanan untuk membelok.
5. **Bunyikan suara** ("vroom", teriak, dll.) — semakin keras, motor semakin kencang.
6. Hindari rintangan. Tabrak = kecepatan turun.

## Cara Menjalankan Lokal (untuk developer)

Karena kamera & mikrofon butuh `localhost` atau HTTPS (bukan `file://`), jalankan server statis:

```bash
# dari folder proyek
python -m http.server 8000
# lalu buka http://localhost:8000
```

Tidak ada dependensi build. Library MediaPipe dimuat dari CDN.

---

## Tabel Efek & Pemicu

| No | Efek | Jenis | Pemicu | Teknologi |
|---|---|---|---|---|
| 1 | Motor membelok kiri/kanan | Visual (landmark) | Head roll (kepala miring) | MediaPipe Face Landmarker |
| 2 | Helm AR menempel & ikut miring | Visual (landmark) | Posisi + roll kepala | MediaPipe + canvas overlay |
| 3 | Kecepatan motor bertambah | Visual bereaksi ke audio | Volume suara (semakin keras semakin kencang) | Web Audio API (AnalyserNode) |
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
    |  MediaPipe Face    |             |  Web Audio API    |
    |  Landmarker (CPU)  |             |  AnalyserNode     |
    +---------+---------+             +--------+----------+
              |                                |
      roll (sudut kepala)             RMS volume (0..1)
              |                                |
              v                                v
    +---------+---------+             +--------+----------+
    |  steering (kiri/-) |             |  throttle (gas)   |
    |  + helm AR overlay |             |  kecepatan motor  |
    +---------+---------+             +--------+----------+
              |                                |
              +--------------+-----------------+
                             |
                             v
              +------------------------------+
              |  Game Loop (track.js)        |
              |  - gerak motor (x)           |
              |  - scroll jalan              |
              |  - spawn & gerak obstacle    |
              |  - collision                 |
              +--------------+---------------+
                             |
                             v
              +------------------------------+
              |  Render (canvas utama + PiP) |
              |  + HUD (skor, FPS, latensi)  |
              +--------------+---------------+
                             |
                             v
              +------------------------------+
              |  MediaRecorder (rekam)       |
              |  canvas + mic -> video       |
              +------------------------------+
```

**Alasan rancangan:**
1. _Head pose_ dipilih sebagai pengendali belok karena MediaPipe Face Landmarker memberi
   matriks transformasi wajah secara langsung, sehingga sudut kemiringan kepala (roll) bisa
   dibaca stabil tanpa deteksi objek tambahan.
2. _Volume suara_ dipilih sebagai gas karena AnalyserNode menghitung RMS tiap frame dengan
   ringan (CPU), cocok untuk real-time, dan membuat interaksi "semakin keras semakin kencang"
   terasa natural.
3. _Dua canvas_ (game + PiP) dipisah supaya game loop dan overlay wajah tidak saling ganggu;
   keduanya digabung saat direkam.
4. _Semua berjalan di sisi klien (CPU)_ — tidak ada data video/audio dikirim ke server,
   sesuai prinsip privasi dan agar performa tetap tinggi.

_(tulis ulang bagian ini dengan bahasamu sendiri — ini yang ditanya saat showcase)_

---

## Evaluasi Performa

_(isi setelah diukur)_

| Perangkat | FPS rata-rata | Latensi (gerak -> efek) |
|---|---|---|
| _(isi)_ | _(isi)_ | _(isi)_ |

---

## Keterbatasan

- Wajah harus menghadap kamera; menoleh jauh bisa membuat steering tidak stabil.
- Pencahayaan redup dapat menurunkan akurasi landmark.
- Volume latar yang bising ikut memengaruhi throttle (gas).

## Bagian yang Dibantu AI

- Boilerplate game 2D (track.js) dan integrasi MediaPipe/Audio dibuat dengan bantuan AI
  (opencode), lalu ditinjau dan dipahami ulang oleh penulis.
- Ide interaksi, pemetaan pemicu, dan rancangan pipeline disusun sendiri.

## Sumber Aset

- MediaPipe Tasks Vision (via CDN) — lisensi Apache 2.0.
- _(isi sumber aset gambar/suara lain, jika ada)_

## Logbook

Lihat [`docs/logbook.md`](docs/logbook.md).
