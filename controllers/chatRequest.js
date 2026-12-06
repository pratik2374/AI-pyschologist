// Validation for POST /chat and POST /chat/summarize bodies. Pure: each reader returns
// either { error } or the sanitised values the controller uses.

const { WORKING_MEMORY_LIMIT, COMPRESS_BATCH } = require('../ai/memoryConfig');

const MAX_MESSAGE_CHARS = 4000;

const isTurn = (m) => (m?.role === 'user' || m?.role === 'assistant') && typeof m.content === 'string';
const clean  = (m) => ({ role: m.role, content: m.content.slice(0, MAX_MESSAGE_CHARS) });

/** Mode A: { message } — history comes from the server. */
const readThreadTurn = (body = {}) => {
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (!message) return { error: 'message is required' };
    if (message.length > MAX_MESSAGE_CHARS) return { error: `Message too long (max ${MAX_MESSAGE_CHARS} characters)` };
    return { userMsg: message };
};

/**
 * Mode B: { conversationContext, hasTrustedContact } — the device sends the recent
 * conversation, ending with the new message; nothing of it is stored.
 */
const readPrivateTurn = (body = {}) => {
    if (!Array.isArray(body.conversationContext)) {
        return { error: 'conversationContext array is required in private mode' };
    }

    const messages = body.conversationContext.filter(isTurn).slice(-WORKING_MEMORY_LIMIT).map(clean);
    const latest = messages.at(-1);

    if (latest?.role !== 'user' || !latest.content.trim()) {
        return { error: "conversationContext must end with the user's message" };
    }
    if (body.conversationContext.at(-1)?.content?.length > MAX_MESSAGE_CHARS) {
        return { error: `Message too long (max ${MAX_MESSAGE_CHARS} characters)` };
    }

    return { messages, userMsg: latest.content, hasTrustedContact: body.hasTrustedContact === true };
};

/** Mode B memory: { messages, chapterNumber } — a block of device-held messages to summarise. */
const readSummaryRequest = (body = {}) => {
    const messages = Array.isArray(body.messages) ? body.messages.filter(isTurn).map(clean) : [];
    if (messages.length < 2 || messages.length > COMPRESS_BATCH) {
        return { error: `Send between 2 and ${COMPRESS_BATCH} messages to summarise` };
    }
    const chapterNumber = Number(body.chapterNumber);
    if (!Number.isInteger(chapterNumber) || chapterNumber < 1) return { error: 'chapterNumber must be a positive integer' };
    return { messages, chapterNumber };
};

module.exports = { readThreadTurn, readPrivateTurn, readSummaryRequest, MAX_MESSAGE_CHARS };
