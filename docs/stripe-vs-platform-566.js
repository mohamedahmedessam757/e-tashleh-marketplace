const TX = [
  [1, "8 أكتوبر 15:41", "transfer", -1, 0, -1, "available", "transfer"],
  [2, "8 أكتوبر 15:05", "transfer_refund", 5, 0, 5, "available", "transfer"],
  [3, "8 أكتوبر 08:01", "stripe_fee", -0.2, 0.01, -0.21, "available", "fee"],
  [4, "7 أكتوبر 19:22", "transfer", -5, 0, -5, "available", "transfer"],
  [5, "7 أكتوبر 19:16", "transfer", -5, 0, -5, "available", "transfer"],
  [6, "7 أكتوبر 19:10", "charge", 33.58, 2.43, 31.15, "pending", "pending"],
  [7, "7 أكتوبر 04:21", "payment_refund", -102, 0, -102, "available", "refund528"],
  [8, "4 أكتوبر 15:02", "refund", -106, 0, -106, "available", "refund528"],
  [9, "3 أكتوبر 19:11", "refund", -106, 0, -106, "available", "refund528"],
  [10, "3 أكتوبر 18:58", "refund", -108, 0, -108, "available", "refund528"],
  [11, "3 أكتوبر 18:51", "refund", -106, 0, -106, "available", "refund528"],
  [12, "1 أكتوبر 09:01", "stripe_fee", -2.2, 0.11, -2.31, "available", "fee"],
  [13, "30 سبتمبر 17:34", "charge", 106, 5.39, 100.61, "available", "sep30"],
  [14, "30 سبتمبر 17:29", "charge", 106, 5.39, 100.61, "available", "sep30"],
  [15, "30 سبتمبر 17:28", "charge", 106, 5.39, 100.61, "available", "sep30"],
  [16, "30 سبتمبر 17:27", "charge", 106, 5.39, 100.61, "available", "sep30"],
  [17, "30 سبتمبر 17:26", "charge", 106, 5.39, 100.61, "available", "sep30"],
  [18, "30 سبتمبر 17:25", "charge", 106, 5.39, 100.61, "available", "sep30"],
  [19, "30 سبتمبر 17:17", "charge", 108, 5.47, 102.53, "available", "sep30"],
  [20, "30 سبتمبر 17:17", "charge", 107, 5.43, 101.57, "available", "sep30"],
  [21, "30 سبتمبر 17:16", "charge", 106, 5.39, 100.61, "available", "sep30"],
  [22, "30 سبتمبر 17:15", "charge", 102, 5.23, 96.77, "available", "sep30"],
  [23, "30 سبتمبر 17:10", "payment", 102, 5.23, 96.77, "available", "sep30"],
  [24, "20 سبتمبر 10:10", "refund", -106, 0, -106, "available", "olderRefund"],
  [25, "20 سبتمبر 10:09", "refund", -106, 0, -106, "available", "olderRefund"],
  [26, "20 سبتمبر 10:09", "refund", -106, 0, -106, "available", "olderRefund"],
  [27, "20 سبتمبر 10:08", "refund", -106, 0, -106, "available", "olderRefund"],
  [28, "20 سبتمبر 10:08", "refund", -106, 0, -106, "available", "olderRefund"],
  [29, "20 سبتمبر 10:07", "refund", -106, 0, -106, "available", "olderRefund"],
  [30, "20 سبتمبر 10:07", "refund", -106, 0, -106, "available", "olderRefund"],
  [31, "20 سبتمبر 10:01", "refund", -103, 0, -103, "available", "olderRefund"],
  [32, "20 سبتمبر 10:00", "refund", -103, 0, -103, "available", "olderRefund"],
  [33, "20 سبتمبر 09:57", "refund", -103, 0, -103, "available", "olderRefund"],
  [34, "19 سبتمبر 07:46", "stripe_fee", -0.6, 0.03, -0.63, "available", "fee"],
  [35, "19 سبتمبر 02:27", "charge", 103, 5.27, 97.73, "available", "olderCharge"],
  [36, "19 سبتمبر 02:27", "charge", 103, 5.27, 97.73, "available", "olderCharge"],
  [37, "19 سبتمبر 02:26", "charge", 103, 5.27, 97.73, "available", "olderCharge"],
  [38, "15 سبتمبر 19:14", "refund", -106, 0, -106, "available", "olderRefund"],
  [39, "15 سبتمبر 19:14", "refund", -106, 0, -106, "available", "olderRefund"],
  [40, "13 سبتمبر 08:06", "stripe_fee", -1.8, 0.09, -1.89, "available", "fee"],
  [41, "12 سبتمبر 19:09", "charge", 106, 5.39, 100.61, "available", "olderCharge"],
  [42, "12 سبتمبر 19:09", "charge", 106, 5.39, 100.61, "available", "olderCharge"],
  [43, "12 سبتمبر 19:03", "charge", 106, 5.39, 100.61, "available", "olderCharge"],
  [44, "12 سبتمبر 18:58", "charge", 106, 5.39, 100.61, "available", "olderCharge"],
  [45, "12 سبتمبر 18:57", "charge", 106, 5.39, 100.61, "available", "olderCharge"],
  [46, "12 سبتمبر 18:57", "charge", 106, 5.39, 100.61, "available", "olderCharge"],
  [47, "12 سبتمبر 18:50", "charge", 106, 5.39, 100.61, "available", "olderCharge"],
  [48, "12 سبتمبر 18:49", "charge", 106, 5.39, 100.61, "available", "olderCharge"],
  [49, "12 سبتمبر 18:32", "charge", 106, 5.39, 100.61, "available", "olderCharge"],
  [50, "9 سبتمبر 05:46", "payout", -400, 0, -400, "available", "payout"],
  [51, "5 سبتمبر 04:23", "refund", -106, 0, -106, "available", "olderRefund"],
  [52, "3 سبتمبر 08:41", "stripe_fee", -1.4, 0.07, -1.47, "available", "fee"],
  [53, "2 سبتمبر 19:18", "charge", 106, 5.39, 100.61, "available", "olderCharge"],
  [54, "2 سبتمبر 19:16", "charge", 106, 5.39, 100.61, "available", "olderCharge"],
  [55, "2 سبتمبر 19:07", "charge", 106, 5.39, 100.61, "available", "olderCharge"],
  [56, "2 سبتمبر 19:00", "charge", 106, 5.39, 100.61, "available", "olderCharge"],
  [57, "2 سبتمبر 18:33", "charge", 106, 5.39, 100.61, "available", "olderCharge"],
  [58, "27 أغسطس 07:13", "payout", -180, 0, -180, "available", "payout"],
  [59, "20 أغسطس 08:21", "stripe_fee", -0.2, 0.01, -0.21, "available", "fee"],
  [60, "19 أغسطس 21:04", "charge", 200, 9.24, 190.76, "available", "olderCharge"]
].map(([n, time, type, amount, fee, net, status, bucket]) => ({
  n, time, type, amount, fee, net, status, bucket
}));

const TYPE_LABEL = {
  charge: "تحصيل",
  payment: "تحصيل",
  refund: "استرداد",
  payment_refund: "استرداد",
  payout: "تحويل للبنك",
  transfer: "تحويل لتاجر",
  transfer_refund: "إرجاع تحويل",
  stripe_fee: "فاتورة Stripe"
};

const BUCKET_LABEL = {
  all: "الكل",
  sep30: "30 سبتمبر",
  refund528: "استرداد 528",
  olderCharge: "تحصيل أقدم",
  olderRefund: "استرداد أقدم",
  payout: "تحويل للبنك",
  transfer: "تحويل لتاجر",
  fee: "فاتورة Stripe",
  pending: "وارد 7 أكتوبر"
};

const EXPECTED_TYPES = {
  charge: { count: 29, amount: 3085.58, fee: 156.8, net: 2928.78 },
  payment: { count: 1, amount: 102, fee: 5.23, net: 96.77 },
  refund: { count: 17, amount: -1795, fee: 0, net: -1795 },
  payment_refund: { count: 1, amount: -102, fee: 0, net: -102 },
  payout: { count: 2, amount: -580, fee: 0, net: -580 },
  transfer: { count: 3, amount: -11, fee: 0, net: -11 },
  transfer_refund: { count: 1, amount: 5, fee: 0, net: 5 },
  stripe_fee: { count: 6, amount: -6.4, fee: 0.32, net: -6.72 }
};

const state = { bucket: "all", query: "", oldestFirst: false };

function cents(n) { return Math.round(Number(n) * 100); }
function money(n, digits = 2) {
  const sign = n < 0 ? "−" : "";
  const abs = Math.abs(n).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  });
  return sign + abs;
}
function signed(n) {
  if (Math.abs(n) < 0.001) return money(0);
  return (n > 0 ? "+" : "−") + Math.abs(n).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}
function cls(n) { return n < 0 ? "neg" : n > 0 ? "pos" : ""; }
function sumKey(rows, key) {
  return rows.reduce((a, r) => a + cents(r[key]), 0) / 100;
}
function eq(a, b) { return cents(a) === cents(b); }

function badge(type) {
  return `<span class="badge ${type}">${TYPE_LABEL[type]} <span class="muted">${type}</span></span>`;
}

function table(rows, opts = {}) {
  const showRun = opts.running;
  const ordered = showRun ? [...rows].sort((a, b) => b.n - a.n) : rows;
  let run = 0;
  const body = ordered.map((r) => {
    run += r.net;
    return `<tr class="${r.status === "pending" ? "pending" : ""}">
      <td class="num">${r.n}</td>
      <td>${r.time}</td>
      <td>${badge(r.type)}</td>
      <td class="num ${cls(r.amount)}">${signed(r.amount)}</td>
      <td class="num">${money(r.fee)}</td>
      <td class="num ${cls(r.net)}">${signed(r.net)}</td>
      <td><span class="badge ${r.status}">${r.status === "pending" ? "وارد" : "متاح"}</span></td>
      ${showRun ? `<td class="num ${cls(run)}">${money(run)}</td>` : ""}
    </tr>`;
  }).join("");
  const amount = sumKey(rows, "amount");
  const fee = sumKey(rows, "fee");
  const net = sumKey(rows, "net");
  return `<div class="table-wrap"><table>
    <thead><tr>
      <th>#</th><th>الوقت (الرياض)</th><th>النوع</th><th>المبلغ</th><th>الرسم</th><th>الصافي</th><th>الحالة</th>
      ${showRun ? "<th>الرصيد التراكمي</th>" : ""}
    </tr></thead>
    <tbody>${body}
      <tr class="sum">
        <td colspan="3">المجموع · ${rows.length}</td>
        <td class="num ${cls(amount)}">${signed(amount)}</td>
        <td class="num">${money(fee)}</td>
        <td class="num ${cls(net)}">${signed(net)}</td>
        <td></td>
        ${showRun ? `<td class="num">${money(net)}</td>` : ""}
      </tr>
    </tbody>
  </table></div>`;
}

function renderSimple(target, rows) {
  const el = document.querySelector(target);
  if (el) el.innerHTML = table(rows);
}

const WATERFALL = [
  { delta: 566.04, label: "كارت المنصة", hint: "600 عمولة − 23.96 رسم مخزّن − 10 ولاء", end: false, start: true, goto: "formula" },
  { delta: 7.87, label: "فرق عمليات 30 سبتمبر", hint: "شحن 26 + سعر التاجر 7 + ولاء 10 − رسم زيادة 35.13", goto: "sep30" },
  { delta: 402.44, label: "4 عمليات 106 قديمة بقيت", hint: "4 × 100.61 بعد رسم 5.39", goto: "older" },
  { delta: 190.76, label: "عملية 200 في 19 أغسطس", hint: "بعد رسم Stripe 9.24", goto: "older" },
  { delta: 31.15, label: "وارد 7 أكتوبر", hint: "33.58 − رسم 2.43، يصل 14 أكتوبر", goto: "pending-sec" },
  { delta: -69.71, label: "رسم بقي على استرداد أقدم", hint: "10 × 5.39 + 3 × 5.27", goto: "older" },
  { delta: -6, label: "تحويلات التجار", hint: "خرج 11 ورجع 5", goto: "transfers" },
  { delta: -6.72, label: "6 فواتير Stripe", hint: "رسوم الحساب، وفيها رسم على الرسم", goto: "fees" },
  { delta: -580, label: "تحويلان للبنك", hint: "180 في 27 أغسطس و400 في 9 سبتمبر", goto: "payouts" },
  { delta: -31.15, label: "طرح الوارد من المجموع", hint: "31.15 ما زال pending، فيبقى المتاح فقط", goto: "pending-sec", end: true }
];

function renderWaterfall() {
  let run = 0;
  document.getElementById("waterfall").innerHTML = WATERFALL.map((step, i) => {
    run = i === 0 ? step.delta : (cents(run) + cents(step.delta)) / 100;
    const klass = step.start ? "start" : step.end ? "end" : "";
    return `<button class="wf ${klass}" data-goto="${step.goto}" type="button">
      <span class="delta num ${i === 0 ? "gold" : cls(step.delta)}">${i === 0 ? money(step.delta) : signed(step.delta)}</span>
      <span><span class="label">${step.label}</span><span class="hint">${step.hint}</span></span>
      <span class="run"><small>${step.end ? "المتاح" : "الرصيد بعد الخطوة"}</small><b class="num ${step.end ? "pos" : ""}">${money(run)}</b></span>
    </button>`;
  }).join("");
}

function renderBars() {
  const outs = [
    { label: "تحويلان للبنك", amount: 580, goto: "payouts" },
    { label: "رسم استرداد أقدم أبقاه Stripe", amount: 69.71, goto: "older" },
    { label: "رسم زيادة على عمليات 30 سبتمبر", amount: 35.13, goto: "sep30" },
    { label: "فواتير Stripe", amount: 6.72, goto: "fees" },
    { label: "تحويلات التجار بالصافي", amount: 6, goto: "transfers" }
  ];
  const ins = [
    { label: "4 عمليات 106 قديمة، صافيها", amount: 402.44, goto: "older" },
    { label: "عملية 200، صافيها", amount: 190.76, goto: "older" },
    { label: "شحن ما زال في Stripe", amount: 26, goto: "ledger" },
    { label: "ولاء لم يخرج من Stripe", amount: 10, goto: "formula" },
    { label: "سعر القطعة ما زال في Stripe", amount: 7, goto: "ledger" }
  ];
  const paint = (items, max, kind) => items.map((item) => `
    <button class="bar-btn" type="button" data-goto="${item.goto}">
      <div class="bar-meta"><b>${item.label}</b><span class="num ${kind === "out" ? "neg" : "pos"}">${money(item.amount)}</span></div>
      <div class="track"><i class="${kind}" data-w="${(item.amount / max) * 100}"></i></div>
    </button>`).join("");
  document.getElementById("bars-out").innerHTML = paint(outs, 580, "out");
  document.getElementById("bars-in").innerHTML = paint(ins, 402.44, "in");
  requestAnimationFrame(() => {
    document.querySelectorAll(".track > i").forEach((el) => {
      el.style.width = `${el.dataset.w}%`;
    });
  });
}

function filtered() {
  const q = state.query.trim();
  return TX.filter((r) => {
    if (state.bucket !== "all" && r.bucket !== state.bucket) return false;
    if (!q) return true;
    const blob = `${r.n} ${r.time} ${r.type} ${TYPE_LABEL[r.type]} ${r.amount} ${r.fee} ${r.net} ${r.status}`;
    return blob.includes(q);
  });
}

function renderLedger() {
  const rows = filtered();
  const ordered = state.oldestFirst ? [...rows].sort((a, b) => b.n - a.n) : rows;
  document.getElementById("ledger").innerHTML = table(ordered, { running: state.oldestFirst && state.bucket === "all" && !state.query });
  document.getElementById("ledger-stats").innerHTML = `
    <span class="chip">ظاهرة <b class="num">${rows.length}</b> من 60</span>
    <span class="chip">صافي الظاهر <b class="num ${cls(sumKey(rows, "net"))}">${signed(sumKey(rows, "net"))}</b></span>
    <span class="chip">رسم الظاهر <b class="num">${money(sumKey(rows, "fee"))}</b></span>`;
}

function renderTypes() {
  const order = ["charge", "payment", "refund", "payment_refund", "payout", "transfer", "transfer_refund", "stripe_fee"];
  const body = order.map((type) => {
    const rows = TX.filter((r) => r.type === type);
    return `<tr>
      <td>${badge(type)}</td>
      <td class="num">${rows.length}</td>
      <td class="num ${cls(sumKey(rows, "amount"))}">${signed(sumKey(rows, "amount"))}</td>
      <td class="num">${money(sumKey(rows, "fee"))}</td>
      <td class="num ${cls(sumKey(rows, "net"))}">${signed(sumKey(rows, "net"))}</td>
    </tr>`;
  }).join("");
  document.getElementById("types").innerHTML = `<div class="table-wrap"><table>
    <thead><tr><th>النوع</th><th>العدد</th><th>المبلغ</th><th>الرسم</th><th>الصافي</th></tr></thead>
    <tbody>${body}
      <tr class="sum">
        <td>المجموع</td>
        <td class="num">${TX.length}</td>
        <td class="num ${cls(sumKey(TX, "amount"))}">${signed(sumKey(TX, "amount"))}</td>
        <td class="num">${money(sumKey(TX, "fee"))}</td>
        <td class="num ${cls(sumKey(TX, "net"))}">${signed(sumKey(TX, "net"))}</td>
      </tr>
    </tbody></table></div>`;
}

function audit() {
  const problems = [];
  if (TX.length !== 60) problems.push(`عدد الحركات ${TX.length} بدل 60`);
  if (!eq(sumKey(TX, "net"), 535.83)) problems.push(`صافي الحركات ${sumKey(TX, "net")} بدل 535.83`);
  if (!eq(sumKey(TX, "fee"), 162.35)) problems.push(`مجموع الرسوم ${sumKey(TX, "fee")} بدل 162.35`);
  Object.entries(EXPECTED_TYPES).forEach(([type, exp]) => {
    const rows = TX.filter((r) => r.type === type);
    if (rows.length !== exp.count || !eq(sumKey(rows, "amount"), exp.amount) || !eq(sumKey(rows, "fee"), exp.fee) || !eq(sumKey(rows, "net"), exp.net)) {
      problems.push(`نوع ${type} لا يطابق مجاميع الـ API`);
    }
  });
  const sep = TX.filter((r) => r.bucket === "sep30");
  if (!eq(sumKey(sep, "amount"), 1161) || !eq(sumKey(sep, "fee"), 59.09) || !eq(sumKey(sep, "net"), 1101.91)) {
    problems.push("مجموع 30 سبتمبر لا يطابق 1,161 / 59.09 / 1,101.91");
  }
  const ref = TX.filter((r) => r.bucket === "refund528");
  if (!eq(sumKey(ref, "amount"), -528)) problems.push("استرداد الـ 528 لا يطابق");
  let run = 566.04;
  WATERFALL.slice(1).forEach((s) => { run = (cents(run) + cents(s.delta)) / 100; });
  if (!eq(run, 504.68)) problems.push(`الجسر انتهى على ${run} بدل 504.68`);
  const el = document.getElementById("audit");
  if (problems.length) {
    el.className = "audit bad";
    el.textContent = problems.join(" · ");
  } else {
    el.className = "audit ok";
    el.textContent = "مجموع الـ 60 حركة = 535.83، وهو المتاح 504.68 + الوارد 31.15. الجسر ينتهي على 504.68.";
  }
}

function go(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

function bind() {
  document.getElementById("filters").innerHTML = Object.entries(BUCKET_LABEL).map(([id, label]) =>
    `<button type="button" data-bucket="${id}" class="${id === "all" ? "on" : ""}">${label}</button>`
  ).join("");
  document.getElementById("filters").addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    state.bucket = btn.dataset.bucket;
    document.querySelectorAll("#filters button").forEach((b) => b.classList.toggle("on", b === btn));
    renderLedger();
  });
  document.getElementById("q").addEventListener("input", (e) => {
    state.query = e.target.value;
    renderLedger();
  });
  document.getElementById("order").addEventListener("click", (e) => {
    state.oldestFirst = !state.oldestFirst;
    e.currentTarget.classList.toggle("on", state.oldestFirst);
    e.currentTarget.textContent = state.oldestFirst ? "الترتيب: من الأقدم، مع رصيد تراكمي" : "الترتيب: الأحدث أولًا، كما في Stripe";
    renderLedger();
  });
  document.body.addEventListener("click", (e) => {
    const jump = e.target.closest("[data-goto]");
    if (jump) go(jump.dataset.goto);
  });
  const links = [...document.querySelectorAll(".toc a")];
  const obs = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${entry.target.id}`));
    });
  }, { rootMargin: "-20% 0px -70% 0px" });
  links.forEach((a) => {
    const id = a.getAttribute("href").slice(1);
    const section = document.getElementById(id);
    if (section) obs.observe(section);
  });
}

function init() {
  renderWaterfall();
  renderBars();
  renderSimple("#sep30-table", TX.filter((r) => r.bucket === "sep30"));
  renderSimple("#refund528-table", TX.filter((r) => r.bucket === "refund528"));
  renderSimple("#payout-table", TX.filter((r) => r.bucket === "payout"));
  renderSimple("#transfer-table", TX.filter((r) => r.bucket === "transfer"));
  renderSimple("#fee-table", TX.filter((r) => r.bucket === "fee"));
  renderSimple("#pending-table", TX.filter((r) => r.bucket === "pending"));
  renderTypes();
  bind();
  renderLedger();
  audit();
}

document.addEventListener("DOMContentLoaded", init);
