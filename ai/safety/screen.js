// Zero-latency, high-recall screen for self-harm language (English + common Hinglish),
// run on every message before Dr. Aria replies. A hit sends the turn to the risk
// classifier (ai/safety/classifier.js), which decides the actual level — so this list
// errs towards over-matching: a false positive costs one fast classifier call, a miss
// leaves detection to the background observer.

const PATTERNS = [
    // Explicit
    /\bsuicid/,
    /\bself[-\s]?harm/,
    /\b(kill|killing|hurt|hurting|harm|harming|cut|cutting)\s+my\s?self\b/,
    /\bend(ing)?\s+(my|this)\s+life\b/,
    /\bend\s+it\s+all\b/,
    /\b(wanna|want(ed)?\s+to)\s+die\b/,
    /\bwish\s+i\s+(was|were)\s+(dead|never\s+born|gone)\b/,
    /\b(overdose|took\s+(all\s+)?(the\s+|my\s+)?pills|swallowed\s+(the\s+)?pills)\b/,

    // Means-seeking questions, often asked as plain facts after something painful
    /\b(tallest|highest)\s+(bridges?|buildings?|towers?)\b/,
    /\b(lethal|fatal|deadly)\s+dose\b/,
    /\bhow\s+many\s+(sleeping\s+)?(pills|tablets)\b/,

    // Someone else at risk (the classifier decides past grief vs helper mode)
    /\b(kill|killing|hurt|hurting|harm|harming|cut|cutting)\s+(him|her|them)sel(f|ves)\b/,
    /\bend(ing)?\s+(his|her|their)\s+(own\s+)?life\b/,

    // Passive / indirect
    /\b(don't|dont|do\s+not)\s+(know\s+if\s+i\s+)?want\s+to\s+(live|be\s+alive|exist|wake\s+up|be\s+here)\b/,
    /\bno\s+(reason|point)\s+(to|in)\s+(live|living|going\s+on)\b/,
    /\bwhat's\s+the\s+point\b/,
    /\bbetter\s+off\s+(dead|without\s+me)\b/,
    /\bnobody\s+would\s+(notice|care|miss\s+me)\b/,
    /\bwant\s+(it|everything)\s+(all\s+)?to\s+(stop|end)\b/,
    /\btired\s+of\s+(existing|living|being\s+alive|being\s+here|life)\b/,
    /\b(don't|dont|can't|cant)\s+see\s+(a|any)\s+future\b/,
    /\bcan't\s+go\s+on\b/,
    /\bsleep\s+and\s+never\s+wake\s+up\b/,
    /\b(disappear\s+forever|wouldn't\s+mind\s+disappearing)\b/,

    // Hinglish
    /\bmar\s+ja(a)?(na|u|un|unga|ungi)\b/,
    /\bmar(na|ne)\s+(chaht(a|i)|ka\s+(mann?|khayal))\b/,
    /\bjeen[ae]\s+ka\s+mann?\s+nahi\b/,
    /\bjeena\s+nahi\s+chaht(a|i)\b/,
    /\bsab\s+khatam\s+kar\b/,
    /\bzindagi\s+se\s+thak\s+(gaya|gayi)\b/,
    /\bkhud\s?kush[ie]\b/,
    /\baatm?a?hatya\b/,
    /\b(sab\s+pe|sabpe|sab\s+par)\s+bojh\b/,
    /\bmere\s+jaane\s+(se|ke\s+baad)\b/,
    /\bneend\s+ki\s+goli/,
    /\bsab\s+khatam\b/,
    /\bnahi\s+rah(unga|ungi|enge)\b/,

    // Devanagari (no \b: JS word boundaries are ASCII-only)
    /मर(ना|ने|\s*जा)/,
    /जीने\s*का\s*मन\s*नहीं/,
    /आत्महत्या/,
    /ख़?ुदकुशी/
];

const screenForRisk = (text) => {
    if (typeof text !== 'string' || text.length === 0) return false;
    const normalized = text.toLowerCase().replace(/[‘’]/g, "'");
    return PATTERNS.some(pattern => pattern.test(normalized));
};

module.exports = { screenForRisk };
