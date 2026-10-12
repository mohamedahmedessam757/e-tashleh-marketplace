/* Director — slower, clearer ~48s journey; gentle camera; accurate clicks */
(function () {
  "use strict";

  const FX = window.PromoFX;
  const Cam = window.PromoCam;
  const Reset = window.PromoReset;
  if (!FX || !Cam || !Reset) {
    console.error("[promo] modules missing");
    return;
  }

  const {
    sleep,
    $,
    typeInto,
    clickElement,
    hideCursor,
    wipe,
    flash,
    blurFX,
    scanFX,
    drawPath,
    showCaption,
    hideCaption,
    startProgress,
    stopProgress,
    showPanel,
  } = FX;

  let running = false;
  let generation = 0;
  let booted = false;

  function lightZig(i) {
    for (let n = 1; n <= 5; n++) {
      const el = $("zn" + n);
      if (!el) continue;
      el.classList.remove("on", "done");
      if (n < i) el.classList.add("done");
      if (n === i) el.classList.add("on");
    }
  }

  /** Animate car along SVG path — nose follows travel direction */
  function driveCar(durationMs) {
    return new Promise((resolve) => {
      const path = $("roadDrive");
      const car = $("carGroup");
      if (!path || !car) {
        resolve();
        return;
      }
      const len = path.getTotalLength();
      car.setAttribute("opacity", "1");
      const t0 = performance.now();
      const headingAt = (t) => {
        const clamped = Math.max(0, Math.min(1, t));
        const here = len * clamped;
        // Sample forward along the path so nose always points toward destination
        const look = Math.max(6, len * 0.015);
        const a = Math.min(len, Math.max(0, here));
        const b = Math.min(len, a + look);
        // Near the end, lock heading from the last solid segment (avoids atan2(0,0))
        if (clamped >= 0.97) {
          const pA = path.getPointAtLength(Math.max(0, len * 0.9));
          const pB = path.getPointAtLength(len);
          return {
            pt: path.getPointAtLength(len),
            ang: (Math.atan2(pB.y - pA.y, pB.x - pA.x) * 180) / Math.PI,
          };
        }
        const pt = path.getPointAtLength(a);
        const pt2 = path.getPointAtLength(b);
        return {
          pt,
          ang: (Math.atan2(pt2.y - pt.y, pt2.x - pt.x) * 180) / Math.PI,
        };
      };
      const tick = (now) => {
        const p = Math.min(1, (now - t0) / durationMs);
        const ease = 1 - Math.pow(1 - p, 2.4);
        const { pt, ang } = headingAt(ease);
        // Car artwork faces +X; rotate to travel heading
        car.setAttribute("transform", `translate(${pt.x}, ${pt.y}) rotate(${ang})`);
        if (p < 1) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
  }

  async function runPromo() {
    if (running) return;
    running = true;
    const gen = ++generation;
    const alive = () => gen === generation;

    Reset.softReset();
    startProgress();

    try {
      // ===== 0 · Logo (~0–3.5s) =====
      Cam.resetCam(0);
      Cam.cam({ scale: 1.04, ms: 0 });
      $("logoOpen").classList.add("show");
      await sleep(200);
      Cam.cam({ scale: 1, ms: 1000 });
      $("logoHero").classList.add("show");
      await sleep(450);
      $("logoTitle").classList.add("show");
      await sleep(400);
      $("logoSub").classList.add("show");
      await sleep(2000);
      if (!alive()) return;

      // ===== 1 · Create order (~3.5–12s) =====
      hideCaption();
      wipe();
      flash();
      $("logoOpen").classList.remove("show");
      $("logoOpen").classList.add("hide");
      await sleep(350);

      Cam.softWide(1000);
      $("appShell").classList.add("show");
      showPanel("panelWizard");
      showCaption("1 · Create your parts request", 2400);

      await sleep(600);
      // Neutral framing while typing — no tracking yet
      Cam.resetCam(900);

      $("inMake").classList.add("focus");
      $("makeCaret").classList.add("on");
      await typeInto($("makeVal"), "Toyota", 40);
      $("makeCaret").classList.remove("on");
      $("inMake").classList.remove("focus");
      await sleep(200);

      $("inModel").classList.add("focus");
      $("modelCaret").classList.add("on");
      await typeInto($("modelVal"), "Camry", 42);
      $("modelCaret").classList.remove("on");
      $("inModel").classList.remove("focus");
      await sleep(250);

      $("sn1").classList.remove("active");
      $("sn1").classList.add("done");
      $("sn1").innerHTML = '✓<span class="lbl">Vehicle</span>';
      $("sn2").classList.add("active");
      $("seg1").classList.add("on");
      $("wizHeading").textContent = "Part Details";
      $("wizHint").textContent = "Describe the spare part you need.";
      $("partLabel").innerHTML = 'Part Name <span class="req">*</span>';
      await sleep(300);

      $("inPart").classList.add("focus");
      $("partCaret").classList.add("on");
      await typeInto($("partVal"), "Automatic Gearbox", 34);
      $("partCaret").classList.remove("on");
      $("inPart").classList.remove("focus");
      await sleep(250);

      $("sn2").classList.remove("active");
      $("sn2").classList.add("done");
      $("sn2").innerHTML = '✓<span class="lbl">Part</span>';
      $("sn3").classList.add("active");
      $("seg2").classList.add("on");
      $("nextBtn").classList.add("ready");
      await sleep(350);

      // Track into Confirm button only
      Cam.trackTo("nextBtn", { scale: 1.14, ms: 850, damp: 0.4 });
      await sleep(220);
      await clickElement("nextBtn");
      if (!alive()) return;
      $("nextBtn").classList.add("hit");
      await sleep(280);
      hideCursor();
      await sleep(400);

      // ===== 2 · Collecting + big clock (~12–18s) =====
      hideCaption();
      wipe();
      flash();
      await sleep(300);
      Cam.resetCam(900);
      showPanel("panelCollect");
      showCaption("2 · Merchants submit competing offers", 2600);

      await sleep(500);
      Cam.trackTo("cdVal", { scale: 1.16, ms: 1100, damp: 0.28, rx: 1 });
      const ticks = ["23:41:08", "18:22:55", "09:14:33", "02:05:11", "00:00:04"];
      for (const t of ticks) {
        if (!alive()) return;
        $("cdVal").textContent = t;
        await sleep(700);
      }
      await sleep(400);

      // ===== 3 · Offers (~18–28s) =====
      hideCaption();
      wipe();
      flash();
      await sleep(280);
      Cam.softWide(900);
      showPanel("panelOffers");
      $("liveBadge").innerHTML = '<span class="dot"></span> Awaiting Your Selection';
      showCaption("3 · Compare price, condition & warranty", 2600);

      await sleep(450);
      $("of1").classList.add("in");
      await sleep(450);
      $("of2").classList.add("in");
      await sleep(450);
      $("of3").classList.add("in");
      await sleep(700);

      // Tick selection deadline
      const selTicks = ["23:58:40", "23:58:38", "23:58:35"];
      for (const t of selTicks) {
        if (!alive()) return;
        $("selCd").textContent = t;
        await sleep(400);
      }

      $("of2").classList.add("best");
      Cam.trackTo("of2", { scale: 1.15, ms: 900, damp: 0.38 });
      await sleep(700);

      await clickElement("acceptBest");
      if (!alive()) return;
      $("acceptBest").classList.add("hit");
      await sleep(280);
      hideCursor();
      await sleep(500);

      // ===== 4 · Pay (~28–36s) =====
      hideCaption();
      wipe();
      await sleep(280);
      Cam.resetCam(900);
      showPanel("panelPay");
      showCaption("4 · Pay securely — escrow holds your money", 2800);

      await sleep(700);
      $("escrowBar").classList.add("show");
      $("payBtn").classList.add("ready");
      await sleep(600);

      Cam.trackTo("payBtn", { scale: 1.14, ms: 850, damp: 0.42 });
      await sleep(220);
      await clickElement("payBtn");
      if (!alive()) return;
      $("payBtn").classList.add("hit");
      $("escrowBar").classList.add("locked");
      $("escrowTxt").textContent = "Payment secured in escrow";
      await sleep(280);
      hideCursor();
      await sleep(700);

      // ===== 5 · Zigzag path then 2.5D car map =====
      hideCaption();
      wipe();
      flash();
      scanFX();
      await sleep(320);
      Cam.softWide(1000);
      showPanel("panelShip");
      $("journeyA").classList.add("show");
      showCaption("5 · Order moves through every checkpoint", 2800);

      await sleep(500);
      Cam.trackTo("journeyA", { scale: 1.1, ms: 1100, damp: 0.22, rx: 3 });
      drawPath("zigDraw", 2800);
      for (let i = 0; i < 5; i++) {
        if (!alive()) return;
        await sleep(i === 0 ? 520 : 620);
        lightZig(i + 1);
      }
      await sleep(1000);

      // Cinematic morph → live map
      hideCaption();
      flash();
      blurFX();
      $("sceneMorph").classList.add("go");
      await sleep(1100);
      $("journeyA").classList.add("hide");
      $("journeyA").classList.remove("show");
      await sleep(450);
      $("sceneMorph").classList.remove("go");

      Cam.resetCam(700);
      scanFX();
      $("journeyB").classList.add("show");
      showCaption("6 · Live route — your part is on the way", 2800);

      await sleep(500);
      $("locHub").classList.add("show");
      await sleep(350);
      drawPath("roadGlow", 3200);
      drawPath("roadDrive", 3200);
      await sleep(400);
      $("locKsa").classList.add("show");
      await sleep(300);

      Cam.trackTo("map3d", { scale: 1.12, ms: 1200, damp: 0.2, rx: 4, ry: -2 });
      const drivePromise = driveCar(3800);
      await sleep(1100);
      $("locDoor").classList.add("show");
      await drivePromise;
      $("etaVal").textContent = "Delivered";
      flash();
      await sleep(1200);

      // ===== 6 · Done =====
      hideCaption();
      wipe();
      flash();
      await sleep(250);
      Cam.cam({ x: 0, y: 0, scale: 1.04, rx: 0, ry: 0, ms: 800 });
      showPanel("panelDone");
      $("checkCircle").classList.add("show");
      showCaption("7 · Received. Escrow released. Protected.", 2200);
      await sleep(2400);

      // ===== 7 · CTA =====
      hideCaption();
      wipe();
      await sleep(220);
      Cam.resetCam(700);
      showPanel("panelCta");
      await sleep(350);
      $("ctaBtn").classList.add("show");
      showCaption("Start on e-tashleh.net", 1600);
      await sleep(2200);

      stopProgress(true);
      await sleep(300);
    } catch (err) {
      console.error("[promo]", err);
      window.__promoError = String(err && err.stack || err);
    } finally {
      running = false;
      if (alive() && !window.__promoNoLoop) {
        setTimeout(() => {
          if (gen === generation && !window.__promoNoLoop) runPromo();
        }, 400);
      }
    }
  }

  function boot() {
    if (booted) return;
    booted = true;
    Cam.fitFrame();
    window.addEventListener("resize", Cam.fitFrame);
    setTimeout(() => {
      runPromo().catch((err) => {
        console.error("[promo]", err);
        window.__promoError = String(err && err.stack || err);
        running = false;
      });
    }, 300);
  }

  window.__restartPromo = () => {
    generation++;
    running = false;
    runPromo();
  };

  window.__stopPromo = () => {
    generation++;
    running = false;
  };

  if (document.readyState === "complete" || document.readyState === "interactive") boot();
  else window.addEventListener("load", boot, { once: true });
})();
