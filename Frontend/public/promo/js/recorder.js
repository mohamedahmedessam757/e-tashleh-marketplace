/* High-quality 60fps promo recorder
   - Fullscreen 1920×1080 layout (sharp pixels)
   - Window/Screen share (tab capture is often capped at 30fps)
   - Canvas re-encode @ 60fps + high VP9 bitrate
   - Save bar (browsers block auto-download after long async)
*/
(function (global) {
  "use strict";

  const W = 1920;
  const H = 1080;
  const RECORD_PAD_MS = 1800;
  const BITRATE = 48_000_000; // ~48 Mbps — high quality 1080p60

  function totalMs() {
    return (global.PromoFX && global.PromoFX.TOTAL_MS) || 72000;
  }

  function pickMime() {
    const candidates = [
      "video/webm;codecs=vp9",
      "video/webm;codecs=vp8",
      "video/webm",
      "video/mp4;codecs=avc1.640028",
      "video/mp4;codecs=avc1.42E01E",
      "video/mp4",
    ];
    for (const t of candidates) {
      if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t)) {
        return t;
      }
    }
    return "";
  }

  function extFor(mime) {
    return String(mime).indexOf("mp4") !== -1 ? "mp4" : "webm";
  }

  function setStatus(btn, text, busy) {
    if (!btn) return;
    btn.textContent = text;
    btn.classList.toggle("busy", !!busy);
    btn.disabled = !!busy;
  }

  function wait(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  function ensureSaveUi() {
    let bar = document.getElementById("saveBar");
    if (bar) return bar;
    bar = document.createElement("div");
    bar.id = "saveBar";
    bar.className = "save-bar";
    bar.innerHTML =
      '<div class="save-bar-inner">' +
      '<span id="saveBarMsg">Video ready</span>' +
      '<a class="save-bar-btn" id="saveBarBtn" download="e-tashleh-customer-journey.webm">Save video</a>' +
      '<button type="button" class="save-bar-close" id="saveBarClose">Close</button>' +
      "</div>";
    document.body.appendChild(bar);
    document.getElementById("saveBarClose").addEventListener("click", () => {
      bar.classList.remove("show");
      const a = document.getElementById("saveBarBtn");
      if (a && a.dataset.objectUrl) {
        URL.revokeObjectURL(a.dataset.objectUrl);
        delete a.dataset.objectUrl;
      }
    });
    return bar;
  }

  function offerDownload(blob, mime, meta) {
    const ext = extFor(mime);
    const url = URL.createObjectURL(blob);
    const bar = ensureSaveUi();
    const a = document.getElementById("saveBarBtn");
    const msg = document.getElementById("saveBarMsg");
    if (a.dataset.objectUrl) URL.revokeObjectURL(a.dataset.objectUrl);
    a.dataset.objectUrl = url;
    a.href = url;
    a.download = "e-tashleh-customer-journey-1080p60." + ext;
    a.textContent = ext === "mp4" ? "Save MP4 (HQ)" : "Save WebM (HQ 60fps)";
    const mb = Math.max(1, Math.round(blob.size / (1024 * 1024)));
    msg.textContent =
      "Ready · " +
      mb +
      " MB · target 1080p60 · source " +
      (meta && meta.fps ? meta.fps + "fps" : "?") +
      " " +
      (meta && meta.width ? meta.width + "×" + meta.height : "") +
      " — click Save";
    bar.classList.add("show");
  }

  async function enterHqLayout() {
    document.body.classList.add("record-hq", "recording");
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen({ navigationUI: "hide" });
      }
    } catch (_) {
      /* user may deny fullscreen — still continue */
    }
    await wait(120);
    const frame = document.getElementById("frame");
    if (frame) {
      // Prefer crisp 1:1 when the display can fit 1080p; else max fit
      const s = Math.min(window.innerWidth / W, window.innerHeight / H);
      frame.style.transform = "scale(" + (s >= 0.999 ? 1 : s) + ")";
    }
    if (global.PromoCam && global.PromoCam.resetCam) global.PromoCam.resetCam(0);
  }

  async function exitHqLayout() {
    document.body.classList.remove("record-hq", "recording");
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
    } catch (_) {}
    if (global.PromoCam && global.PromoCam.fitFrame) global.PromoCam.fitFrame();
  }

  function drawCover(ctx, video) {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw || !vh) return false;
    // Cover 1920×1080 — crop edges, never letterbox soft blur
    const scale = Math.max(W / vw, H / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    const dx = (W - dw) / 2;
    const dy = (H - dh) / 2;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(video, dx, dy, dw, dh);
    return true;
  }

  async function recordPromo(btn) {
    const mime = pickMime();
    if (!mime) {
      alert("Recording is not supported. Use Chrome or Edge.");
      return;
    }

    alert(
      "High quality 60fps tips:\n\n" +
        "1) After OK, the page goes fullscreen\n" +
        "2) In the share dialog choose “Window” or “Entire screen” (NOT a Chrome Tab — tabs are often locked to 30fps)\n" +
        "3) Select this browser window\n" +
        "4) Wait until the timer ends, then click Save"
    );

    setStatus(btn, "Fullscreen…", true);
    await enterHqLayout();
    setStatus(btn, "Share Window/Screen…", true);

    let displayStream;
    try {
      displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          frameRate: { ideal: 60, max: 60 },
          width: { ideal: W, max: 3840 },
          height: { ideal: H, max: 2160 },
          displaySurface: "monitor",
          cursor: "never",
        },
        audio: false,
        // Do NOT preferCurrentTab — tab capture is commonly capped at 30fps
        preferCurrentTab: false,
        selfBrowserSurface: "include",
        surfaceSwitching: "exclude",
        systemAudio: "exclude",
      });
    } catch (err) {
      await exitHqLayout();
      global.__promoNoLoop = false;
      setStatus(btn, "Download HQ 60fps", false);
      console.warn("[promo-record]", err);
      return;
    }

    const displayTrack = displayStream.getVideoTracks()[0];
    if (displayTrack) {
      if ("contentHint" in displayTrack) displayTrack.contentHint = "motion";
      try {
        await displayTrack.applyConstraints({
          width: { ideal: W, min: 1280 },
          height: { ideal: H, min: 720 },
          frameRate: { ideal: 60, min: 30 },
        });
      } catch (_) {
        /* some surfaces reject strict constraints */
      }
    }

    const settings = displayTrack ? displayTrack.getSettings() : {};
    console.log("[promo-record] source settings", settings);

    // Preview element for the captured surface
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.srcObject = displayStream;
    await video.play();

    // Wait for dimensions
    for (let i = 0; i < 40 && (!video.videoWidth || !video.videoHeight); i++) {
      await wait(50);
    }

    // HQ canvas output @ locked 60fps for MediaRecorder
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d", {
      alpha: false,
      desynchronized: true,
      willReadFrequently: false,
    });
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const canvasStream = canvas.captureStream(60);
    const canvasTrack = canvasStream.getVideoTracks()[0];
    if (canvasTrack && "contentHint" in canvasTrack) canvasTrack.contentHint = "motion";

    const chunks = [];
    let recorder;
    try {
      recorder = new MediaRecorder(canvasStream, {
        mimeType: mime,
        videoBitsPerSecond: BITRATE,
        bitsPerSecond: BITRATE,
      });
    } catch (err) {
      displayStream.getTracks().forEach((t) => t.stop());
      canvasStream.getTracks().forEach((t) => t.stop());
      await exitHqLayout();
      setStatus(btn, "Download HQ 60fps", false);
      alert("Could not start recorder: " + (err && err.message));
      return;
    }

    let stopResolve;
    const stopped = new Promise((resolve) => {
      stopResolve = resolve;
    });
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    recorder.onerror = (e) => console.error("[promo-record]", e);
    recorder.onstop = () => stopResolve && stopResolve();

    let aborted = false;
    displayTrack.addEventListener("ended", () => {
      aborted = true;
    });

    // rAF pump — draw every display frame into 1080p canvas
    let pumping = true;
    let frames = 0;
    const pumpStart = performance.now();
    const pump = () => {
      if (!pumping) return;
      if (drawCover(ctx, video)) frames++;
      requestAnimationFrame(pump);
    };
    requestAnimationFrame(pump);

    global.__promoNoLoop = true;
    setStatus(btn, "Recording HQ 60fps…", true);

    if (typeof global.__stopPromo === "function") global.__stopPromo();
    await wait(200);
    if (typeof global.__restartPromo === "function") global.__restartPromo();
    await wait(350);

    try {
      recorder.start(250);
    } catch (err) {
      pumping = false;
      displayStream.getTracks().forEach((t) => t.stop());
      canvasStream.getTracks().forEach((t) => t.stop());
      await exitHqLayout();
      global.__promoNoLoop = false;
      setStatus(btn, "Download HQ 60fps", false);
      alert("Recorder start failed: " + (err && err.message));
      return;
    }

    const duration = totalMs() + RECORD_PAD_MS;
    const started = performance.now();
    while (!aborted && performance.now() - started < duration) {
      if (recorder.state !== "recording") break;
      const left = Math.max(0, duration - (performance.now() - started));
      const liveFps = Math.round((frames / Math.max(0.001, (performance.now() - pumpStart) / 1000)) * 10) / 10;
      setStatus(
        btn,
        "HQ " + Math.round(liveFps) + "fps · " + Math.ceil(left / 1000) + "s",
        true
      );
      await wait(200);
    }

    pumping = false;
    await wait(50);

    if (recorder.state === "recording") {
      try {
        recorder.requestData();
      } catch (_) {}
      await wait(150);
      try {
        recorder.stop();
      } catch (_) {}
    }
    await Promise.race([stopped, wait(6000)]);
    await wait(200);

    displayStream.getTracks().forEach((t) => {
      try {
        t.stop();
      } catch (_) {}
    });
    canvasStream.getTracks().forEach((t) => {
      try {
        t.stop();
      } catch (_) {}
    });
    try {
      video.srcObject = null;
    } catch (_) {}

    await exitHqLayout();
    global.__promoNoLoop = false;

    const totalSize = chunks.reduce((n, c) => n + c.size, 0);
    const avgFps = Math.round((frames / Math.max(0.001, (performance.now() - pumpStart) / 1000)) * 10) / 10;
    console.log("[promo-record] done", {
      mime,
      chunks: chunks.length,
      bytes: totalSize,
      avgFps,
      source: settings,
    });

    if (!chunks.length || totalSize < 5000) {
      setStatus(btn, "Download HQ 60fps", false);
      alert(
        "No video data captured.\n\nFor 60fps HQ: share Entire Screen or this Window — not a Chrome Tab."
      );
      if (typeof global.__restartPromo === "function") global.__restartPromo();
      return;
    }

    const blobType = (recorder.mimeType || mime).split(";")[0] || "video/webm";
    const blob = new Blob(chunks, { type: blobType });
    offerDownload(blob, blobType, {
      fps: settings.frameRate || avgFps,
      width: settings.width || W,
      height: settings.height || H,
    });

    setStatus(btn, "Ready — click Save", false);
    setTimeout(() => setStatus(btn, "Download HQ 60fps", false), 6000);
    if (typeof global.__restartPromo === "function") {
      setTimeout(() => global.__restartPromo(), 800);
    }
  }

  function bind() {
    const btn = document.getElementById("dlBtn");
    if (!btn) return;
    btn.addEventListener("click", () => {
      recordPromo(btn).catch(async (err) => {
        console.error("[promo-record]", err);
        try {
          await exitHqLayout();
        } catch (_) {}
        global.__promoNoLoop = false;
        setStatus(btn, "Download HQ 60fps", false);
        alert("Recording failed: " + (err && err.message ? err.message : err));
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bind);
  } else {
    bind();
  }

  global.PromoRecorder = { recordPromo, pickMime };
})(window);
