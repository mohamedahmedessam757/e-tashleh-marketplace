/** E-Tashleh Customer Registration promo — landscape, Arabic RTL. */
export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const STAGE_WIDTH = 1280;
export const STAGE_HEIGHT = 800;

export const sec = (s: number) => Math.round(s * FPS);

export const COLORS = {
  shell: "#0F0E0C",
  panel: "#1A1814",
  drawer: "#13110E",
  card: "#151310",
  gold: "#A88B3E",
  gold400: "#C4A95C",
  gold500: "#A88B3E",
  gold600: "#866D2D",
  goldGlow: "rgba(168,139,62,0.4)",
  text: "#FFFFFF",
  softText: "rgba(255,255,255,0.8)",
  muted: "rgba(255,255,255,0.55)",
  ok: "#4ade80",
  border: "rgba(255,255,255,0.1)",
  green: "#22c55e",
} as const;

export const SCENES = {
  hook: { from: sec(0), duration: sec(4) },
  roleSelect: { from: sec(4), duration: sec(5.5) },
  shippingNotice: { from: sec(9.5), duration: sec(4.5) },
  howWeWork: { from: sec(14), duration: sec(5) },
  loginEntry: { from: sec(19), duration: sec(6) },
  registerForm: { from: sec(25), duration: sec(11.5) },
  otpMethod: { from: sec(36.5), duration: sec(6) },
  otpVerify: { from: sec(42.5), duration: sec(7) },
  welcome: { from: sec(49.5), duration: sec(4) },
  cta: { from: sec(53.5), duration: sec(4.5) },
} as const;

export const TOTAL_FRAMES = sec(58);

export { FONT_FAMILY as FONT_STACK } from "../CustomerJourney/fonts";

export const CAPTIONS = [
  { from: SCENES.hook.from + sec(0.3), duration: sec(3.2), text: "مرحباً بك في إي تشليح" },
  { from: SCENES.roleSelect.from + sec(0.4), duration: sec(4.5), text: "من الصفحة الرئيسية، اختر طلبات القطع للعملاء" },
  { from: SCENES.shippingNotice.from + sec(0.4), duration: sec(3.8), text: "راجع القطع المحظورة للشحن ثم اضغط فهمت، متابعة" },
  { from: SCENES.howWeWork.from + sec(0.4), duration: sec(3.8), text: "تعرّف على طريقة عملنا ثم انتقل للطلب" },
  { from: SCENES.loginEntry.from + sec(0.4), duration: sec(5), text: "من صفحة الدخول، اضغط سجل الآن" },
  { from: SCENES.registerForm.from + sec(0.4), duration: sec(10.2), text: "أدخل بياناتك ووافق على الشروط" },
  { from: SCENES.otpMethod.from + sec(0.4), duration: sec(5), text: "اختر طريقة استلام رمز التحقق" },
  { from: SCENES.otpVerify.from + sec(0.4), duration: sec(6), text: "أدخل الرمز المرسل إليك" },
  { from: SCENES.welcome.from + sec(0.3), duration: sec(3.2), text: "تم! أنت جاهز للطلب" },
  { from: SCENES.cta.from + sec(0.4), duration: sec(3.5), text: "ابدأ على e-tashleh.net" },
] as const;

export const VO_MARKERS = [
  { time: "0:00", scene: "hook", text: "مرحباً بك في إي تشليح" },
  { time: "0:04", scene: "roleSelect", text: "من الصفحة الرئيسية، اختر طلبات القطع للعملاء" },
  { time: "0:09.5", scene: "shippingNotice", text: "راجع القطع المحظورة للشحن ثم اضغط فهمت، متابعة" },
  { time: "0:14", scene: "howWeWork", text: "تعرّف على طريقة عملنا ثم انتقل للطلب" },
  { time: "0:19", scene: "loginEntry", text: "من صفحة الدخول، اضغط سجل الآن" },
  { time: "0:25", scene: "registerForm", text: "أدخل بياناتك ووافق على الشروط" },
  { time: "0:36.5", scene: "otpMethod", text: "اختر طريقة استلام رمز التحقق" },
  { time: "0:42.5", scene: "otpVerify", text: "أدخل الرمز المرسل إليك" },
  { time: "0:49.5", scene: "welcome", text: "تم! أنت جاهز للطلب" },
  { time: "0:53.5", scene: "cta", text: "ابدأ على e-tashleh.net" },
] as const;
