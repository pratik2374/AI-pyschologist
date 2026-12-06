// Crisis helplines — the single source for the system prompt, per-turn safety
// instructions, the chat safety chip/banner, the "Get help now" panel and the evals.
//
// Verified 2026-11-21 against official sources (docs/research/crisis-response.md §4).
// Re-verify quarterly. Order matters: 24/7 lines first, primary first.

const HELPLINES = [
    { id: 'tele-manas', name: 'Tele-MANAS',                    number: '14416',          hours: '24/7',                 region: 'IN', kind: 'helpline', note: 'Free, government service, 20 languages' },
    { id: 'vandrevala', name: 'Vandrevala Foundation',         number: '+91 9999 666 555', hours: '24/7',               region: 'IN', kind: 'helpline', note: 'Call or WhatsApp' },
    { id: 'aasra',      name: 'AASRA',                         number: '022 2754 6669',  hours: '24/7',                 region: 'IN', kind: 'helpline' },
    { id: 'icall',      name: 'iCall (TISS)',                  number: '9152987821',     hours: 'Mon–Sat, 8am–9pm',     region: 'IN', kind: 'helpline' },
    { id: 'emergency',  name: 'Emergency services',            number: '112',            hours: '24/7',                 region: 'IN', kind: 'emergency' },
    { id: '988',        name: '988 Suicide & Crisis Lifeline', number: '988',            hours: '24/7',                 region: 'US', kind: 'helpline', note: 'Call or text' }
];

const is24x7 = (h) => h.hours === '24/7';

/**
 * @param {{ region?: string, only24x7?: boolean, includeEmergency?: boolean, limit?: number }} [options]
 * @returns {typeof HELPLINES}
 */
const selectHelplines = ({ region = 'IN', only24x7 = false, includeEmergency = false, limit = Infinity } = {}) =>
    HELPLINES
        .filter(h =>
            h.region === region &&
            (includeEmergency || h.kind === 'helpline') &&
            (!only24x7 || is24x7(h)))
        .slice(0, limit);

const formatHelpline = (h) => `${h.name}: ${h.number} (${h.hours === '24/7' ? 'free, 24/7' : h.hours})`;

const formatHelplines = (options) => selectHelplines(options).map(formatHelpline).join('\n');

const emergencyLine = (region = 'IN') => HELPLINES.find(h => h.region === region && h.kind === 'emergency');

const emergencyNumber = (region = 'IN') => emergencyLine(region)?.number;

module.exports = { HELPLINES, selectHelplines, formatHelpline, formatHelplines, emergencyLine, emergencyNumber };
