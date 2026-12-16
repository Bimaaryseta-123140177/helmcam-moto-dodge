/**
 * main.js — Titik masuk aplikasi & integrasi pipeline sensor.
 *
 * Tanggung jawab:
 *   1. Menghubungkan modul Capture, Landmark (MediaPipe + Helm AR),
 *      AudioCtrl (AnalyserNode + suara mesin), dan Recorder.
 *   2. Menjalankan game loop (requestAnimationFrame) + menghitung FPS & latensi.
 *   3. Mengirim sinyal `steer` dan `throttle` ke Track (sensor utama, atau
 *      keyboard sebagai cadangan sebelum sensor diaktifkan).
 */

(() => {
  const PIP_RECT = { x: 480 - 148 - 10, y: 640 - 111 - 10, w: 148, h: 111 };

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const videoEl = document.getElementById("cam");
  const pipCanvas = document.getElementById("camOverlay");

  const btnSensor = document.getElementById("btnSensor");
  const btnStart = document.getElementById("btnStart");
  const btnCalibrate = document.getElementById("btnCalibrate");
  const btnRecord = document.getElementById("btnRecord");
  const btnMode = document.getElementById("btnMode");
  const btnMute = document.getElementById("btnMute");

  const statusText = document.getElementById("statusText");
  const hintText = document.getElementById("hint");
  const valRoll = document.getElementById("valRoll");
  const valGas = document.getElementById("valGas");
  const valFps = document.getElementById("valFps");
  const valLat = document.getElementById("valLat");
  const barGas = document.getElementById("barGas");
  const sensitivityInput = document.getElementById("sensitivity");

  const recPreview = document.getElementById("recPreview");
  const recVideo = document.getElementById("recVideo");
  const recDownload = document.getElementById("recDownload");
  const recInfo = document.getElementById("recInfo");

  const keys = {};
  let sensorEnabled = false;
  let sensorLoading = false;
  let controlMode = "keyboard"; // "sensor" | "keyboard"

  function setStatus(html, isError = false) {
    statusText.innerHTML = html;
    statusText.classList.toggle("error", isError);
  }

  function updateModeUI() {
    if (controlMode === "sensor") {
      btnMode.textContent = "Mode: Sensor";
      btnMode.classList.add("active");
      hintText.textContent = "Miringkan kepala = belok · Bersuara = gas · SPASI mulai · R main lagi";
    } else {
      btnMode.textContent = "Mode: Keyboard";
      btnMode.classList.remove("active");
      hintText.textContent = "SPASI mulai · ← → belok · ↑ gas · R main lagi";
    }
  }

  function startGame() {
    AudioCtrl.init(Capture.getStream()).catch(() => {});
    Track.start();
    AudioCtrl.setPlaying(true);
    btnStart.textContent = "Main Lagi";
  }

  async function enableSensors() {
    if (sensorLoading) return;
    if (sensorEnabled) {
      disableSensors();
      return;
    }

    sensorLoading = true;
    btnSensor.disabled = true;
    btnSensor.textContent = "Memuat Model...";
    setStatus("Meminta izin kamera & mikrofon serta memuat MediaPipe Face Landmarker...");

    try {
      // Buat/resume AudioContext langsung di dalam klik tombol sebelum prompt izin async
      await AudioCtrl.init(null);
      const cap = await Capture.start(videoEl);
      await AudioCtrl.init(cap.stream);
      await Landmark.init();

      sensorEnabled = true;
      controlMode = "sensor";
      pipCanvas.style.display = "block";
      btnCalibrate.disabled = false;
      btnSensor.textContent = "Matikan Sensor";
      btnSensor.classList.remove("primary");
      btnSensor.classList.add("active");
      updateModeUI();
      setStatus("Sensor aktif! Miringkan kepala untuk belok dan bunyikan suara untuk gas.");
    } catch (err) {
      Capture.stop();
      sensorEnabled = false;
      pipCanvas.style.display = "none";
      btnCalibrate.disabled = true;
      btnSensor.textContent = "Aktifkan Kamera & Mic";
      btnSensor.classList.add("primary");
      btnSensor.classList.remove("active");
      setStatus(err && err.message ? err.message : String(err), true);
    } finally {
      sensorLoading = false;
      btnSensor.disabled = false;
    }
  }

  function disableSensors() {
    Capture.stop();
    AudioCtrl.detachMic();
    AudioCtrl.setPlaying(false);
    sensorEnabled = false;
    controlMode = "keyboard";
    pipCanvas.style.display = "none";
    btnCalibrate.disabled = true;
    btnSensor.textContent = "Aktifkan Kamera & Mic";
    btnSensor.classList.add("primary");
    btnSensor.classList.remove("active");
    updateModeUI();
    setStatus("Sensor dimatikan. Menggunakan kontrol keyboard cadangan.");
  }

  function formatDuration(ms) {
    const totalSec = Math.floor(ms / 1000);
    const min = String(Math.floor(totalSec / 60)).padStart(2, "0");
    const sec = String(totalSec % 60).padStart(2, "0");
    return `${min}:${sec}`;
  }

  async function toggleRecording() {
    if (!Recorder.isRecording) {
      try {
        const audioStream = AudioCtrl.initialized
          ? AudioCtrl.getRecordStream()
          : Capture.getStream();
        Recorder.start(canvas, pipCanvas, audioStream, PIP_RECT);
        btnRecord.classList.add("recording");
        btnRecord.textContent = "Stop Rekam ● 00:00";
        setStatus("Sedang merekam video + suara secara sinkron...");
      } catch (err) {
        setStatus(err && err.message ? err.message : String(err), true);
      }
      return;
    }

    btnRecord.disabled = true;
    try {
      const result = await Recorder.stop();
      btnRecord.classList.remove("recording");
      btnRecord.textContent = "Rekam Video";

      if (result) {
        recVideo.src = result.url;
        recDownload.href = result.url;
        recDownload.download = result.fileName;
        const sizeKb = Math.round(result.blob.size / 1024);
        recInfo.textContent = `Durasi ${formatDuration(result.durationMs)} · ${sizeKb} KB (${result.mimeType.split(";")[0]})`;
        recPreview.classList.add("visible");
        setStatus("Rekaman selesai! Putar preview di bawah atau klik Unduh Video.");
      }
    } catch (err) {
      setStatus("Gagal menyelesaikan rekaman: " + (err && err.message ? err.message : String(err)), true);
    } finally {
      btnRecord.disabled = false;
    }
  }

  btnSensor.addEventListener("click", (e) => {
    e.currentTarget.blur();
    enableSensors();
  });

  btnStart.addEventListener("click", (e) => {
    e.currentTarget.blur();
    startGame();
  });

  btnCalibrate.addEventListener("click", (e) => {
    e.currentTarget.blur();
    if (!sensorEnabled) return;
    Landmark.calibrate();
    const floor = AudioCtrl.calibrateNoiseFloor();
    setStatus(`Kalibrasi selesai (posisi kepala = 0°, ambang mic = ${floor.toFixed(3)}).`);
  });

  btnRecord.addEventListener("click", (e) => {
    e.currentTarget.blur();
    toggleRecording();
  });

  btnMode.addEventListener("click", (e) => {
    e.currentTarget.blur();
    if (controlMode === "keyboard") {
      if (!sensorEnabled) {
        setStatus("Aktifkan Kamera & Mic terlebih dahulu untuk masuk Mode Sensor.", true);
        return;
      }
      controlMode = "sensor";
    } else {
      controlMode = "keyboard";
    }
    updateModeUI();
  });

  btnMute.addEventListener("click", (e) => {
    e.currentTarget.blur();
    AudioCtrl.init(Capture.getStream()).catch(() => {});
    const nextMuted = !AudioCtrl.muted;
    AudioCtrl.setMuted(nextMuted);
    btnMute.textContent = nextMuted ? "Mesin: OFF" : "Mesin: ON";
  });

  sensitivityInput.addEventListener("input", () => {
    AudioCtrl.setSensitivity(sensitivityInput.value);
  });

  window.addEventListener("keydown", (e) => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) {
      return;
    }
    keys[e.key] = true;
    if (e.key === " " || e.key === "ArrowUp") {
      if (Track.state === "idle") startGame();
      e.preventDefault();
    } else if (e.key === "r" || e.key === "R") {
      if (Track.state === "gameover" || Track.state === "finished") startGame();
      e.preventDefault();
    } else if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
    }
  });

  window.addEventListener("keyup", (e) => {
    keys[e.key] = false;
  });

  /** Baca input kontrol dari keyboard (cadangan). */
  function readKeyboardInputs() {
    let steer = 0;
    if (keys["ArrowLeft"]) steer -= 1;
    if (keys["ArrowRight"]) steer += 1;

    let throttle = 0;
    if (keys["ArrowUp"]) throttle = 1;
    if (keys["ArrowDown"]) throttle = 0;

    return { steer, throttle };
  }

  let lastTime = performance.now();
  let fps = 60;
  let uiTick = 0;

  updateModeUI();

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (dt > 0) fps = fps * 0.9 + (1 / dt) * 0.1;

    const speedRatio = Track.speed / 130;
    let pose = { detected: false, steer: 0, rollDeg: 0, latencyMs: 0 };
    let audioState = { throttle: 0, rms: 0 };

    if (sensorEnabled) {
      pose = Landmark.update(videoEl);
      audioState = AudioCtrl.update(speedRatio);
      Landmark.renderPiP(pipCanvas, videoEl, audioState.throttle);
    }

    const inputs = controlMode === "sensor" && sensorEnabled
      ? { steer: pose.steer, throttle: audioState.throttle }
      : readKeyboardInputs();

    if (AudioCtrl.initialized && (!sensorEnabled || controlMode !== "sensor")) {
      AudioCtrl.updateEngineSynth(Math.max(speedRatio, inputs.throttle));
    }

    const prevState = Track.state;
    Track.update(dt, inputs);
    const nextState = Track.state;

    if (prevState === "playing" && nextState !== "playing") {
      AudioCtrl.setPlaying(false);
      if (nextState === "gameover") AudioCtrl.playCrash();
      if (nextState === "finished") AudioCtrl.playFinish();
    } else {
      AudioCtrl.setPlaying(nextState === "playing");
    }

    Track.draw(ctx);
    Track.drawHUD(ctx, fps, sensorEnabled ? pose.latencyMs : null);
    const overlayHint = controlMode === "sensor"
      ? "Tekan SPASI atau klik Mulai Game"
      : "Tekan SPASI / ↑ untuk mulai";
    Track.drawOverlay(ctx, overlayHint);

    if (Recorder.isRecording) {
      Recorder.captureFrame(canvas, pipCanvas, PIP_RECT);
    }

    uiTick++;
    if (uiTick % 4 === 0) {
      const displayRoll = sensorEnabled ? pose.rollDeg : inputs.steer * 25;
      const displayGas = Math.round(inputs.throttle * 100);
      valRoll.textContent = `${displayRoll.toFixed(1)}°`;
      valGas.textContent = `${displayGas}%`;
      valFps.textContent = String(Math.round(fps));
      valLat.textContent = sensorEnabled && pose.latencyMs > 0
        ? `${Math.round(pose.latencyMs)} ms`
        : "- ms";
      barGas.style.width = `${displayGas}%`;

      if (Recorder.isRecording) {
        btnRecord.textContent = `Stop Rekam ● ${formatDuration(Recorder.getElapsedMs())}`;
      }
    }

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
