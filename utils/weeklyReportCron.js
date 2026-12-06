// Weekly reflections job (schedule: ai/reportSchedule.js — Sundays 08:00 IST).
//
// Runs every hour and generates each opted-in Mode A user's reflection for the latest
// scheduled week if it is still missing. That catches up runs missed while the server
// was down and retries failures, and the unique { userId, weekOf } claim keeps it to
// one reflection per user per week on any number of instances.
//
// Start with startWeeklyReportCron() from index.js; runWeeklyReports() can be called
// directly for a manual run.

const cron = require('node-cron');
const User         = require('../models/User');
const WeeklyReport = require('../models/WeeklyReport');
const { generateWeeklyReport } = require('../ai/weeklyReporter');
const { reportWindow }         = require('../ai/reportSchedule');

const SCHEDULE    = '5 * * * *';   // minute 5 of every hour (UTC)
const CONCURRENCY = 5;             // users generated in parallel (each makes two LLM calls)

let running = false;

const runWeeklyReports = async (now = new Date()) => {
    if (running) return;            // a slow run is still going in this process
    running = true;

    const window = reportWindow(now);
    const counts = { ready: 0, empty: 0, exists: 0, ineligible: 0, failed: 0 };

    try {
        const done = await WeeklyReport.distinct('userId', { weekOf: window.weekOf });
        const due = User.find({ reportOptIn: true, encryptionMode: 'A', _id: { $nin: done } })
            .select('_id').lean().cursor();

        let batch = [];
        const flush = async () => {
            const results = await Promise.allSettled(batch.map(id => generateWeeklyReport(id, window)));
            results.forEach((result, i) => {
                if (result.status === 'fulfilled') counts[result.value]++;
                else {
                    counts.failed++;
                    console.error(`[WeeklyReport] Failed for user ${batch[i]} (will retry next hour):`, result.reason?.message);
                }
            });
            batch = [];
        };

        for await (const user of due) {
            batch.push(user._id);
            if (batch.length === CONCURRENCY) await flush();
        }
        if (batch.length) await flush();

        if (counts.ready || counts.empty || counts.failed) {
            console.log(`[WeeklyReport] Week of ${window.weekOf.toISOString().slice(0, 10)}:`, counts);
        }
    } catch (err) {
        console.error('[WeeklyReport] Run failed:', err.message);
    } finally {
        running = false;
    }
};

const startWeeklyReportCron = () => {
    cron.schedule(SCHEDULE, () => runWeeklyReports(), { timezone: 'UTC' });
    console.log('[WeeklyReport] Hourly job scheduled — reflections are due Sundays 08:00 IST and caught up if missed.');
};

module.exports = { startWeeklyReportCron, runWeeklyReports };
