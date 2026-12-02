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
| Bima Aryaseta | 123140177 | Bimaaryseta-123140177 | Semua modul (individu) |

---

## Cara Pakai (untuk pengguna)

1. Buka URL aplikasi (HTTPS) di browser desktop (Chrome/Edge disarankan).
2. Izinkan akses **kamera** dan **mikrofon**.
3. Posisikan wajah menghadap kamera.
4. **Miringkan kepala** kiri/kanan untuk membelok.
5. **Bunyikan suara** ("vroom", teriak, dll.) — semakin keras, motor semakin kencang.
6. Hindari rintangan. Tabrak = kecepatan turun.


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
