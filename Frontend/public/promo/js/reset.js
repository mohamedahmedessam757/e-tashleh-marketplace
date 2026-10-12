/* Soft reset — SVG-safe */
(function (global) {
  "use strict";

  const $ = (id) => document.getElementById(id);

  function setClass(el, base) {
    if (!el) return;
    if (el instanceof SVGElement) el.setAttribute("class", base);
    else el.className = base;
  }

  function softReset() {
    document
      .querySelectorAll(
        ".show, .hide, .active, .done, .in, .best, .ready, .hit, .focus, .on, .animate, .go, .locked, .drawn"
      )
      .forEach((el) => {
        el.classList.remove(
          "show",
          "hide",
          "active",
          "done",
          "in",
          "best",
          "ready",
          "hit",
          "focus",
          "on",
          "animate",
          "go",
          "locked",
          "drawn"
        );
      });

    setClass($("logoOpen"), "logo-open");
    setClass($("logoHero"), "logo-hero");
    setClass($("logoTitle"), "logo-title");
    setClass($("logoSub"), "logo-sub");
    setClass($("appShell"), "app-shell");
    setClass($("panelWizard"), "panel");
    setClass($("panelCollect"), "panel");
    setClass($("panelOffers"), "panel");
    setClass($("panelPay"), "panel");
    setClass($("panelShip"), "panel");
    setClass($("panelDone"), "panel");
    setClass($("panelCta"), "panel");
    setClass($("sn1"), "step-node active");
    setClass($("sn2"), "step-node");
    setClass($("sn3"), "step-node");
    if ($("sn1")) $("sn1").innerHTML = '1<span class="lbl">Vehicle</span>';
    if ($("sn2")) $("sn2").innerHTML = '2<span class="lbl">Part</span>';
    if ($("sn3")) $("sn3").innerHTML = '3<span class="lbl">Review</span>';
    setClass($("of1"), "offer");
    setClass($("of2"), "offer");
    setClass($("of3"), "offer");
    setClass($("acceptBest"), "accept");
    setClass($("nextBtn"), "btn-primary");
    setClass($("payBtn"), "pay-now");
    setClass($("escrowBar"), "escrow-bar");
    setClass($("checkCircle"), "check-circle");
    setClass($("ctaBtn"), "cta-btn");
    setClass($("inMake"), "input");
    setClass($("inModel"), "input");
    setClass($("inPart"), "input");
    setClass($("makeCaret"), "caret");
    setClass($("modelCaret"), "caret");
    setClass($("partCaret"), "caret");
    setClass($("caption"), "caption");
    setClass($("wipe"), "wipe");
    setClass($("fxFlash"), "fx-flash");
    setClass($("fxBlur"), "fx-blur");
    setClass($("fxScan"), "fx-scan");
    setClass($("journeyA"), "journey-a");
    setClass($("journeyB"), "journey-b");
    setClass($("sceneMorph"), "scene-morph");

    ["zn1", "zn2", "zn3", "zn4", "zn5"].forEach((id) => {
      const el = $(id);
      if (el) el.setAttribute("class", "zig-node");
    });
    ["locHub", "locKsa", "locDoor"].forEach((id) => {
      const el = $(id);
      if (el) {
        const t = el.getAttribute("transform") || "";
        el.setAttribute("class", "loc");
        if (t) el.setAttribute("transform", t);
      }
    });

    const zig = $("zigDraw");
    if (zig) {
      zig.setAttribute("class", "zig-draw");
      zig.style.transition = "none";
      zig.style.strokeDasharray = "";
      zig.style.strokeDashoffset = "";
    }
    const rg = $("roadGlow");
    if (rg) {
      rg.setAttribute("class", "road-glow");
      rg.style.transition = "none";
      rg.style.strokeDasharray = "";
      rg.style.strokeDashoffset = "";
    }
    const rd = $("roadDrive");
    if (rd) {
      rd.setAttribute("class", "road-drive");
      rd.style.transition = "none";
      rd.style.strokeDasharray = "";
      rd.style.strokeDashoffset = "";
    }
    const car = $("carGroup");
    if (car) {
      car.setAttribute("class", "car-group");
      car.setAttribute("opacity", "0");
      car.removeAttribute("transform");
    }

    if ($("seg1")) $("seg1").classList.remove("on");
    if ($("seg2")) $("seg2").classList.remove("on");
    if ($("seg1")) $("seg1").style.width = "";
    if ($("seg2")) $("seg2").style.width = "";
    // legacy id guard
    if ($("stepFill")) $("stepFill").style.width = "0%";
    if ($("makeVal")) $("makeVal").textContent = "";
    if ($("modelVal")) $("modelVal").textContent = "";
    if ($("partVal")) $("partVal").textContent = "";
    if ($("cdVal")) $("cdVal").textContent = "23:41:08";
    if ($("selCd")) $("selCd").textContent = "23:58:40";
    if ($("escrowTxt")) $("escrowTxt").textContent = "Funds held until you approve the part";
    if ($("etaVal")) $("etaVal").textContent = "Tomorrow 14:00";
    if ($("wizHeading")) $("wizHeading").textContent = "Vehicle Details";
    if ($("wizHint")) $("wizHint").textContent = "Enter the car you need the part for.";
    if ($("partLabel"))
      $("partLabel").innerHTML = 'Year of Manufacture <span class="req">*</span>';
    if ($("liveBadge"))
      $("liveBadge").innerHTML = '<span class="dot"></span> Collecting Best Offers';
    if ($("caption")) $("caption").textContent = "";
    if ($("prog")) $("prog").style.width = "0%";

    const cursor = $("cursor");
    if (cursor) {
      cursor.style.opacity = "0";
      cursor.style.transform = "translate(1100px, 700px)";
    }

    if (global.PromoCam) global.PromoCam.resetCam(0);
  }

  global.PromoReset = { softReset };
})(window);
