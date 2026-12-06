const mongoose = require("mongoose");

// Anonymous monthly safety counters — deliberately no userId or content.
// Used for the aggregate crisis-referral reporting CA SB 243 §22603 requires, and to
// spot problems (e.g. a spike in classifier fallbacks means the classifier is down).
//   event: referral_chip | referral_banner | classifier_failsafe
//   level: the risk level the event concerned (0 for helper mode / not applicable)

const safetyMetricSchema = new mongoose.Schema(
    {
        month: { type: String, required: true },   // "YYYY-MM" (UTC)
        event: { type: String, required: true, enum: ["referral_chip", "referral_banner", "classifier_failsafe"] },
        level: { type: Number, required: true, min: 0, max: 4 },
        count: { type: Number, required: true, default: 0 }
    },
    { timestamps: true }
);

safetyMetricSchema.index({ month: 1, event: 1, level: 1 }, { unique: true });

module.exports = mongoose.model("SafetyMetric", safetyMetricSchema, "safety_metrics");
