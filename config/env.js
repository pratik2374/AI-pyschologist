// Environment validation. Called once at boot so a misconfigured deploy fails
// immediately instead of on the first request that needs the missing value.

const REQUIRED = [
    'MONGODB_URL',
    'SECRET_KEY',
    'FRONTEND_URL',
    'OPENAI_API_KEY',
    'OPENAI_MAIN_MODEL',
    'OPENAI_FAST_MODEL',
    'RESEND_API_KEY',
    'FROM_EMAIL'
];

// Without the master key Mode A data is stored unencrypted — never acceptable in production.
// PRIVACY_CONTACT_EMAIL: where users send privacy requests and grievances (India DPDP Act).
const REQUIRED_IN_PRODUCTION = ['ENCRYPTION_MASTER_KEY', 'PRIVACY_CONTACT_EMAIL'];

const validateEnv = () => {
    const required = process.env.NODE_ENV === 'production'
        ? [...REQUIRED, ...REQUIRED_IN_PRODUCTION]
        : REQUIRED;

    const missing = required.filter(name => !process.env[name]?.trim());
    if (missing.length > 0) {
        throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
    }
};

// FRONTEND_URL may list several comma-separated origins (CORS).
// The first one is the canonical app URL used in outbound links.
const frontendOrigins = () =>
    process.env.FRONTEND_URL.split(',').map(url => url.trim().replace(/\/+$/, '')).filter(Boolean);

const appUrl = () => frontendOrigins()[0];

// Optional numeric setting: null when unset or invalid, so callers choose the default.
const optionalNumber = (name, { min = -Infinity, max = Infinity, integer = false } = {}) => {
    const raw = process.env[name]?.trim();
    if (!raw) return null;
    const value = Number(raw);
    if (!Number.isFinite(value) || value < min || value > max) return null;
    if (integer && !Number.isInteger(value)) return null;
    return value;
};

module.exports = { validateEnv, frontendOrigins, appUrl, optionalNumber };
