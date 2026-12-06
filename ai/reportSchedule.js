// Weekly reflection schedule: every Sunday at 08:00 IST (02:30 UTC).
//
// An hourly job (utils/weeklyReportCron.js) generates every reflection that is due and
// still missing, so a run missed while the server was down is caught up; the unique
// { userId, weekOf } index makes that safe on any number of server instances. Each
// reflection covers the fixed 7 days before its scheduled run, whenever it is generated.

const RUN_WEEKDAY_UTC = 0;   // Sunday
const RUN_HOUR_UTC    = 2;
const RUN_MINUTE_UTC  = 30;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * The latest scheduled run at or before `now`, and the window it covers.
 * @returns {{ weekOf: Date, from: Date, to: Date }} weekOf = the run's date at 00:00 UTC
 */
const reportWindow = (now = new Date()) => {
    const run = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), RUN_HOUR_UTC, RUN_MINUTE_UTC));
    run.setUTCDate(run.getUTCDate() - ((run.getUTCDay() - RUN_WEEKDAY_UTC + 7) % 7));
    if (run > now) run.setUTCDate(run.getUTCDate() - 7);

    const weekOf = new Date(run);
    weekOf.setUTCHours(0, 0, 0, 0);
    return { weekOf, from: new Date(run.getTime() - WEEK_MS), to: run };
};

module.exports = { reportWindow };
