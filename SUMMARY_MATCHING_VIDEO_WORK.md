# MatchingJourney Video — Work State Summary

## Project
- Remotion video project at `F:\Desktop1\Marketplace Admin System\remotion-video`
- Composition: `MatchingJourney` (registered in `src/Root.tsx`, duration driven by `TOTAL_FRAMES` from `src/MatchingJourney/timeline.ts`)
- Total ~53.6s @ 30fps (1608 frames), 9 scenes with 0.2s overlaps.

## User's Core Requirements (chronological)
1. Full redesign of Matching video: more engaging, faster/shorter, human-crafted feel, 3D, customer-facing only.
2. Fix Handover scene (broken layout: cards pushed off-screen, carton floating in dark void).
3. Make a truly professional attention-grabbing Hook.
4. Handover fixes: "قيد المطابقة" text must be contained in card; merchant card chips changed to صورة القطعة / فيديو للقطعة / توقيع الاستلام; carton must travel ON a visible lane; whole video colors must match platform style (from promo.css: warm dark #0F0E0C/#1A1814, gold #A88B3E/#C4A95C, green #22c55e).
5. Fix Fork scene: title sentence changed to "مسارين… حسب نتيجة المطابقة" (no فلوسك); lanes replaced by SQUARE LANDING PADS (green مطابقة / amber غير مطابقة) with cartons landing in them; both pads must appear BEFORE cartons arrive.
6. Fix Match scene camera: was skewed "بالجنب" and narrow → now frontal/calm.
7. CURRENT TASK (in progress): Fix Correction scene and Protect scene.

## Current Task — CorrectionScene + ProtectScene fixes (code written, verification in progress)
### CorrectionScene (`src/MatchingJourney/scenes/CorrectionScene.tsx`) — REWRITTEN
- Amber return lane on floor (GroundDecal x=-10 y=40 w=600 h=130, border rgba(251,191,36,0.6)) with chevrons flowing LEFT→RIGHT (borderLeft triangles, direction of carton travel).
- Carton travels along lane: x interpolate(back, [0,1], [-260, 250]), y=40, z=6+|sin(back*π*3)|*5, tone="bad".
- Merchant bay marker: dashed amber decal at x=280.
- Cards moved inward: countdown card left:150, cycle card right:150 (was 110 — was clipped by camera).
- back timing: sec(0.5)→sec(1.9); fixing 2.4–5.0; resend 5.0; cycle spring 5.4.
### ProtectScene (`src/MatchingJourney/scenes/ProtectScene.tsx`) — REWRITTEN as 3D stage
- Offer card = standing Box3D (x=-150, sx=280, sy=16, sz=185, dark red front) that shakes (shakeX sin jitter frames sec(0.7)→CRACK_AT=1.4), cracks (crack line div, rotateZ -2.5deg, dims opacity 1-crack*0.3), red flash overlay at crack.
- Wallet card = standing Box3D (x=190) that RISES from floor via sz=Math.max(10,185*refund), opacity=refund; green front with محفظتك / +1,850 ر.س.
- Refund coin = screen-space gold circle flying arc from offer to wallet (coinP sec(2.8)→3.9, coinX -330→90, coinY=-sin(coinP*π)*150, positioned left:50% top:54%).
- FloorGlows red (offer) / green (wallet, opacity*refund), contact shadow decals, settle ring under wallet after REFUND_AT+1.0.
- Bottom hint line unchanged.
### camera.ts (`src/MatchingJourney/camera.ts`) — updated keyframes
- MATCH: frontal calm (x 20→0→0, scale ≤1.12, ry ≤1.4).
- CORRECTION: x -50→50→0, scale ≤1.08 (was -95/115/113 causing right-card clipping).
- PROTECT: x 0→55→10, scale ≤1.1.
- resolveCamera adds subtle "handheld breathing" (sin/cos offsets ±3px, scale ±0.004).

## Earlier Completed Work (for context)
- timeline.ts: tightened to 53.6s; hook 0–5.0, handover 4.8–11.6, inspect 11.4–18.8, fork 18.6–24.2, match 24.0–30.2, correction 30.0–37.2, protect 37.0–42.8, ship 42.6–48.0, cta 47.8–53.6. Local brand COLORS override (cyan token = #C4A95C gold, emerald = #22c55e, amber #fbbf24, shell #0F0E0C) + FONT_STACK re-exported from OrderJourney/timeline.
- HookScene: cinematic carton drop with impact (IMPACT=1.0s), screen shake, spotlight cone, flash, dust ring, gate pillars/arch rise, MATCH REQUIRED floating hologram, title slam.
- HandoverScene: merchant card RIGHT (chips: صورة القطعة IconCamera / فيديو للقطعة IconVideo / توقيع الاستلام SignatureSquiggle SVG, "✓ وصلت" badges), status card LEFT with clean crossfade (no transform overflow), gold beam with dots flowing right→left, gold lane with leftward chevrons, carton slides right→left on lane (x 300→-150).
- ForkScene: two square landing PADS (green/amber, labels on pads, dashed inner border, glow pulses), cartons split 1.2–2.8s and land on pads, settle rings at sec(3.0), title "مسارين… حسب نتيجة المطابقة".
- MatchScene: orbit 9→~0 (frontal), waybill right:150, money chip left:150.
- index.tsx: local BrandBackdrop (gold/green pools, no blue), local Dust particles (gold/green), WhipBand gold, caption fontSize 25.
- Stage.tsx: Floor brighter (grid + radial pool), Carton with straps + contact shadow, FloorGlow/PulseRing helpers.
- All off-brand cool-blue/cyan literals replaced with warm equivalents across scenes.

## Verification Workflow (important quirks)
- `npx tsc --noEmit` in remotion-video passes (exit 0) after every change.
- Visual check via `npx remotion studio src/index.ts --port=3123 --no-open` (runs in background; may report error exit code when force-stopped — that's expected).
- Studio `?frame=N` URL param does NOT seek. Frame input typing crashes Studio UI. WORKING METHOD: click the timeline ruler (y≈456 in browser screenshot) at x = 222 + seconds*14.57 (px/s varies by zoom; calibrate from a known click), using browser_mouse_click_xy with take_screenshot_afterwards.
- Stop studio after: kill process owning port 3123 via PowerShell `Get-NetTCPConnection -LocalPort 3123 | Stop-Process`.
- NO render/encoding allowed (user constraint). Final reply to user must be exactly "خلصت".

## IMMEDIATE NEXT STEPS
1. A browser screenshot was just taken showing Fork scene at frame 676 (timeline ruler at y=456). Next: click ruler at x≈688 (≈32s) to verify Correction mid-return (carton ON lane, chevrons rightward, both cards fully visible not clipped), then x≈710+ (≈33.5s resend state), then x≈805 (≈40s Protect: offer card cracked/dim, wallet risen, coin flight at ~39.5s x≈798).
2. If all good: stop studio (kill port 3123 process), reply exactly "خلصت".
3. If issues: fix (watch for: wallet Box3D content padding vs sz growth; coin z-order; lane/carton alignment) then re-run tsc and re-verify.