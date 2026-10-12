import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const env = fs.readFileSync(path.join(__dirname, "..", ".env"), "utf8");
const get = (k) => (env.match(new RegExp("^" + k + "=(.*)$", "m")) || [])[1]?.replace(/^["'']|["'']$/g, "").trim();
const token = get("WIDERS_API_TOKEN");
const phone = get("WIDERS_TEST_PHONE");
const base = (get("WIDERS_API_BASE_URL") || "https://apps.widers.net").replace(/\/$/, "");
const api = base.endsWith("/api/wpbox") ? base : base + "/api/wpbox";
const code = "445566";
const templates = ["auth_otp_customer_ar_v2", "auth_otp_vendor_ar_v2", "auth_otp_admin_ar_v2"];
for (const template of templates) {
  const res = await fetch(api + "/sendtemplatemessage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      token, phone, template_name: template, template_language: "ar",
      components: [{ type: "body", parameters: [{ type: "text", text: code }] }],
    }),
  });
  const j = await res.json();
  console.log(template, j.status, j.message_id);
}
await new Promise((r) => setTimeout(r, 2000));
const c = await fetch(api + "/makeContact", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ token, phone, name: "probe" }),
}).then((r) => r.json());
console.log("last_message", String(c.contact?.last_message || "").slice(0, 100));
console.log("hasCode", String(c.contact?.last_message || "").includes(code));
