/**
 * audio.js — Analisis volume mikrofon (gas) + suara mesin sintetis (Web Audio API).
 *
 * Tanggung jawab:
 *   1. Menghitung volume RMS suara mikrofon via AnalyserNode -> `throttle` (0..1).
 *   2. Menghasilkan suara mesin motor sintetis (OscillatorNode + BiquadFilterNode)
 *      yang frekuensi & kekerasannya mengikuti kecepatan/gas.
 *   3. Menyediakan stream audio gabungan (suara mikrofon + mesin/SFX) lewat
 *      MediaStreamAudioDestinationNode untuk direkam secara sinkron tanpa
 *      menimbulkan feedback speaker.
 */

const AudioCtrl = (() => {
  let audioCtx = null;
  let analyser = null;
  let timeData = null;
  let micSource = null;
  let micRecordGain = null;
  let attachedStream = null;

  let engineOsc = null;
  let engineOsc2 = null;
  let engineFilter = null;
  let engineGain = null;
  let masterOut = null;
  let recordDest = null;

  let initialized = false;
  let isPlaying = false;
  let isMuted = false;

  let noiseFloor = 0.015;   // Ambang suara latar (dapat dikalibrasi)
  let sensitivity = 1.0;    // Faktor pengali sensitivitas gas (0.5..2.5)
  let currentRms = 0;
  let smoothedThrottle = 0;

  /**
   * Inisialisasi AudioContext, AnalyserNode mikrofon, dan osilator mesin.
   * Sebaiknya dipanggil langsung saat user gesture (sebelum await async lain).
   * @param {MediaStream|null} stream
   */
  async function init(stream = null) {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) {
        throw new Error("Web Audio API tidak didukung browser ini.");
      }

      audioCtx = new Ctx();

      // Tujuan rekaman gabungan (mic + suara mesin)
      recordDest = audioCtx.createMediaStreamDestination();

      // Tujuan speaker (hanya untuk mesin & SFX, BUKAN mikrofon agar tidak feedback)
      masterOut = audioCtx.createGain();
      masterOut.gain.value = isMuted ? 0 : 1;
      masterOut.connect(audioCtx.destination);

      // Rantai osilator suara mesin motor (dua lapis agar terdengar jelas di speaker laptop)
      engineOsc = audioCtx.createOscillator();
      engineOsc.type = "sawtooth";
      engineOsc.frequency.value = 85;

      engineOsc2 = audioCtx.createOscillator();
      engineOsc2.type = "triangle";
      engineOsc2.frequency.value = 170;

      engineFilter = audioCtx.createBiquadFilter();
      engineFilter.type = "lowpass";
      engineFilter.frequency.value = 420;
      engineFilter.Q.value = 3.0;

      engineGain = audioCtx.createGain();
      engineGain.gain.value = 0;

      engineOsc.connect(engineFilter);
      engineOsc2.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(masterOut);
      engineGain.connect(recordDest);
      engineOsc.start();
      engineOsc2.start();

      initialized = true;
    }

    if (audioCtx.state === "suspended") {
      await audioCtx.resume();
    }

    if (stream && stream !== attachedStream && stream.getAudioTracks().length > 0) {
      attachMicStream(stream);
    }
  }

  function detachMic() {
    if (micSource) {
      try { micSource.disconnect(); } catch (_) {}
      micSource = null;
    }
    if (micRecordGain) {
      try { micRecordGain.disconnect(); } catch (_) {}
      micRecordGain = null;
    }
    attachedStream = null;
  }

  function attachMicStream(stream) {
    detachMic();
    if (!analyser) {
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.55;
      timeData = new Float32Array(analyser.fftSize);
    }

    micSource = audioCtx.createMediaStreamSource(stream);
    micSource.connect(analyser);

    // Kirim suara mikrofon ke jalur rekaman saja (tidak ke speaker)
    micRecordGain = audioCtx.createGain();
    micRecordGain.gain.value = 1.0;
    micSource.connect(micRecordGain);
    micRecordGain.connect(recordDest);
    attachedStream = stream;
  }

  /**
   * Baca volume RMS dari AnalyserNode dan perbarui throttle + pitch mesin.
   * @param {number} speedRatio rasio kecepatan motor saat ini (0..1)
   * @returns {{throttle: number, rms: number}}
   */
  function update(speedRatio = 0) {
    if (!initialized) {
      return { throttle: 0, rms: 0 };
    }

    if (analyser && timeData) {
      analyser.getFloatTimeDomainData(timeData);
      let sumSq = 0;
      for (let i = 0; i < timeData.length; i++) {
        const s = timeData[i];
        sumSq += s * s;
      }
      currentRms = Math.sqrt(sumSq / timeData.length);
    } else {
      currentRms = 0;
    }

    // Petakan RMS di atas noiseFloor ke rentang 0..1
    const maxRange = 0.16 / Math.max(0.4, sensitivity);
    const raw = (currentRms - noiseFloor) / maxRange;
    const clamped = Math.max(0, Math.min(1, raw));
    const curved = Math.pow(clamped, 0.85);

    const alpha = curved > smoothedThrottle ? 0.25 : 0.12;
    smoothedThrottle += (curved - smoothedThrottle) * alpha;

    updateEngineSynth(speedRatio);

    return {
      throttle: smoothedThrottle,
      rms: currentRms
    };
  }

  /** Perbarui nada & volume osilator mesin sesuai kecepatan/throttle. */
  function updateEngineSynth(speedRatio = 0) {
    if (!audioCtx || !engineOsc || !engineFilter || !engineGain) return;

    const now = audioCtx.currentTime;
    const drive = Math.max(0, Math.min(1, Math.max(smoothedThrottle, speedRatio)));

    const freq = 85 + drive * 165;
    const cutoff = 420 + drive * 1500;
    const gain = isPlaying ? (0.08 + drive * 0.18) : 0;

    engineOsc.frequency.setTargetAtTime(freq, now, 0.04);
    if (engineOsc2) {
      engineOsc2.frequency.setTargetAtTime(freq * 1.98, now, 0.04);
    }
    engineFilter.frequency.setTargetAtTime(cutoff, now, 0.04);
    engineGain.gain.setTargetAtTime(gain, now, 0.05);
  }

  /** Kalibrasi ambang kebisingan latar menggunakan level ruangan saat ini. */
  function calibrateNoiseFloor() {
    if (!analyser || !timeData) return noiseFloor;
    noiseFloor = Math.max(0.008, Math.min(0.08, currentRms * 1.45 + 0.005));
    return noiseFloor;
  }

  function setSensitivity(val) {
    sensitivity = Math.max(0.4, Math.min(2.5, Number(val) || 1.0));
  }

  function setPlaying(playing) {
    isPlaying = Boolean(playing);
    if (!isPlaying && audioCtx && engineGain) {
      engineGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.04);
    }
  }

  function setMuted(muted) {
    isMuted = Boolean(muted);
    if (audioCtx && masterOut) {
      masterOut.gain.setTargetAtTime(isMuted ? 0 : 1, audioCtx.currentTime, 0.03);
    }
  }

  /** Efek suara singkat saat tabrakan (Game Over). */
  function playCrash() {
    if (!audioCtx || !masterOut || !recordDest) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.35);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(gain);
    gain.connect(masterOut);
    gain.connect(recordDest);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  /** Efek suara singkat saat berhasil menyelesaikan 30 detik. */
  function playFinish() {
    if (!audioCtx || !masterOut || !recordDest) return;
    const notes = [523.25, 659.25, 783.99];
    const base = audioCtx.currentTime;
    notes.forEach((freq, idx) => {
      const t = base + idx * 0.09;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(masterOut);
      gain.connect(recordDest);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  /** Stream audio gabungan (mic + mesin + SFX) untuk MediaRecorder. */
  function getRecordStream() {
    return recordDest ? recordDest.stream : null;
  }

  /** Hentikan dan tutup AudioContext jika diperlukan. */
  async function dispose() {
    if (engineOsc) {
      try { engineOsc.stop(); } catch (_) {}
      engineOsc = null;
    }
    if (engineOsc2) {
      try { engineOsc2.stop(); } catch (_) {}
      engineOsc2 = null;
    }
    if (audioCtx) {
      try { await audioCtx.close(); } catch (_) {}
      audioCtx = null;
    }
    analyser = null;
    micSource = null;
    recordDest = null;
    initialized = false;
  }

  return {
    init,
    detachMic,
    update,
    updateEngineSynth,
    calibrateNoiseFloor,
    setSensitivity,
    setPlaying,
    setMuted,
    playCrash,
    playFinish,
    getRecordStream,
    dispose,
    get initialized() { return initialized; },
    get throttle() { return smoothedThrottle; },
    get rms() { return currentRms; },
    get noiseFloor() { return noiseFloor; },
    get muted() { return isMuted; }
  };
})();
