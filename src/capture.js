/**
 * capture.js — Akuisisi kamera (webcam) dan mikrofon secara real-time.
 *
 * Menggunakan navigator.mediaDevices.getUserMedia untuk mengambil stream
 * video + audio, lalu menghubungkannya ke elemen <video> tersembunyi.
 */

const Capture = (() => {
  let stream = null;
  let videoEl = null;

  /**
   * Terjemahkan error getUserMedia menjadi pesan yang mudah dipahami pengguna.
   * @param {unknown} err
   * @returns {string}
   */
  function formatCaptureError(err) {
    if (!window.isSecureContext) {
      return "Kamera & mikrofon membutuhkan HTTPS atau localhost (bukan file://).";
    }
    const name = err && err.name ? err.name : "";
    if (name === "NotAllowedError" || name === "PermissionDeniedError") {
      return "Izin kamera/mikrofon ditolak. Aktifkan izin di ikon gembok browser lalu coba lagi.";
    }
    if (name === "NotFoundError" || name === "DevicesNotFoundError") {
      return "Kamera atau mikrofon tidak ditemukan pada perangkat ini.";
    }
    if (name === "NotReadableError" || name === "TrackStartError") {
      return "Kamera/mikrofon sedang dipakai aplikasi lain.";
    }
    return "Gagal mengakses kamera/mikrofon: " + (err && err.message ? err.message : String(err));
  }

  /**
   * Mulai menangkap webcam + mikrofon dan pasangkan ke elemen <video>.
   * @param {HTMLVideoElement} targetVideo
   * @returns {Promise<{stream: MediaStream, video: HTMLVideoElement, hasVideo: boolean, hasAudio: boolean}>}
   */
  async function start(targetVideo) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error(formatCaptureError(new Error("getUserMedia tidak didukung browser ini.")));
    }

    stop();
    videoEl = targetVideo;

    const primaryConstraints = {
      video: {
        width: { ideal: 640 },
        height: { ideal: 480 },
        facingMode: "user"
      },
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: false
      }
    };

    try {
      stream = await navigator.mediaDevices.getUserMedia(primaryConstraints);
    } catch (err) {
      // Fallback ke constraint sederhana jika perangkat menolak constraint ideal.
      if (err && (err.name === "OverconstrainedError" || err.name === "ConstraintNotSatisfiedError")) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        } catch (fallbackErr) {
          throw new Error(formatCaptureError(fallbackErr));
        }
      } else {
        throw new Error(formatCaptureError(err));
      }
    }

    videoEl.srcObject = stream;
    videoEl.muted = true; // Hindari feedback speaker dari elemen video.

    await new Promise((resolve, reject) => {
      if (videoEl.readyState >= 1) {
        resolve();
        return;
      }
      const onLoaded = () => {
        cleanup();
        resolve();
      };
      const onError = () => {
        cleanup();
        reject(new Error("Gagal memuat stream video kamera."));
      };
      const cleanup = () => {
        videoEl.removeEventListener("loadedmetadata", onLoaded);
        videoEl.removeEventListener("error", onError);
      };
      videoEl.addEventListener("loadedmetadata", onLoaded);
      videoEl.addEventListener("error", onError);
    });

    await videoEl.play();

    return {
      stream,
      video: videoEl,
      hasVideo: stream.getVideoTracks().length > 0,
      hasAudio: stream.getAudioTracks().length > 0
    };
  }

  /** Hentikan semua track media dan bersihkan elemen <video>. */
  function stop() {
    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
      stream = null;
    }
    if (videoEl) {
      videoEl.srcObject = null;
    }
  }

  function isActive() {
    return Boolean(
      stream &&
      videoEl &&
      videoEl.readyState >= 2 &&
      stream.getVideoTracks().some((t) => t.readyState === "live")
    );
  }

  return {
    start,
    stop,
    isActive,
    getStream: () => stream,
    getVideo: () => videoEl
  };
})();
