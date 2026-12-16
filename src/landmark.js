/**
 * landmark.js — Deteksi wajah MediaPipe Face Landmarker + Helm AR.
 *
 * Tanggung jawab:
 *   1. Memuat MediaPipe Tasks Vision (CPU) dari CDN.
 *   2. Membaca kemiringan kepala (head roll) dari transformation matrix wajah
 *      (dengan fallback sudut garis mata landmark 33 & 263) -> output `steer` (-1..1).
 *   3. Menggambar tampilan PiP "helmet cam" yang sudah di-mirror beserta
 *      overlay helm balap AR yang menempel & ikut miring mengikuti wajah.
 */

const Landmark = (() => {
  const TASKS_VERSION = "0.10.14";
  const BUNDLE_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${TASKS_VERSION}/vision_bundle.mjs`;
  const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${TASKS_VERSION}/wasm`;
  const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

  const DEADZONE_RAD = (4 * Math.PI) / 180;   // 4 derajat zona netral anti-jitter
  const MAX_TILT_RAD = (26 * Math.PI) / 180;  // 26 derajat = belok penuh

  let faceLandmarker = null;
  let initPromise = null;
  let helmetImg = null;
  let helmetReady = false;

  if (typeof Image !== "undefined") {
    helmetImg = new Image();
    helmetImg.onload = () => { helmetReady = true; };
    helmetImg.onerror = () => { helmetReady = false; };
    helmetImg.src = "assets/helmet.png";
  }

  let lastVideoTime = -1;
  let lastDetectTimestamp = 0;

  let detected = false;
  let rawRollRad = 0;
  let zeroOffsetRad = 0;
  let smoothedSteer = 0;
  let smoothedRollRad = 0;
  let smoothedLatencyMs = 0;
  let lastLandmarks = null;

  /** Muat model Face Landmarker sekali (berjalan di CPU). */
  async function init() {
    if (faceLandmarker) return faceLandmarker;
    if (initPromise) return initPromise;

    initPromise = (async () => {
      const visionPkg = await import(BUNDLE_URL);
      const { FilesetResolver, FaceLandmarker } = visionPkg;
      const vision = await FilesetResolver.forVisionTasks(WASM_URL);

      faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: MODEL_URL,
          delegate: "CPU"
        },
        runningMode: "VIDEO",
        numFaces: 1,
        outputFacialTransformationMatrixes: true,
        outputFaceBlendshapes: false
      });

      return faceLandmarker;
    })().catch((err) => {
      initPromise = null;
      throw err;
    });

    return initPromise;
  }

  /**
   * Hitung sudut roll kepala (radian).
   * Negatif = miring ke bahu kiri (belok kiri), positif = miring ke bahu kanan (belok kanan).
   */
  function extractRollRad(results) {
    const matrices = results && results.facialTransformationMatrixes;
    if (matrices && matrices.length > 0 && matrices[0].data && matrices[0].data.length >= 6) {
      // Matriks transformasi 4x4 MediaPipe tersimpan column-major (Y-up, X+ ke kiri subjek).
      // Untuk urutan Euler YXZ (Ry * Rx * Rz), elemen baris 1 adalah:
      // m[1] = cos(pitch) * sin(roll), m[5] = cos(pitch) * cos(roll).
      const m = matrices[0].data;
      return Math.atan2(m[1], m[5]);
    }

    // Fallback berbasis posisi 2D landmark mata (dalam koordinat cermin/selfie).
    const faces = results && results.faceLandmarks;
    if (faces && faces.length > 0) {
      const lm = faces[0];
      const rightEye = lm[33];  // mata kanan subjek -> sisi kanan pada preview cermin
      const leftEye = lm[263];  // mata kiri subjek -> sisi kiri pada preview cermin
      if (rightEye && leftEye) {
        const dx = (1 - rightEye.x) - (1 - leftEye.x);
        const dy = rightEye.y - leftEye.y;
        return Math.atan2(dy, dx);
      }
    }

    return 0;
  }

  /** Konversi sudut roll menjadi nilai steer -1..1 dengan deadzone. */
  function rollToSteer(rollRad) {
    const absRoll = Math.abs(rollRad);
    if (absRoll <= DEADZONE_RAD) return 0;
    const effective = (absRoll - DEADZONE_RAD) / (MAX_TILT_RAD - DEADZONE_RAD);
    const clamped = Math.max(0, Math.min(1, effective));
    return Math.sign(rollRad) * clamped;
  }

  /**
   * Proses frame video terbaru dan perbarui state pose kepala.
   * @param {HTMLVideoElement} video
   * @returns {{detected: boolean, steer: number, rollDeg: number, latencyMs: number}}
   */
  function update(video) {
    if (!faceLandmarker || !video || video.readyState < 2 || video.videoWidth === 0) {
      smoothedSteer *= 0.85;
      return getState();
    }

    if (video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime;
      const startMs = performance.now();
      const ts = Math.max(startMs, lastDetectTimestamp + 1);
      lastDetectTimestamp = ts;

      const results = faceLandmarker.detectForVideo(video, ts);
      const detectMs = performance.now() - startMs;
      smoothedLatencyMs = smoothedLatencyMs === 0
        ? detectMs
        : smoothedLatencyMs * 0.8 + detectMs * 0.2;

      const hasFace = Boolean(results && results.faceLandmarks && results.faceLandmarks.length > 0);
      detected = hasFace;

      if (hasFace) {
        lastLandmarks = results.faceLandmarks[0];
        rawRollRad = extractRollRad(results);
        const adjRoll = rawRollRad - zeroOffsetRad;
        smoothedRollRad = smoothedRollRad * 0.65 + adjRoll * 0.35;

        const targetSteer = rollToSteer(smoothedRollRad);
        smoothedSteer = smoothedSteer * 0.65 + targetSteer * 0.35;
      } else {
        lastLandmarks = null;
        smoothedSteer *= 0.85;
        smoothedRollRad *= 0.9;
      }
    }

    return getState();
  }

  /** Jadikan posisi kepala saat ini sebagai titik tengah (0 derajat). */
  function calibrate() {
    if (detected) {
      zeroOffsetRad = rawRollRad;
      smoothedRollRad = 0;
      smoothedSteer = 0;
    }
  }

  function resetCalibration() {
    zeroOffsetRad = 0;
  }

  /** Hitung area gambar mode object-fit: cover agar rasio webcam tidak gepeng. */
  function computeCoverRect(srcW, srcH, dstW, dstH) {
    const scale = Math.max(dstW / srcW, dstH / srcH);
    const drawW = srcW * scale;
    const drawH = srcH * scale;
    const offsetX = (dstW - drawW) / 2;
    const offsetY = (dstH - drawH) / 2;
    return { offsetX, offsetY, drawW, drawH };
  }

  /** Petakan landmark ternormalisasi [0..1] ke piksel canvas yang di-mirror. */
  function toMirroredPoint(lm, cover) {
    return {
      x: cover.offsetX + (1 - lm.x) * cover.drawW,
      y: cover.offsetY + lm.y * cover.drawH
    };
  }

  /**
   * Gambar helm balap AR yang menempel ke wajah pada PiP canvas.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{x:number,y:number}} center
   * @param {number} size
   * @param {number} rollRad
   * @param {number} throttle
   */
  function drawARHelmet(ctx, center, size, rollRad, throttle) {
    if (helmetReady && helmetImg && helmetImg.naturalWidth > 0) {
      ctx.save();
      ctx.translate(center.x, center.y);
      ctx.rotate(rollRad);

      const drawW = size * 1.38;
      const drawH = drawW * (helmetImg.naturalHeight / helmetImg.naturalWidth);
      ctx.drawImage(helmetImg, -drawW / 2, -drawH * 0.48, drawW, drawH);
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.rotate(rollRad);

    const r = size * 0.72;

    // 1. Cangkang atas helm (dome) menutupi dahi & sisi kepala
    ctx.fillStyle = "#d81b60";
    ctx.strokeStyle = "#181824";
    ctx.lineWidth = Math.max(1.5, size * 0.04);
    ctx.beginPath();
    ctx.arc(0, -r * 0.14, r, Math.PI * 0.94, Math.PI * 2.06);
    ctx.quadraticCurveTo(r * 0.96, r * 0.56, r * 0.62, r * 0.88);
    ctx.lineTo(r * 0.34, r * 0.84);
    ctx.quadraticCurveTo(r * 0.56, r * 0.36, r * 0.5, -r * 0.02);
    ctx.quadraticCurveTo(0, -r * 0.2, -r * 0.5, -r * 0.02);
    ctx.quadraticCurveTo(-r * 0.56, r * 0.36, -r * 0.34, r * 0.84);
    ctx.lineTo(-r * 0.62, r * 0.88);
    ctx.quadraticCurveTo(-r * 0.96, r * 0.56, -r, -r * 0.14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 2. Garis balap tengah di puncak helm
    ctx.fillStyle = "#ffe066";
    ctx.beginPath();
    ctx.moveTo(-r * 0.14, -r * 1.12);
    ctx.lineTo(r * 0.14, -r * 1.12);
    ctx.lineTo(r * 0.1, -r * 0.24);
    ctx.lineTo(-r * 0.1, -r * 0.24);
    ctx.closePath();
    ctx.fill();

    // 3. Visor transparan menutupi area mata (semakin terang saat gas tinggi)
    const visorGlow = 0.22 + throttle * 0.24;
    ctx.fillStyle = `rgba(0, 225, 255, ${visorGlow.toFixed(2)})`;
    ctx.strokeStyle = "#111";
    ctx.lineWidth = Math.max(1.2, size * 0.03);
    ctx.beginPath();
    ctx.moveTo(-r * 0.66, -r * 0.16);
    ctx.quadraticCurveTo(0, -r * 0.26, r * 0.66, -r * 0.16);
    ctx.quadraticCurveTo(r * 0.72, r * 0.2, r * 0.44, r * 0.3);
    ctx.quadraticCurveTo(0, r * 0.22, -r * 0.44, r * 0.3);
    ctx.quadraticCurveTo(-r * 0.72, r * 0.2, -r * 0.66, -r * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Kilau miring pada visor
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = Math.max(1.2, size * 0.035);
    ctx.beginPath();
    ctx.moveTo(-r * 0.36, -r * 0.1);
    ctx.lineTo(-r * 0.18, r * 0.15);
    ctx.moveTo(-r * 0.22, -r * 0.11);
    ctx.lineTo(-r * 0.08, r * 0.08);
    ctx.stroke();

    // 4. Pelindung dagu (chin guard) + ventilasi udara
    ctx.fillStyle = "#ad1457";
    ctx.strokeStyle = "#181824";
    ctx.lineWidth = Math.max(1.3, size * 0.035);
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, r * 0.56);
    ctx.quadraticCurveTo(0, r * 0.48, r * 0.6, r * 0.56);
    ctx.lineTo(r * 0.46, r * 0.94);
    ctx.quadraticCurveTo(0, r * 1.12, -r * 0.46, r * 0.94);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Lubang ventilasi dagu
    ctx.fillStyle = "#222";
    ctx.fillRect(-r * 0.22, r * 0.68, r * 0.44, r * 0.14);

    ctx.restore();
  }

  /** Gambar indikator batang belok di bagian bawah PiP. */
  function drawSteerIndicator(ctx, w, h, steer, isDetected) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.62)";
    ctx.fillRect(0, h - 18, w, 18);

    // Garis tengah & bar arah steer
    const barW = w - 20;
    const midX = w / 2;
    ctx.fillStyle = "rgba(255,255,255,0.2)";
    ctx.fillRect(10, h - 11, barW, 4);

    ctx.fillStyle = isDetected ? "#00e5ff" : "#ff5252";
    if (isDetected) {
      const fillW = (barW / 2) * steer;
      const startX = fillW >= 0 ? midX : midX + fillW;
      ctx.fillRect(startX, h - 12, Math.abs(fillW), 6);
    }

    // Penanda tengah
    ctx.fillStyle = "#fff";
    ctx.fillRect(midX - 1, h - 14, 2, 10);

    if (!isDetected) {
      ctx.fillStyle = "#ff8a80";
      ctx.font = "bold 10px 'Segoe UI'";
      ctx.textAlign = "center";
      ctx.fillText("Arahkan wajah ke kamera", w / 2, 16);
      ctx.textAlign = "left";
    }
  }

  /**
   * Render preview kamera PiP + overlay Helm AR ke canvas #camOverlay.
   * @param {HTMLCanvasElement} pipCanvas
   * @param {HTMLVideoElement} video
   * @param {number} throttle
   */
  function renderPiP(pipCanvas, video, throttle = 0) {
    if (!pipCanvas) return;
    const ctx = pipCanvas.getContext("2d");
    const w = pipCanvas.width;
    const h = pipCanvas.height;

    ctx.clearRect(0, 0, w, h);

    if (!video || video.readyState < 2 || video.videoWidth === 0) {
      ctx.fillStyle = "#121222";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#aaa";
      ctx.font = "11px 'Segoe UI'";
      ctx.textAlign = "center";
      ctx.fillText("Kamera belum aktif", w / 2, h / 2);
      ctx.textAlign = "left";
      return;
    }

    const cover = computeCoverRect(video.videoWidth, video.videoHeight, w, h);

    // Gambar video secara cermin (selfie) agar intuisi miring kiri/kanan natural
    ctx.save();
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, cover.offsetX, cover.offsetY, cover.drawW, cover.drawH);
    ctx.restore();

    if (detected && lastLandmarks) {
      const pLeftCheek = toMirroredPoint(lastLandmarks[234], cover);
      const pRightCheek = toMirroredPoint(lastLandmarks[454], cover);
      const pForehead = toMirroredPoint(lastLandmarks[10], cover);
      const pChin = toMirroredPoint(lastLandmarks[152], cover);
      const pEyeL = toMirroredPoint(lastLandmarks[263], cover);
      const pEyeR = toMirroredPoint(lastLandmarks[33], cover);
      const pNose = toMirroredPoint(lastLandmarks[168], cover);

      const faceW = Math.hypot(pRightCheek.x - pLeftCheek.x, pRightCheek.y - pLeftCheek.y);
      const faceH = Math.hypot(pChin.x - pForehead.x, pChin.y - pForehead.y);
      const headSize = Math.max(faceW, faceH * 0.85);

      // Titik jangkar helm sedikit di antara pangkal hidung dan tengah mata
      const center = {
        x: (pEyeL.x + pEyeR.x + pNose.x) / 3,
        y: (pEyeL.y + pEyeR.y + pNose.y) / 3 + headSize * 0.04
      };

      // Sudut tampilan AR mengikuti kemiringan mata pada preview cermin
      const arRoll = Math.atan2(pEyeR.y - pEyeL.y, pEyeR.x - pEyeL.x);
      drawARHelmet(ctx, center, headSize, arRoll, throttle);

      // Titik acuan landmark halus di ujung mata & dagu untuk verifikasi visual
      ctx.fillStyle = "rgba(0, 229, 255, 0.75)";
      for (const pt of [pEyeL, pEyeR, pNose]) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawSteerIndicator(ctx, w, h, smoothedSteer, detected);
  }

  function getState() {
    return {
      ready: Boolean(faceLandmarker),
      detected,
      steer: smoothedSteer,
      rollDeg: (smoothedRollRad * 180) / Math.PI,
      latencyMs: smoothedLatencyMs
    };
  }

  return {
    init,
    update,
    renderPiP,
    calibrate,
    resetCalibration,
    getState
  };
})();
