import crypto from "crypto";

// Meta signs every webhook POST with your App Secret (header: X-Hub-Signature-256).
// We must check it against the RAW request body, otherwise anyone could post fake leads.
export const verifySignature = (rawBody, signatureHeader, appSecret) => {
    if (!appSecret || !signatureHeader || !rawBody) return false;
    const expected = "sha256=" + crypto.createHmac("sha256", appSecret).update(rawBody).digest("hex");
    const a = Buffer.from(signatureHeader);
    const b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
};

// Turn a Graph API lead object into the shape of our Lead model.
export const mapGraphLead = (g = {}) => {
    const fieldData = Array.isArray(g.field_data) ? g.field_data : [];
    const first = (...names) => {
        for (const n of names) {
            const f = fieldData.find((x) => x.name === n);
            if (f?.values?.[0]) return String(f.values[0]);
        }
        return "";
    };

    const fullName =
        first("full_name") ||
        [first("first_name"), first("last_name")].filter(Boolean).join(" ");

    return {
        fullName,
        email: first("email"),
        phone: first("phone_number", "phone"),
        city: first("city"),
        answers: fieldData.map((f) => ({ name: f.name, values: (f.values || []).map(String) })),
        platform: g.platform,
        isOrganic: g.is_organic,
        formId: g.form_id,
        adId: g.ad_id,
        adName: g.ad_name,
        adsetName: g.adset_name,
        campaignId: g.campaign_id,
        campaignName: g.campaign_name,
        ...(g.created_time ? { submittedAt: new Date(g.created_time) } : {}),
    };
};

// The webhook only sends a lead id. The actual answers must be fetched from the Graph API.
export const fetchLeadFromGraph = async (leadgenId) => {
    const token = process.env.FB_PAGE_ACCESS_TOKEN;
    if (!token) throw new Error("FB_PAGE_ACCESS_TOKEN is not set");

    const version = process.env.FB_GRAPH_VERSION || "v25.0";
    const fields = "id,created_time,ad_id,ad_name,adset_name,campaign_id,campaign_name,form_id,is_organic,platform,field_data";
    const url = `https://graph.facebook.com/${version}/${encodeURIComponent(leadgenId)}?fields=${fields}&access_token=${encodeURIComponent(token)}`;

    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.error) {
        throw new Error(json.error?.message || `Graph API error ${res.status}`);
    }
    return json;
};
