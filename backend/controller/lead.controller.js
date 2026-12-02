import mongoose from "mongoose";
import { Lead, LEAD_STATUSES, LEAD_TYPES } from "../models/lead.model.js";
import { Notification } from "../models/notification.model.js";
import { user as User } from "../models/user.model.js";
import { verifySignature, mapGraphLead, fetchLeadFromGraph } from "../utils/facebookLeads.js";

/* ---------------------------------------------------------------
   PUBLIC: Meta webhook
---------------------------------------------------------------- */

// GET – Meta calls this once when you press "Verify and save" in the dashboard
export const verifyWebhook = (req, res) => {
    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];

    if (mode === "subscribe" && token && token === process.env.FB_VERIFY_TOKEN) {
        return res.status(200).send(challenge);
    }
    return res.sendStatus(403);
};

// POST – Meta calls this every time someone submits a Lead Ad form
export const receiveWebhook = async (req, res) => {
    if (!verifySignature(req.rawBody, req.get("x-hub-signature-256"), process.env.FB_APP_SECRET)) {
        return res.sendStatus(401);
    }

    // Answer straight away (Meta retries if we are slow), then do the work.
    res.sendStatus(200);

    try {
        if (req.body?.object !== "page") return;
        for (const entry of req.body.entry || []) {
            for (const change of entry.changes || []) {
                if (change.field !== "leadgen" || !change.value?.leadgen_id) continue;
                try {
                    await saveLead(change.value, entry.id);
                } catch (err) {
                    console.log("Lead save failed:", err.message);
                }
            }
        }
    } catch (error) {
        console.log("Webhook processing error:", error.message);
    }
};

const saveLead = async (value, pageIdFallback) => {
    const leadgenId = String(value.leadgen_id);

    const existing = await Lead.findOne({ leadgenId });
    if (existing && !existing.fetchError) return; // duplicate delivery, already saved

    const base = {
        leadgenId,
        pageId: String(value.page_id || pageIdFallback || ""),
        formId: value.form_id ? String(value.form_id) : undefined,
        adId: value.ad_id ? String(value.ad_id) : undefined,
        submittedAt: value.created_time ? new Date(value.created_time * 1000) : new Date(),
    };

    let details = {};
    let fetchError = "";
    try {
        details = mapGraphLead(await fetchLeadFromGraph(leadgenId));
    } catch (err) {
        // Keep the lead id anyway so nothing is lost; admin can press "Retry" later.
        fetchError = err.message;
        console.log("Graph fetch failed for lead", leadgenId, "-", err.message);
    }

    const cleaned = Object.fromEntries(
        Object.entries({ ...base, ...details, fetchError }).filter(([, v]) => v !== undefined)
    );

    const lead = await Lead.findOneAndUpdate(
        { leadgenId },
        { $set: cleaned, $setOnInsert: { status: "new" } },
        { upsert: true, new: true }
    );

    if (!existing) {
        const admins = await User.find({ role: "admin" }).select("_id");
        if (admins.length) {
            await Notification.insertMany(
                admins.map((a) => ({
                    user: a._id,
                    message: `New Facebook lead: ${lead.fullName || "Unknown name"}`,
                    type: "general",
                }))
            );
        }
    }
};

/* ---------------------------------------------------------------
   ADMIN: manage leads
---------------------------------------------------------------- */

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const buildFilter = (query) => {
    const filter = {};
    if (LEAD_STATUSES.includes(query.status)) filter.status = query.status;
    if (LEAD_TYPES.includes(query.leadType)) filter.leadType = query.leadType;

    const q = String(query.q || "").trim().slice(0, 100);
    if (q) {
        const rx = new RegExp(escapeRegex(q), "i");
        filter.$or = [{ fullName: rx }, { email: rx }, { phone: rx }, { city: rx }, { campaignName: rx }];
    }
    return filter;
};

export const getLeads = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 100);
        const filter = buildFilter(req.query);

        const [leads, total, grouped] = await Promise.all([
            Lead.find(filter).sort({ submittedAt: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit),
            Lead.countDocuments(filter),
            Lead.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
        ]);

        const counts = Object.fromEntries(LEAD_STATUSES.map((s) => [s, 0]));
        grouped.forEach((g) => { counts[g._id] = g.count; });
        counts.all = Object.values(counts).reduce((a, b) => a + b, 0);

        return res.status(200).json({
            success: true,
            leads,
            total,
            page,
            pages: Math.max(Math.ceil(total / limit), 1),
            counts,
        });
    } catch (error) {
        console.log(error);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

export const updateLead = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid lead id" });
        }
        const { status, leadType, notes } = req.body;
        const update = {};

        if (status !== undefined) {
            if (!LEAD_STATUSES.includes(status)) return res.status(400).json({ success: false, message: "Invalid status" });
            update.status = status;
        }
        if (leadType !== undefined) {
            if (!LEAD_TYPES.includes(leadType)) return res.status(400).json({ success: false, message: "Invalid lead type" });
            update.leadType = leadType;
        }
        if (notes !== undefined) update.notes = String(notes).slice(0, 2000);

        const lead = await Lead.findByIdAndUpdate(req.params.id, { $set: update }, { new: true });
        if (!lead) return res.status(404).json({ success: false, message: "Lead not found" });

        return res.status(200).json({ success: true, lead });
    } catch (error) {
        console.log(error);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

export const deleteLead = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid lead id" });
        }
        const lead = await Lead.findByIdAndDelete(req.params.id);
        if (!lead) return res.status(404).json({ success: false, message: "Lead not found" });
        return res.status(200).json({ success: true, message: "Lead deleted" });
    } catch (error) {
        console.log(error);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

// Re-fetch details from Facebook for a lead whose first attempt failed (expired token, etc.)
export const refetchLead = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid lead id" });
        }
        const lead = await Lead.findById(req.params.id);
        if (!lead) return res.status(404).json({ success: false, message: "Lead not found" });

        try {
            const details = mapGraphLead(await fetchLeadFromGraph(lead.leadgenId));
            const cleaned = Object.fromEntries(Object.entries(details).filter(([, v]) => v !== undefined));
            Object.assign(lead, cleaned, { fetchError: "" });
            await lead.save();
            return res.status(200).json({ success: true, lead });
        } catch (err) {
            lead.fetchError = err.message;
            await lead.save();
            return res.status(502).json({ success: false, message: `Facebook error: ${err.message}` });
        }
    } catch (error) {
        console.log(error);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

const csvCell = (v) => {
    let s = v === undefined || v === null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stop Excel treating text as a formula
    return `"${s.replace(/"/g, '""')}"`;
};

export const exportLeads = async (req, res) => {
    try {
        const leads = await Lead.find(buildFilter(req.query)).sort({ submittedAt: -1, createdAt: -1 }).limit(5000);

        const header = ["Submitted", "Name", "Email", "Phone", "City", "Type", "Status", "Campaign", "Ad", "Notes"];
        const rows = leads.map((l) => [
            (l.submittedAt || l.createdAt)?.toISOString(),
            l.fullName, l.email, l.phone, l.city, l.leadType, l.status, l.campaignName, l.adName, l.notes,
        ]);
        const csv = "\uFEFF" + [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");

        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", 'attachment; filename="leads.csv"');
        return res.status(200).send(csv);
    } catch (error) {
        console.log(error);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};
