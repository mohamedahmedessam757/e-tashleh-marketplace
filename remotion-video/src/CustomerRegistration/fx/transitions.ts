import { linearTiming, springTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";

/** Preset transition timings for registration promo scene cuts. */
export const goldFade = () => ({
  presentation: fade(),
  timing: linearTiming({ durationInFrames: 18 }),
});

export const slideUp = () => ({
  presentation: slide({ direction: "from-bottom" }),
  timing: springTiming({ config: { damping: 200 }, durationInFrames: 22 }),
});

export const goldWipe = () => ({
  presentation: wipe({ direction: "from-left" }),
  timing: linearTiming({ durationInFrames: 20 }),
});
