import mongoose from "mongoose";

export const LEAD_STATUSES = ["new", "contacted", "qualified", "converted", "lost"];
export const LEAD_TYPES = ["unknown", "job_seeker", "employer"];

const leadSchema = new mongoose.Schema({
    // Facebook's own id for this lead. Unique, so a webhook that Meta retries never creates a duplicate.
    leadgenId: { type: String, required: true, unique: true },
    source: { type: String, default: "facebook" },
    platform: String,                 // fb / ig (when Meta provides it)
    isOrganic: Boolean,

    // Contact details (pulled out of the form answers for easy searching)
    fullName: { type: String, default: "" },
    email: { type: String, default: "" },
    phone: { type: String, default: "" },
    city: { type: String, default: "" },

    // Every answer exactly as submitted (includes custom questions)
    answers: [{ _id: false, name: String, values: [String] }],

    // Ad / form info
    pageId: String,
    formId: String,
    adId: String,
    adName: String,
    adsetName: String,
    campaignId: String,
    campaignName: String,

    // Managed by admin
    leadType: { type: String, enum: LEAD_TYPES, default: "unknown" },
    status: { type: String, enum: LEAD_STATUSES, default: "new" },
    notes: { type: String, default: "" },

    submittedAt: Date,                // when the person submitted the form on Facebook
    fetchError: { type: String, default: "" }, // set if the Graph API call failed (e.g. expired token)
}, { timestamps: true });

leadSchema.index({ createdAt: -1 });
leadSchema.index({ status: 1, leadType: 1 });

export const Lead = mongoose.model("Lead", leadSchema);
