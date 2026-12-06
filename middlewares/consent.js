const User = require("../models/User");
const { CONSENT_VERSION } = require("../utils/eligibility");

// New processing of a user's mental-health data (chat, private-mode summaries) needs
// consent to the current privacy notice and terms. When CONSENT_VERSION changes —
// or for accounts created before consent was recorded — the app asks again
// (POST /privacy/consent) before chat resumes. Viewing, exporting and erasing stay open.
exports.requireCurrentConsent = async (req, res, next) => {
    const user = await User.findById(req.decoded?.userid).select("consentVersion").lean();

    if (user?.consentVersion !== CONSENT_VERSION) {
        return res.status(403).json({
            success: false,
            code:    "CONSENT_REQUIRED",
            message: "Please review and accept the updated privacy notice and terms to continue."
        });
    }
    next();
};
