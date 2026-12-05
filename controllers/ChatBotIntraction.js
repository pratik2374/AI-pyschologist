// Chat Controller
//
// GET  /chat/history    Mode A: the stored conversation, opened with the user's key.
//                       Mode B (private): the server stores no conversation — always empty.
//
// POST /chat            SSE stream of Dr. Aria's reply.
//   Mode A body: { message }
//     History comes from the database; the user message and the reply are sealed
//     with the user's key and stored.
//   Mode B body: { conversationContext: [{role, content}], memory?: string[], hasTrustedContact?: boolean }
//     The device sends the recent conversation (ending with the new message) and its
//     own chapter summaries. They are used in memory for this reply only; the server
//     stores no message content — only a crisis level and time when a turn is risky.
//
// POST /chat/summarize  Mode B only: summarises a block of device-held messages into a
//                       chapter that is returned to the device. Nothing is stored.
//
// SSE events: chunk · safety (crisis referral) · done (with the opener on a Mode B
// first session) · error

const Message           = require('../models/Message');
const User              = require('../models/User');
const { buildContext }  = require('../ai/contextBuilder');
const { streamTherapistResponse, runCompression } = require('../ai/groq');
const { firstSessionOpener }      = require('../ai/openers');
const { runObserverAsync, OBSERVER_CHUNK_SIZE } = require('../ai/observer');
const { compressIfNeeded, buildCompressionPrompt } = require('../ai/chapterCompressor');
const { assessTurn, recordTurnRisk } = require('../ai/safety/assess');
const { trustedContactSummary } = require('../ai/safety/trustedContact');
const { selectHelplines, emergencyLine } = require('../ai/safety/helplines');
const { withTurnInstruction } = require('../ai/prompt');
const { readThreadTurn, readPrivateTurn, readSummaryRequest } = require('./chatRequest');

const UNAVAILABLE = 'Dr. Aria is unavailable right now. Please try again in a moment.';
const sse = (res, payload) => res.write(`data: ${JSON.stringify(payload)}\n\n`);


// ─── Past History ──────────────────────────────────────────────────────────────

exports.pastHistory = async (req, res) => {
    try {
        const userId = req.decoded?.userid;
        const { user, vault } = await buildContext(userId);

        // Private mode keeps the conversation on the device only.
        if (user?.encryptionMode === 'B') {
            return res.status(200).json({ success: true, messages: [], encryptionMode: 'B' });
        }

        const stored = await Message.find({ userId }).sort({ createdAt: 1 }).lean();

        return res.status(200).json({
            success:  true,
            messages: stored.map(msg => ({ ...msg, content: vault.open(msg.content) })),
            encryptionMode: 'A'
        });

    } catch (err) {
        console.error('[Chat] History failed:', err.message);
        return res.status(500).json({ success: false, message: 'Error fetching chat history' });
    }
};


// ─── Current Chat (SSE streaming) ─────────────────────────────────────────────

exports.currChat = async (req, res) => {
    const userId = req.decoded?.userid;

    try {
        const context = await buildContext(userId, { deviceChapters: req.body?.memory });
        const { user, isFirstSession, gapMs, vault, systemPrompt } = context;
        const isPrivate = user?.encryptionMode === 'B';

        const turn = isPrivate ? readPrivateTurn(req.body) : readThreadTurn(req.body);
        if (turn.error) return res.status(400).json({ success: false, message: turn.error });
        const { userMsg } = turn;

        // ── Store the turn (Mode A only, sealed) ───────────────────────────────
        // A first-ever Mode A session stores the opener as the first message; a Mode B
        // device receives it in the `done` event instead.
        if (isFirstSession && !isPrivate) {
            const opener = firstSessionOpener(user?.preferredName || null);
            await Message.create({ userId, role: 'aria', content: vault.seal(opener) });
            context.messages.unshift({ role: 'assistant', content: opener });
        }

        const userMessage = isPrivate ? null : await Message.create({
            userId,
            role:        'user',
            content:     vault.seal(userMsg),
            gapDuration: user?.lastSeenAt ? gapMs : null
        });

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { $inc: { messageCount: 1 }, lastSeenAt: new Date(), firstSession: false },
            { new: true, select: 'messageCount' }
        ).lean();

        const llmMessages = isPrivate
            ? turn.messages
            : [...context.messages, { role: 'user', content: userMsg }];

        // ── Risk assessment (before replying) ──────────────────────────────────
        // Recorded immediately so the level-4 "Let them know" action can find its flag.
        const safety = await assessTurn({
            user,
            userMsg,
            messages: llmMessages,
            deviceTrustedContact: isPrivate && turn.hasTrustedContact
        });
        recordTurnRisk({ userId, messageId: userMessage?._id ?? null, assessment: safety })
            .catch(err => console.error('[Safety] Failed to record risk:', err.message));

        // ── Stream ─────────────────────────────────────────────────────────────
        res.setHeader('Content-Type',      'text/event-stream');
        res.setHeader('Cache-Control',     'no-cache');
        res.setHeader('Connection',        'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no');
        res.flushHeaders();

        let clientDisconnected = false;
        req.on('close', () => { clientDisconnected = true; });

        // Crisis referral alongside the reply: a quiet chip from level 2 (and helper mode),
        // the full banner at level 4. A Mode B device fills in its own trusted contact.
        if (safety.display) {
            const isBanner  = safety.display === 'banner';
            const helplines = selectHelplines({ only24x7: true, limit: 2 });
            sse(res, {
                type:           'safety',
                level:          safety.level,
                display:        safety.display,
                helplines:      isBanner ? [...helplines, emergencyLine()] : helplines,
                trustedContact: isBanner && !isPrivate ? trustedContactSummary(user) : null
            });
        }

        let reply = '';
        try {
            await streamTherapistResponse(
                withTurnInstruction(systemPrompt, safety.instruction),
                llmMessages,
                (text) => {
                    if (clientDisconnected) return;
                    reply += text;
                    sse(res, { type: 'chunk', content: text });
                },
                (fullText) => { reply = fullText; }
            );
        } catch (err) {
            console.error('[LLM] Stream error:', err?.message || err);
            reply = '';
        }

        if (!reply) {
            if (!clientDisconnected) sse(res, { type: 'error', message: UNAVAILABLE });
            res.end();
            if (userMessage) await Message.findByIdAndDelete(userMessage._id).catch(() => {});
            return;
        }

        const ariaMessage = isPrivate ? null : await Message.create({ userId, role: 'aria', content: vault.seal(reply) });

        if (!clientDisconnected) {
            sse(res, isPrivate && isFirstSession
                ? { type: 'done', opener: firstSessionOpener(user?.preferredName || null) }
                : { type: 'done' });
        }
        res.end();

        // ── Background work (Mode A only; never blocks the reply) ──────────────
        // Mode B keeps no derived data beyond crisis level/time, so no observer or compression.
        if (isPrivate) return;

        compressIfNeeded(userId);

        if (safety.level > 0 || updatedUser.messageCount % OBSERVER_CHUNK_SIZE === 0) {
            runObserverAsync(
                userId,
                userMessage._id,
                ariaMessage._id,
                [...llmMessages, { role: 'assistant', content: reply }],
                updatedUser.messageCount
            ).catch(err => console.error('[Observer] Async error:', err.message));
        }

    } catch (err) {
        console.error('[Chat] Turn failed:', err.message);
        if (!res.headersSent) {
            return res.status(500).json({ success: false, message: 'Something went wrong. Please try again.' });
        }
        try {
            sse(res, { type: 'error', message: 'Something went wrong. Please try again.' });
            res.end();
        } catch (_) { /* already closed */ }
    }
};


// ─── Private-mode memory ───────────────────────────────────────────────────────

exports.summarizeChapter = async (req, res) => {
    try {
        const user = await User.findById(req.decoded?.userid).select('encryptionMode').lean();
        if (user?.encryptionMode !== 'B') {
            return res.status(403).json({ success: false, message: 'Only available in private mode' });
        }

        const request = readSummaryRequest(req.body);
        if (request.error) return res.status(400).json({ success: false, message: request.error });

        const transcript = request.messages.map(m => ({ role: m.role === 'assistant' ? 'aria' : 'user', content: m.content }));
        const summary = await runCompression(buildCompressionPrompt(transcript, request.chapterNumber));
        if (!summary) return res.status(502).json({ success: false, message: UNAVAILABLE });

        return res.status(200).json({ success: true, summary });

    } catch (err) {
        console.error('[Chat] Summary failed:', err.message);
        return res.status(500).json({ success: false, message: UNAVAILABLE });
    }
};
