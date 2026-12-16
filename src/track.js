/**
 * track.js — Logika game top-down "Moto Dodge".
 *
 * Modul ini TIDAK tahu soal kamera/mikrofon. Ia hanya menerima dua sinyal
 * kontrol setiap frame lewat `inputs`:
 *   - inputs.steer     : -1 (kiri) .. +1 (kanan)   -> belok
 *   - inputs.throttle  :  0 (diam) ..  1 (gas penuh) -> kecepatan
 *
 * Aturan main (time attack):
 *   - 30 detik, 1 nyawa.
 *   - Menabrak rintangan = langsung GAME OVER.
 *   - Skor dari jarak tempuh (makin kencang makin besar) + bonus lewati rintangan.
 *   - Skor tertinggi disimpan di localStorage sebagai "TOP SCORE".
 */

const Track = (() => {
  const W = 480;
  const H = 640;
  const ROAD_L = 90;        // tepi kiri jalan (px)
  const ROAD_R = W - 90;    // tepi kanan jalan (px)
  const MAX_SPEED = 130;    // km/jam maksimal
  const TIME_LIMIT = 30;    // detik

  const player = {
    x: W / 2,
    y: 530,
    w: 26,
    h: 56,
    speed: 0,
    lean: 0
  };

  let state = "idle";       // idle | playing | gameover | finished
  let obstacles = [];
  let score = 0;
  let distance = 0;
  let spawnTimer = 0;
  let timeLeft = TIME_LIMIT;
  let topScore = Number(localStorage.getItem("helmcam_top") || 0);

  /** Simpan skor tertinggi ke localStorage. */
  function saveTopScore() {
    localStorage.setItem("helmcam_top", String(topScore));
  }

  /** Mulai (atau ulang) permainan. */
  function start() {
    player.x = W / 2;
    player.speed = 0;
    player.lean = 0;
    obstacles = [];
    score = 0;
    distance = 0;
    spawnTimer = 0;
    timeLeft = TIME_LIMIT;
    state = "playing";
  }

  /** Akhiri permainan karena tabrakan (1 nyawa habis). */
  function gameOver() {
    state = "gameover";
    if (score > topScore) { topScore = score; saveTopScore(); }
  }

  /** Waktu habis tanpa tabrakan = selesai. */
  function finish() {
    state = "finished";
    if (score > topScore) { topScore = score; saveTopScore(); }
  }

  function spawnObstacle() {
    const types = ["cone", "oil", "car"];
    const type = types[Math.floor(Math.random() * types.length)];
    const x = ROAD_L + 30 + Math.random() * (ROAD_R - ROAD_L - 60);
    obstacles.push({ type, x, y: -60, w: 34, h: 44, passed: false });
  }

  function hit(a, b) {
    const aw = a.w * 0.7, ah = a.h * 0.7;
    const ax = a.x - aw / 2, ay = a.y - ah / 2;
    const bx = b.x - b.w / 2, by = b.y - b.h / 2;
    return ax < bx + b.w && ax + aw > bx && ay < by + b.h && ay + ah > by;
  }

  /**
   * Perbarui keadaan game satu langkah.
   * @param {number} dt  selang waktu sejak frame sebelumnya (detik)
   * @param {{steer:number, throttle:number}} inputs
   */
  function update(dt, inputs) {
    if (state !== "playing") return;

    timeLeft -= dt;
    if (timeLeft <= 0) { timeLeft = 0; finish(); return; }

    const steer = Math.max(-1, Math.min(1, inputs.steer || 0));
    const throttle = Math.max(0, Math.min(1, inputs.throttle || 0));

    const target = throttle * MAX_SPEED;
    player.speed += (target - player.speed) * 0.05;
    player.speed = Math.max(0, Math.min(MAX_SPEED, player.speed));

    player.lean += (steer - player.lean) * 0.15;
    player.x += steer * 260 * dt;

    const minX = ROAD_L + player.w / 2 + 4;
    const maxX = ROAD_R - player.w / 2 - 4;
    player.x = Math.max(minX, Math.min(maxX, player.x));

    const scroll = 120 + player.speed * 5;
    distance += scroll * dt / 1000;
    score += scroll * dt / 40;   // skor dari jarak (makin kencang makin besar)

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnObstacle();
      spawnTimer = Math.max(0.5, 1.4 - player.speed / 220);
    }

    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.y += scroll * dt;
      if (o.y > H + 60) { obstacles.splice(i, 1); continue; }
      if (!o.passed && o.y > player.y + player.h) {
        o.passed = true;
        score += 25;              // bonus lewati rintangan
      }
      if (hit(player, o)) {
        obstacles.splice(i, 1);
        gameOver();
        return;
      }
    }
  }

  /** Gambar latar, jalan, rintangan, dan pemain. */
  function draw(ctx) {
    ctx.fillStyle = "#1e3a1e";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#333";
    ctx.fillRect(ROAD_L, 0, ROAD_R - ROAD_L, H);

    ctx.fillStyle = "#fff";
    ctx.fillRect(ROAD_L - 6, 0, 6, H);
    ctx.fillRect(ROAD_R, 0, 6, H);

    ctx.fillStyle = "#e8e8e8";
    const gap = 90;
    const offset = (distance * 2) % gap;
    for (let y = -gap + offset; y < H; y += gap) {
      ctx.fillRect(W / 2 - 3, y, 6, 46);
    }

    for (const o of obstacles) drawObstacle(ctx, o);
    drawMotorcycle(ctx, player.x, player.y, player.lean);

    // Efek visual garis kecepatan saat gas audio tinggi
    if (state === "playing" && player.speed > 45) {
      const intensity = Math.min(1, (player.speed - 45) / (MAX_SPEED - 45));
      ctx.save();
      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.12 + intensity * 0.35).toFixed(2)})`;
      ctx.lineWidth = 2;
      const lineLen = 18 + intensity * 34;
      const baseOffset = (distance * 6) % 120;
      for (let i = 0; i < 6; i++) {
        const y = ((i * 110 + baseOffset) % (H + 80)) - 40;
        const xLeft = ROAD_L + 10 + (i % 2) * 14;
        const xRight = ROAD_R - 10 - (i % 2) * 14;
        ctx.beginPath();
        ctx.moveTo(xLeft, y);
        ctx.lineTo(xLeft, y + lineLen);
        ctx.moveTo(xRight, y + 35);
        ctx.lineTo(xRight, y + 35 + lineLen);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawObstacle(ctx, o) {
    ctx.save();
    ctx.translate(o.x, o.y);
    if (o.type === "cone") {
      ctx.fillStyle = "#ff7a00";
      ctx.beginPath();
      ctx.moveTo(0, -18); ctx.lineTo(12, 18); ctx.lineTo(-12, 18); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.fillRect(-5, -4, 10, 5);
    } else if (o.type === "oil") {
      ctx.fillStyle = "#222";
      ctx.beginPath();
      ctx.ellipse(0, 0, 17, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#111";
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "#c0392b";
      ctx.fillRect(-16, -20, 32, 40);
      ctx.fillStyle = "#222";
      ctx.fillRect(-13, -14, 26, 8);
      ctx.fillRect(-13, 6, 26, 8);
    }
    ctx.restore();
  }

  function drawMotorcycle(ctx, x, y, lean) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(lean * 0.25);

    ctx.fillStyle = "#111";
    ctx.beginPath(); ctx.arc(0, -18, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 18, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#555";
    ctx.beginPath(); ctx.arc(0, -18, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 18, 3, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = "#d81b60";
    ctx.fillRect(-9, -24, 18, 48);
    ctx.fillStyle = "#e91e63";
    ctx.fillRect(-8, -10, 16, 16);
    ctx.fillStyle = "#ffe066";
    ctx.fillRect(-4, -28, 8, 5);

    ctx.fillStyle = "#222";
    ctx.beginPath(); ctx.arc(0, -2, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(0, -2, 3, 0, Math.PI * 2); ctx.fill();

    ctx.restore();
  }

  /** Gambar HUD: waktu, skor, top score, kecepatan, FPS, dan latensi. */
  function drawHUD(ctx, fps, latencyMs = null) {
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(0, 0, W, 46);
    ctx.fillStyle = "#0f0";
    ctx.font = "bold 15px Consolas";
    ctx.textAlign = "left";
    ctx.fillText("WAKTU: " + timeLeft.toFixed(1) + "s", 12, 20);
    ctx.fillText("SKOR: " + Math.floor(score), 12, 38);
    ctx.textAlign = "center";
    ctx.fillText("TOP: " + Math.floor(topScore), W / 2, 20);
    ctx.fillStyle = "#ffe066";
    ctx.fillText(Math.round(player.speed) + " km/h", W / 2, 38);
    ctx.fillStyle = "#0f0";
    ctx.textAlign = "right";
    ctx.fillText("FPS: " + Math.round(fps), W - 12, 20);
    if (latencyMs !== null && latencyMs > 0) {
      ctx.fillStyle = "#80deea";
      ctx.fillText("LAT: " + Math.round(latencyMs) + "ms", W - 12, 38);
    }
    ctx.textAlign = "left";
  }

  /** Gambar layar idle / game over / selesai di tengah. */
  function drawOverlay(ctx, startHint) {
    if (state === "playing") return;

    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";

    if (state === "idle") {
      ctx.font = "bold 28px 'Segoe UI'";
      ctx.fillText("HELMCAM: MOTO DODGE", W / 2, H / 2 - 40);
      ctx.font = "18px 'Segoe UI'";
      ctx.fillText("30 detik · 1 nyawa", W / 2, H / 2);
      ctx.fillText(startHint || "Tekan SPASI / ↑ untuk mulai", W / 2, H / 2 + 40);
    } else if (state === "gameover") {
      ctx.font = "bold 36px 'Segoe UI'";
      ctx.fillStyle = "#ff5252";
      ctx.fillText("GAME OVER", W / 2, H / 2 - 30);
      ctx.fillStyle = "#fff";
      ctx.font = "20px 'Segoe UI'";
      ctx.fillText("Skor: " + Math.floor(score), W / 2, H / 2 + 10);
      ctx.font = "16px 'Segoe UI'";
      ctx.fillText("TOP: " + Math.floor(topScore), W / 2, H / 2 + 40);
      ctx.fillText("Tekan R atau klik Main Lagi", W / 2, H / 2 + 75);
    } else if (state === "finished") {
      ctx.font = "bold 36px 'Segoe UI'";
      ctx.fillStyle = "#69f0ae";
      ctx.fillText("SELESAI!", W / 2, H / 2 - 30);
      ctx.fillStyle = "#fff";
      ctx.font = "20px 'Segoe UI'";
      ctx.fillText("Skor: " + Math.floor(score), W / 2, H / 2 + 10);
      ctx.font = "16px 'Segoe UI'";
      ctx.fillText("TOP: " + Math.floor(topScore), W / 2, H / 2 + 40);
      ctx.fillText("Tekan R atau klik Main Lagi", W / 2, H / 2 + 75);
    }

    ctx.textAlign = "left";
  }

  return {
    player,
    start,
    reset: start,
    update,
    draw,
    drawHUD,
    drawOverlay,
    get state() { return state; },
    get score() { return score; },
    get speed() { return player.speed; }
  };
})();
