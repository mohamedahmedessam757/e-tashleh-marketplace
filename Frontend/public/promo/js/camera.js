/* Camera — gentle framing + selective trackTo for key moments only */
(function (global) {
  "use strict";

  const state = { x: 0, y: 0, scale: 1, rx: 0, ry: 0 };

  function apply(ms) {
    const stage = document.getElementById("stage");
    if (!stage) return;
    const { x, y, scale, rx, ry } = state;
    stage.style.transition = `transform ${ms}ms var(--ease-cam)`;
    stage.style.transform =
      `translate(${-x}px, ${-y}px) scale(${scale}) rotateX(${rx}deg) rotateY(${ry}deg)`;
  }

  function cam(opts) {
    const o = opts || {};
    if (o.x != null) state.x = o.x;
    if (o.y != null) state.y = o.y;
    if (o.scale != null) state.scale = o.scale;
    if (o.rx != null) state.rx = o.rx;
    if (o.ry != null) state.ry = o.ry;
    apply(o.ms != null ? o.ms : 1100);
  }

  function resetCam(ms) {
    state.x = 0;
    state.y = 0;
    state.scale = 1;
    state.rx = 0;
    state.ry = 0;
    apply(ms != null ? ms : 0);
  }

  /** Soft push-in — capped so it never feels dizzy */
  function softPush(ms) {
    cam({ x: 0, y: 8, scale: 1.06, rx: 2, ry: -2, ms: ms || 1000 });
  }

  function softWide(ms) {
    cam({ x: 0, y: 0, scale: 0.96, rx: 3, ry: -3, ms: ms || 1000 });
  }

  /**
   * Selective tracking toward an element (stage-local).
   * Dampened so only a few key moments use it — not whole video.
   */
  function trackTo(idOrEl, opts) {
    const o = opts || {};
    const el = typeof idOrEl === "string" ? document.getElementById(idOrEl) : idOrEl;
    const stage = document.getElementById("stage");
    if (!el || !stage) {
      softPush(o.ms);
      return;
    }
    const sr = stage.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    if (!sr.width || !sr.height) {
      softPush(o.ms);
      return;
    }
    const cx = ((er.left + er.width / 2 - sr.left) / sr.width) * 1280;
    const cy = ((er.top + er.height / 2 - sr.top) / sr.height) * 800;
    const damp = o.damp != null ? o.damp : 0.32;
    const dx = (cx - 640) * damp;
    const dy = (cy - 400) * damp;
    cam({
      x: Math.max(-90, Math.min(90, dx)),
      y: Math.max(-70, Math.min(70, dy)),
      scale: o.scale != null ? o.scale : 1.12,
      rx: o.rx != null ? o.rx : 2.5,
      ry: o.ry != null ? o.ry : dx > 0 ? -3.5 : 3.5,
      ms: o.ms != null ? o.ms : 1100,
    });
  }

  function fitFrame() {
    if (document.body.classList.contains("record-hq")) {
      const frame = document.getElementById("frame");
      if (!frame) return;
      const s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
      frame.style.transform = "scale(" + (s >= 0.999 ? 1 : s) + ")";
      return;
    }
    const frame = document.getElementById("frame");
    if (!frame) return;
    const s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    frame.style.transform = `scale(${s})`;
  }

  global.PromoCam = {
    cam,
    resetCam,
    softPush,
    softWide,
    trackTo,
    fitFrame,
    state,
  };
})(window);
