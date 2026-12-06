const mongoose = require("mongoose");

// A weekly reflection: a short letter in Dr. Aria's voice about the user's week, for
// opted-in Mode A users (ai/weeklyReporter.js, schedule in ai/reportSchedule.js).
// The letter is read in the app; the email only says it is ready.
//
// One document per user per week (unique index). It is created first as a claim
// (status "generating"), so concurrent jobs on several servers never write twice.

const weeklyReportSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        // The scheduled run's date (Sunday, 00:00 UTC); see ai/reportSchedule.js
        weekOf: {
            type: Date,
            required: true
        },

        // generating → ready (letter written) or empty (no conversation that week)
        status: {
            type: String,
            enum: ["generating", "ready", "empty"],
            default: "generating"
        },

        // The letter, plain text, sealed with the user's key (utils/vault.js)
        reportContent: {
            type: String,
            default: null
        },

        // 2–3 sentences injected into Dr. Aria's context next session; sealed
        contextSummary: {
            type: String,
            default: null
        },

        // ─── Notice email (contains no reflection content) ─────────────────────
        emailSent:       { type: Boolean, default: false },
        emailedAt:       { type: Date, default: null },
        resendMessageId: { type: String, default: null }
    },
    { timestamps: true }
);

weeklyReportSchema.index({ userId: 1, weekOf: 1 }, { unique: true });

module.exports = mongoose.model("WeeklyReport", weeklyReportSchema, "weekly_reports");
