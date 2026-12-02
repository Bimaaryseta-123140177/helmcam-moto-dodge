/**
 * main.js — Titik masuk aplikasi.
 *
 * Tanggung jawab:
 *   1. Menyiapkan canvas.
 *   2. Menjalankan game loop (requestAnimationFrame).
 *   3. Mengisi `inputs` untuk Track. Saat ini masih dari KEYBOARD sebagai
 *      pengganti sementara. Nanti diganti oleh head pose (belok) dan
 *      volume suara (gas) dari landmark.js + audio.js.
 */

(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");

  const keys = {};
  window.addEventListener("keydown", (e) => {
    keys[e.key] = true;
    if (e.key === " " || e.key === "ArrowUp") {
      if (Track.state === "idle") Track.start();
    }
    if (e.key === "r" || e.key === "R") {
      if (Track.state === "gameover" || Track.state === "finished") Track.start();
    }
    e.preventDefault();
  });
  window.addEventListener("keyup", (e) => { keys[e.key] = false; });

  /** Baca input kontrol dari keyboard (pengganti sensor, untuk pengembangan). */
  function readKeyboardInputs() {
    let steer = 0;
    if (keys["ArrowLeft"]) steer -= 1;
    if (keys["ArrowRight"]) steer += 1;

    let throttle = 0;
    if (keys["ArrowUp"]) throttle = 1;    // gas penuh
    if (keys["ArrowDown"]) throttle = 0;  // rem (diam)

    return { steer, throttle };
  }

  let lastTime = performance.now();
  let fps = 60;

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (dt > 0) fps = fps * 0.9 + (1 / dt) * 0.1;

    const inputs = readKeyboardInputs();

    Track.update(dt, inputs);
    Track.draw(ctx);
    Track.drawHUD(ctx, fps);
    Track.drawOverlay(ctx);

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
