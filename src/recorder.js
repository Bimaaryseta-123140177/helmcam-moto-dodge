/**
 * recorder.js — Perekam video + suara sinkron (MediaRecorder).
 *
 * Menggabungkan canvas game utama + canvas PiP wajah (helm AR) ke satu
 * canvas komposit, lalu menggabungkan video stream-nya dengan stream audio
 * (mikrofon + suara mesin) ke dalam satu rekaman WebM/MP4.
 */

const Recorder = (() => {
  const CANDIDATE_MIME_TYPES = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm;codecs=h264,opus",
    "video/webm",
    "video/mp4"
  ];

  let recCanvas = null;
  let recCtx = null;
  let mediaRecorder = null;
  let videoStream = null;
  let combinedStream = null;
  let chunks = [];
  let activeMimeType = "";
  let startTimeMs = 0;
  let recording = false;
  let lastObjectUrl = null;

  function pickMimeType() {
    if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported) {
      return "";
    }
    for (const mime of CANDIDATE_MIME_TYPES) {
      if (MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    }
    return "";
  }

  /** Gambar satu frame komposit (game + PiP helm cam) ke canvas rekaman. */
  function drawComposite(gameCanvas, pipCanvas, pipRect) {
    if (!recCanvas || !recCtx || !gameCanvas) return;

    recCtx.clearRect(0, 0, recCanvas.width, recCanvas.height);
    recCtx.drawImage(gameCanvas, 0, 0, recCanvas.width, recCanvas.height);

    const showPip = pipCanvas && pipCanvas.style.display !== "none" && pipCanvas.width > 0;
    if (showPip) {
      const box = pipRect || {
        x: recCanvas.width - 148 - 10,
        y: recCanvas.height - 111 - 10,
        w: 148,
        h: 111
      };

      recCtx.save();
      const radius = 8;
      recCtx.beginPath();
      if (typeof recCtx.roundRect === "function") {
        recCtx.roundRect(box.x, box.y, box.w, box.h, radius);
      } else {
        recCtx.rect(box.x, box.y, box.w, box.h);
      }
      recCtx.clip();
      recCtx.drawImage(pipCanvas, box.x, box.y, box.w, box.h);
      recCtx.restore();

      recCtx.save();
      recCtx.strokeStyle = "#00e5ff";
      recCtx.lineWidth = 2;
      recCtx.beginPath();
      if (typeof recCtx.roundRect === "function") {
        recCtx.roundRect(box.x, box.y, box.w, box.h, radius);
      } else {
        recCtx.rect(box.x, box.y, box.w, box.h);
      }
      recCtx.stroke();
      recCtx.restore();
    }
  }

  /**
   * Mulai perekaman video sinkron.
   * @param {HTMLCanvasElement} gameCanvas
   * @param {HTMLCanvasElement|null} pipCanvas
   * @param {MediaStream|null} audioStream
   * @param {{x:number,y:number,w:number,h:number}|null} pipRect
   */
  function start(gameCanvas, pipCanvas, audioStream, pipRect) {
    if (recording) return;
    if (typeof MediaRecorder === "undefined") {
      throw new Error("MediaRecorder tidak didukung pada browser ini.");
    }
    if (!gameCanvas || !gameCanvas.captureStream) {
      throw new Error("canvas.captureStream() tidak didukung pada browser ini.");
    }

    if (!recCanvas) {
      recCanvas = document.createElement("canvas");
    }
    recCanvas.width = gameCanvas.width;
    recCanvas.height = gameCanvas.height;
    recCtx = recCanvas.getContext("2d");

    // Pastikan minimal ada 1 frame awal sebelum stream direkam
    drawComposite(gameCanvas, pipCanvas, pipRect);

    videoStream = recCanvas.captureStream(30);
    const tracks = [...videoStream.getVideoTracks()];
    if (audioStream) {
      for (const audioTrack of audioStream.getAudioTracks()) {
        tracks.push(audioTrack);
      }
    }
    combinedStream = new MediaStream(tracks);

    activeMimeType = pickMimeType();
    const options = activeMimeType
      ? { mimeType: activeMimeType, videoBitsPerSecond: 2_500_000 }
      : { videoBitsPerSecond: 2_500_000 };

    chunks = [];
    mediaRecorder = new MediaRecorder(combinedStream, options);
    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        chunks.push(e.data);
      }
    };

    startTimeMs = performance.now();
    recording = true;
    mediaRecorder.start(250);
  }

  /** Dipanggil tiap frame saat game berjalan agar video selalu update. */
  function captureFrame(gameCanvas, pipCanvas, pipRect) {
    if (!recording) return;
    drawComposite(gameCanvas, pipCanvas, pipRect);
  }

  /**
   * Hentikan perekaman dan kembalikan hasil video Blob + ObjectURL.
   * @returns {Promise<{blob: Blob, url: string, mimeType: string, durationMs: number, fileName: string}>}
   */
  function stop() {
    if (!recording || !mediaRecorder) {
      return Promise.resolve(null);
    }

    recording = false;
    const durationMs = Math.max(0, performance.now() - startTimeMs);
    const recorderRef = mediaRecorder;

    return new Promise((resolve, reject) => {
      recorderRef.onstop = () => {
        try {
          const finalMime = recorderRef.mimeType || activeMimeType || "video/webm";
          const blob = new Blob(chunks, { type: finalMime });
          if (lastObjectUrl) {
            URL.revokeObjectURL(lastObjectUrl);
          }
          lastObjectUrl = URL.createObjectURL(blob);

          const ext = finalMime.includes("mp4") ? "mp4" : "webm";
          const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
          const fileName = `helmcam-moto-dodge-${stamp}.${ext}`;

          if (videoStream) {
            for (const t of videoStream.getTracks()) t.stop();
          }
          videoStream = null;
          combinedStream = null;
          mediaRecorder = null;
          chunks = [];

          resolve({
            blob,
            url: lastObjectUrl,
            mimeType: finalMime,
            durationMs,
            fileName
          });
        } catch (err) {
          reject(err);
        }
      };

      recorderRef.onerror = (e) => {
        reject(e && e.error ? e.error : new Error("Terjadi kesalahan saat merekam video."));
      };

      if (recorderRef.state !== "inactive") {
        recorderRef.stop();
      } else {
        recorderRef.onstop();
      }
    });
  }

  function getElapsedMs() {
    return recording ? Math.max(0, performance.now() - startTimeMs) : 0;
  }

  return {
    start,
    captureFrame,
    stop,
    getElapsedMs,
    get isRecording() { return recording; }
  };
})();
