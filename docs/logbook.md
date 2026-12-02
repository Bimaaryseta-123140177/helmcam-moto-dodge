# Logbook HelmCam: Moto Dodge

> Catatan progres mingguan. Setiap anggota wajib commit rutin + catat di sini.

## Minggu 1 (19–26 Nov 2026) — Ide & Perancangan
- Menentukan ide: motor 2D dikendalikan head pose (belok) + volume suara (gas).
- Judul: **HelmCam: Moto Dodge**.
- Merancang pipeline (lihat README).
- Membuat demo game top-down (tanpa sensor) untuk uji konsep.

## Minggu 2 (27 Nov – 3 Des 2026) —Judul Disetujui & Rencana Struktur Proyek
- Judul "HelmCam: Moto Dodge" disetujui dosen. Catatan: kemiringan kepala (belok)
  + helm AR + volume suara (gas) sudah memenuhi syarat landmark & audio; wajib
  rekaman bersuara sinkron (wajah + game + suara) dan FPS di layar.
- perencanaan struktur proyek: index.html, src/track.js (game), src/main.js
  (game loop). track.js dibuat "buta sensor" — hanya menerima inputs.steer dan
  inputs.throttle, sehingga mudah diganti nanti oleh head pose & volume.
- Mengubah mekanik game jadi time attack: 30 detik, 1 nyawa (tabrak = game over),
  top score tersimpan di localStorage.
- Membuat gambaran game (TopDown) dengan bantuan AI
  

## Minggu 3 (4–10 Des 2026) — _(isi)_

## Minggu 4 (11–17 Des 2026) — _(isi)_
