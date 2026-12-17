# Logbook HelmCam: Moto Dodge

> Catatan progres mingguan. Setiap anggota wajib commit rutin + catat di sini.

## Minggu 1 (19–26 Nov 2026) — Ide & Perancangan
- Menentukan ide: motor 2D dikendalikan head pose (belok) + volume suara (gas).
- Judul: **HelmCam: Moto Dodge**.
- Menunggu status pengajuan judul oleh Dosen

## Minggu 2 (27 Nov – 3 Des 2026) — Judul Disetujui & Rencana Struktur Proyek
- Judul "HelmCam: Moto Dodge" disetujui dosen. Catatan: kemiringan kepala (belok)
  + helm AR + volume suara (gas) sudah memenuhi syarat landmark & audio; wajib
  rekaman bersuara sinkron (wajah + game + suara) dan FPS di layar.
- perencanaan struktur proyek: index.html, src/track.js (game), src/main.js
  (game loop). track.js dibuat "buta sensor" — hanya menerima inputs.steer dan
  inputs.throttle, sehingga mudah diganti nanti oleh head pose & volume.
- Mengubah mekanik game jadi time attack: 30 detik, 1 nyawa (tabrak = game over),
  top score tersimpan di localStorage.

- Membuat game (TopDown) dengan bantuan AI

## Minggu 3 (4–10 Des 2026) — Integrasi Sensor (Kamera, Head Pose, Helm AR, & Audio)
-Mengimplementasikan src/capture.js untuk akuisisi stream webcam dan mikrofon secara real-time melalui getUserMedia.

-Mengimplementasikan src/landmark.js menggunakan MediaPipe Face Landmarker (CPU) untuk mendeteksi kemiringan kepala (head roll) sebagai kemudi (steer) dengan deadzone 4° dan penghalusan EMA, serta menempelkan helm AR (assets/helmet.png) pada jendela Picture-in-Picture (helmet cam).

-Mengimplementasikan src/audio.js menggunakan Web Audio API (AnalyserNode) untuk membaca volume RMS mikrofon sebagai kendali gas (throttle), dilengkapi fitur kalibrasi noise floor, slider sensitivitas, serta sintesis suara mesin motor (sawtooth + triangle + lowpass filter) tanpa feedback speaker.

-Mengintegrasikan seluruh sensor ke src/main.js beserta mode cadangan keyboard (tombol panah).

## Minggu 4 (11–17 Des 2026) — Perekaman Sinkron, Pengujian Performa, & Finalisasi
-Mengimplementasikan src/recorder.js untuk menggabungkan canvas game utama, canvas PiP helmet cam, dan audio gabungan (mikrofon + suara mesin) ke satu canvas komposit lalu merekamnya via MediaRecorder (video/webm) lengkap dengan pratinjau dan tombol unduh.

-Melakukan pengujian performa pada browser desktop (via http://localhost:8000) dengan hasil rata-rata 53–56 FPS dan latensi deteksi AR 17–18 ms, serta memastikan perekaman berjalan tanpa kendala origin-clean.

-Menyelesaikan dokumentasi (README.md), pembuatan video demo, dan penyusunan laporan teknis (docs/Laporan_Teknis_HelmCam_Moto_Dodge.docx).
