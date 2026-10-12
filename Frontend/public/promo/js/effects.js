/* Effects — clicks target real elements */
(function (global) {
  "use strict";

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (id) => document.getElementById(id);

  let captionToken = 0;
  let progRaf = 0;
  let progStart = 0;
  /** ~72s — room for zigzag + morph + car map */
  const TOTAL_MS = 72000;

  async function typeInto(el, text, speed) {
    if (!el) return;
    el.textContent = "";
    for (let i = 0; i < text.length; i++) {
      el.textContent += text.charAt(i);
      await sleep(speed || 36);
    }
  }

  /** Stage-local coords of element center (stage is 1280×800 with fixed margins) */
  function centerInStage(el) {
    const stage = $("stage");
    if (!el || !stage) return { x: 640, y: 400 };
    const sr = stage.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    const scaleX = 1280 / sr.width;
    const scaleY = 800 / sr.height;
    return {
      x: (er.left + er.width / 2 - sr.left) * scaleX,
      y: (er.top + er.height / 2 - sr.top) * scaleY,
    };
  }

  async function clickElement(id) {
    const el = $(id);
    const cursor = $("cursor");
    const ripple = $("ripple");
    if (!cursor || !ripple || !el) return;
    const { x, y } = centerInStage(el);
    const cx = x - 4;
    const cy = y - 2;
    cursor.style.transition = "transform 0.38s var(--ease-out), opacity 0.2s";
    cursor.style.opacity = "1";
    cursor.style.transform = `translate(${cx}px, ${cy}px)`;
    await sleep(380);
    cursor.style.transition = "transform 0.08s ease-out";
    cursor.style.transform = `translate(${cx}px, ${cy}px) scale(0.86)`;
    await sleep(70);
    cursor.style.transform = `translate(${cx}px, ${cy}px) scale(1)`;
    ripple.classList.remove("animate");
    void ripple.offsetWidth;
    ripple.classList.add("animate");
    cursor.style.transition = "transform 0.38s var(--ease-out), opacity 0.2s";
  }

  function hideCursor() {
    const c = $("cursor");
    if (!c) return;
    c.style.opacity = "0";
    c.style.transform = "translate(1100px, 700px)";
  }

  function wipe() {
    const w = $("wipe");
    if (!w) return;
    w.classList.remove("go");
    void w.offsetWidth;
    w.classList.add("go");
  }

  function flash() {
    const f = $("fxFlash");
    if (!f) return;
    f.classList.remove("go");
    void f.offsetWidth;
    f.classList.add("go");
  }

  function blurFX() {
    const b = $("fxBlur");
    if (!b) return;
    b.classList.remove("go");
    void b.offsetWidth;
    b.classList.add("go");
  }

  function scanFX() {
    const s = $("fxScan");
    if (!s) return;
    s.classList.remove("go");
    void s.offsetWidth;
    s.classList.add("go");
  }

  /** Prep SVG path dash from real length (fixes wrong “always drawn” lines) */
  function prepDraw(el) {
    if (!el || typeof el.getTotalLength !== "function") return 0;
    const len = Math.ceil(el.getTotalLength()) + 4;
    el.style.transition = "none";
    el.style.strokeDasharray = String(len);
    el.style.strokeDashoffset = String(len);
    el.classList.remove("drawn");
    void el.getBoundingClientRect();
    return len;
  }

  function drawPath(id, durationMs) {
    const el = $(id);
    if (!el) return;
    const len = prepDraw(el);
    if (!len) return;
    const ms = durationMs || 2600;
    requestAnimationFrame(() => {
      el.style.transition = `stroke-dashoffset ${ms}ms var(--ease-out)`;
      el.classList.add("drawn");
      el.style.strokeDashoffset = "0";
    });
  }

  function clearDraw(id) {
    const el = $(id);
    if (!el) return;
    el.classList.remove("drawn");
    el.style.transition = "none";
    el.style.strokeDasharray = "";
    el.style.strokeDashoffset = "";
  }

  async function showCaption(text, hold) {
    const el = $("caption");
    if (!el) return;
    const token = ++captionToken;
    el.classList.remove("show", "hide");
    el.textContent = text;
    void el.offsetWidth;
    el.classList.add("show");
    await sleep(hold || 2000);
    if (token !== captionToken) return;
    el.classList.add("hide");
    el.classList.remove("show");
  }

  function hideCaption() {
    captionToken++;
    const el = $("caption");
    if (!el) return;
    el.classList.remove("show");
    el.classList.add("hide");
  }

  function startProgress() {
    const prog = $("prog");
    if (!prog) return;
    progStart = performance.now();
    cancelAnimationFrame(progRaf);
    const tick = (now) => {
      const p = Math.min(1, (now - progStart) / TOTAL_MS);
      prog.style.width = (p * 100).toFixed(2) + "%";
      if (p < 1) progRaf = requestAnimationFrame(tick);
    };
    progRaf = requestAnimationFrame(tick);
  }

  function stopProgress(fill) {
    cancelAnimationFrame(progRaf);
    const prog = $("prog");
    if (prog && fill) prog.style.width = "100%";
  }

  function showPanel(id) {
    [
      "panelWizard",
      "panelCollect",
      "panelOffers",
      "panelPay",
      "panelShip",
      "panelDone",
      "panelCta",
    ].forEach((pid) => {
      const el = $(pid);
      if (!el) return;
      if (pid === id) {
        el.classList.remove("hide");
        el.classList.add("show");
      } else if (el.classList.contains("show")) {
        el.classList.remove("show");
        el.classList.add("hide");
      } else {
        el.classList.remove("show", "hide");
      }
    });
  }

  global.PromoFX = {
    sleep,
    $,
    typeInto,
    clickElement,
    hideCursor,
    wipe,
    flash,
    blurFX,
    scanFX,
    prepDraw,
    drawPath,
    clearDraw,
    showCaption,
    hideCaption,
    startProgress,
    stopProgress,
    showPanel,
    TOTAL_MS,
  };
})(window);
