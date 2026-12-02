import express from "express";
import isAuthenticated from "../Middlewares/isAuthenticated.js";
import isAdmin from "../Middlewares/isAdmin.js";
import { verifyWebhook, receiveWebhook, getLeads, updateLead, deleteLead, refetchLead, exportLeads } from "../controller/lead.controller.js";

const router = express.Router();

// Public – called by Meta (protected by verify token + signature check inside the controller)
router.route("/webhook").get(verifyWebhook).post(receiveWebhook);

// Admin only
router.route("/").get(isAuthenticated, isAdmin, getLeads);
router.route("/export").get(isAuthenticated, isAdmin, exportLeads);
router.route("/:id").patch(isAuthenticated, isAdmin, updateLead).delete(isAuthenticated, isAdmin, deleteLead);
router.route("/:id/refetch").post(isAuthenticated, isAdmin, refetchLead);

export default router;
