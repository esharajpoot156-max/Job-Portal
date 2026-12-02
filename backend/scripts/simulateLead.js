// Local test without Facebook:  node scripts/simulateLead.js [webhookUrl]
// Sends a correctly signed fake "leadgen" webhook to your own server.
// Facebook doesn't know this fake lead id, so the lead is saved with a "fetchError" –
// that still proves the webhook, signature check and database save all work.
import "dotenv/config";
import crypto from "crypto";

const url = process.argv[2] || `http://localhost:${process.env.PORT || 3000}/api/v1/lead/webhook`;
const now = Math.floor(Date.now() / 1000);

const body = JSON.stringify({
    object: "page",
    entry: [{
        id: "123456789", time: now,
        changes: [{ field: "leadgen", value: { leadgen_id: String(Date.now()), page_id: "123456789", form_id: "111", ad_id: "222", created_time: now } }],
    }],
});

const signature = "sha256=" + crypto.createHmac("sha256", process.env.FB_APP_SECRET || "").update(body).digest("hex");

const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "X-Hub-Signature-256": signature }, body });
console.log("Webhook responded:", res.status);
