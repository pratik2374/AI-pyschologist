// One-off migration of Mode A data to the v1 vault format (utils/vault.js):
//   - legacy unversioned ciphertext (no owner binding) -> v1, bound to its owner
//   - derived fields stored in plaintext before the vault covered them -> sealed
// Idempotent: values already in v1 are left untouched. Back up the database and run
// with --dry-run first.
//
//   node scripts/migrate_encryption.js [--dry-run]

require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');

const User                = require('../models/User');
const Message             = require('../models/Message');
const ChapterSummary      = require('../models/ChapterSummary');
const WeeklyReport        = require('../models/WeeklyReport');
const LongitudinalProfile = require('../models/LongitudinalProfile');
const Observation         = require('../models/Observation');
const CrisisFlag          = require('../models/CrisisFlag');
const { vaultFor, sealProfile, sealObservation } = require('../utils/vault');

/** v1 values stay; anything else (legacy ciphertext or plaintext) is opened and re-sealed. */
const reseal = (vault, value) =>
    value == null || String(value).startsWith('v1:') ? value : vault.seal(vault.open(value));

/** A vault-shaped object whose seal() re-seals, so the vault's field maps can be reused. */
const resealer = (vault) => ({ seal: (value) => reseal(vault, value) });

const migrateUser = async (user, dryRun) => {
    const vault = vaultFor(user);
    const counts = {};
    const write = async (Model, doc, update) => {
        counts[Model.modelName] = (counts[Model.modelName] || 0) + 1;
        if (!dryRun) await Model.updateOne({ _id: doc._id }, { $set: update });
    };
    const changed = (before, after) => JSON.stringify(before) !== JSON.stringify(after);

    for await (const msg of Message.find({ userId: user._id }).select('content').lean().cursor()) {
        const content = reseal(vault, msg.content);
        if (content !== msg.content) await write(Message, msg, { content });
    }
    for await (const ch of ChapterSummary.find({ userId: user._id }).select('summary').lean().cursor()) {
        const summary = reseal(vault, ch.summary);
        if (summary !== ch.summary) await write(ChapterSummary, ch, { summary });
    }
    for await (const report of WeeklyReport.find({ userId: user._id }).select('reportContent contextSummary').lean().cursor()) {
        const update = { reportContent: reseal(vault, report.reportContent), contextSummary: reseal(vault, report.contextSummary) };
        if (changed({ reportContent: report.reportContent, contextSummary: report.contextSummary }, update)) await write(WeeklyReport, report, update);
    }
    for await (const obs of Observation.find({ userId: user._id }).select('themes ideationFlags breakthroughNote').lean().cursor()) {
        const { _id, ...fields } = obs;
        const update = sealObservation(resealer(vault), fields);
        if (changed(fields, update)) await write(Observation, obs, update);
    }
    for await (const flag of CrisisFlag.find({ userId: user._id }).select('context').lean().cursor()) {
        const context = reseal(vault, flag.context);
        if (context !== flag.context) await write(CrisisFlag, flag, { context });
    }

    const profile = await LongitudinalProfile.findOne({ userId: user._id })
        .select('recurringThemes progressMarkers whatWorks whatDoesntWork attachmentStyle communicationStyle episodicMemory riskHistory')
        .lean();
    if (profile) {
        const { _id, ...fields } = profile;
        const update = sealProfile(resealer(vault), fields);
        if (changed(fields, update)) await write(LongitudinalProfile, profile, update);
    }

    const contact = reseal(vault, user.emergencyContactEncrypted);
    if (contact !== user.emergencyContactEncrypted) await write(User, user, { emergencyContactEncrypted: contact });

    return counts;
};

const main = async () => {
    const dryRun = process.argv.includes('--dry-run');
    await mongoose.connect(process.env.MONGODB_URL);

    const users = User.find({ encryptionMode: 'A', encryptionKeyEncrypted: { $ne: null } })
        .select('encryptionKeyEncrypted emergencyContactEncrypted').lean().cursor();

    let migrated = 0, failed = 0;
    for await (const user of users) {
        try {
            const counts = await migrateUser(user, dryRun);
            if (Object.keys(counts).length) console.log(`${user._id}: ${JSON.stringify(counts)}`);
            migrated++;
        } catch (err) {
            failed++;
            console.error(`${user._id}: FAILED — ${err.message}`);
        }
    }

    console.log(`${dryRun ? '[dry run] ' : ''}users processed: ${migrated}, failed: ${failed}`);
    await mongoose.disconnect();
    process.exitCode = failed ? 1 : 0;
};

if (require.main === module) main().catch(err => { console.error(err); process.exit(1); });

module.exports = { reseal };
