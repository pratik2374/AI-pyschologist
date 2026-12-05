// Signup eligibility and consent — pure rules, shared by signup and profile updates.
//
// 18+ only: India's DPDP Act treats under-18s as children (verifiable parental
// consent, no behavioural monitoring), and NY GBL Art. 48 restricts companion
// features for minors. Consent is collected separately for mental-health data and
// for the terms/privacy notice (DPDP §6). See docs/design/2026-12-05-encryption-and-crisis-remediation.md.

const MIN_AGE = 18;

// Bump whenever the signup consent wording, /terms or /privacy changes.
const CONSENT_VERSION = '2026-12-05.2';   // .2: weekly reflections, data export, privacy contact

const DOB_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Age in whole years on `now` for an ISO date (YYYY-MM-DD), or null if the date is
 * malformed, impossible or in the future.
 */
const ageOn = (dateOfBirth, now = new Date()) => {
    const match = DOB_PATTERN.exec(typeof dateOfBirth === 'string' ? dateOfBirth : '');
    if (!match) return null;

    const [year, month, day] = match.slice(1).map(Number);
    const dob = new Date(Date.UTC(year, month - 1, day));
    if (dob.getUTCMonth() !== month - 1 || dob.getUTCDate() !== day || dob > now) return null;

    let age = now.getUTCFullYear() - year;
    const birthdayPassed =
        now.getUTCMonth() > month - 1 || (now.getUTCMonth() === month - 1 && now.getUTCDate() >= day);
    if (!birthdayPassed) age -= 1;
    return age;
};

/** True only when both separate consents were explicitly given. */
const hasRequiredConsents = (consents) =>
    consents?.healthData === true && consents?.terms === true;

module.exports = { MIN_AGE, CONSENT_VERSION, ageOn, hasRequiredConsents };
