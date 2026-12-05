// Conversation memory sizing, counted in stored messages (user + aria rows).
//
// Invariant: every message is either loaded verbatim or summarized in a chapter.
// Compression is checked after every Mode A turn, so the unarchived count only
// exceeds COMPRESS_THRESHOLD by the turns that arrive while a compression is in
// flight. WORKING_MEMORY_LIMIT leaves headroom for that, and bounds the prompt if
// compression is failing.

const COMPRESS_THRESHOLD   = 40;
const COMPRESS_BATCH       = 20;
const WORKING_MEMORY_LIMIT = 60;

// Most recent chapter summaries injected into the system prompt.
const CHAPTER_LIMIT = 8;

// How many of the oldest unarchived messages to fold into a new chapter (0 = none).
const planCompression = (unarchivedCount) =>
    unarchivedCount > COMPRESS_THRESHOLD ? COMPRESS_BATCH : 0;

module.exports = {
    COMPRESS_THRESHOLD,
    COMPRESS_BATCH,
    WORKING_MEMORY_LIMIT,
    CHAPTER_LIMIT,
    planCompression
};
