// GET  /safety/helplines      — public; the always-on "Get help now" panel.
// GET  /safety/report          — admin only; anonymous monthly safety counters.
// POST /safety/notify-contact  — the user's own "Let them know" tap during an
//                                imminent-risk moment in chat (ai/safety/trustedContact.js).

const { notifyTrustedContact } = require('../ai/safety/trustedContact');
const { selectHelplines }      = require('../ai/safety/helplines');
const { monthlySafetyReport }  = require('../ai/safety/metrics');

const REGIONS = ['IN', 'US'];

exports.helplines = (req, res) => {
    const region = REGIONS.includes(req.query.region) ? req.query.region : 'IN';
    res.set('Cache-Control', 'public, max-age=3600');
    return res.status(200).json({ success: true, helplines: selectHelplines({ region, includeEmergency: true }) });
};

const RESPONSES = {
    sent:             [200, "We've let them know."],
    already_notified: [200, 'They were already sent a message today.'],
    no_active_crisis: [409, 'This option is only available during a difficult moment in the chat.'],
    no_consent:       [400, 'Turn on "Let Aria offer this" for your trusted person on your profile first.'],
    no_email:         [400, 'Your trusted contact has no email saved. You can call them instead.']
};

exports.notifyContact = async (req, res) => {
    try {
        const status = await notifyTrustedContact(req.decoded.userid, {
            deviceContact: req.body?.contact,      // Mode B only; never stored
            deviceConsent: req.body?.consent === true
        });
        const [code, message] = RESPONSES[status];
        return res.status(code).json({ success: code === 200, status, message });
    } catch (err) {
        console.error('[Safety] Trusted contact notification failed:', err.message);
        return res.status(500).json({
            success: false,
            message: "We couldn't send the message. Please call them or one of the helplines."
        });
    }
};


exports.safetyReport = async (req, res) => {
    try {
        return res.status(200).json({ success: true, metrics: await monthlySafetyReport() });
    } catch (err) {
        console.error('[Safety] Report failed:', err.message);
        return res.status(500).json({ success: false, message: 'Error building the safety report' });
    }
};
