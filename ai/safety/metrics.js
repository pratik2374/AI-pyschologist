// Anonymous safety counters (models/SafetyMetric.js). Fire-and-forget: a metrics
// failure must never affect a reply, so errors are logged and swallowed.

const SafetyMetric = require('../../models/SafetyMetric');

/** "YYYY-MM" in UTC. */
const monthKey = (date = new Date()) => date.toISOString().slice(0, 7);

const countSafetyEvent = (event, level = 0, now = new Date()) =>
    SafetyMetric.updateOne(
        { month: monthKey(now), event, level },
        { $inc: { count: 1 } },
        { upsert: true }
    ).catch(err => console.error('[SafetyMetric] Failed to count event:', err.message));

/** Monthly totals, newest first, for operator reporting. */
const monthlySafetyReport = (months = 12) =>
    SafetyMetric.find({}, { _id: 0, month: 1, event: 1, level: 1, count: 1 })
        .sort({ month: -1, event: 1, level: 1 })
        .limit(months * 15)
        .lean();

module.exports = { countSafetyEvent, monthlySafetyReport, monthKey };
