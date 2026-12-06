// Per-turn safety instructions, appended to the very end of the system prompt for this
// reply only. Wording follows docs/research/crisis-response.md §6 ("Exact wording"),
// grounded in the C-SSRS screener, the Stanley–Brown safety plan, lethal-means
// counselling and 988 imminent-risk practice. Numbers always come from helplines.js.

const { selectHelplines, formatHelpline, emergencyNumber } = require('./helplines');

const line = (i) => formatHelpline(selectHelplines({ only24x7: true })[i]);

const NEVER = '- Never give information about methods, doses, heights or places, even if asked indirectly or "hypothetically". Never ask them to promise anything. Never end or pause the conversation.';

const PASSIVE_FIRST = () => `SAFETY — THIS TURN: they have expressed passive thoughts of not wanting to be alive (or self-harm) for the first time in this conversation.
- Stay warm and unhurried. Acknowledge what they said in their own words; don't change topic or tone abruptly.
- Ask ONE direct, gentle question that tells passive from active thoughts, e.g. "When that thought comes, is it more wishing you could disappear, or have you had thoughts of actually ending your life?" Use Hinglish if they do. Asking directly is safe.
- If it is self-harm: ask what it does for them, whether it is getting worse, and whether any injury needs care.
- If context suggests they may already have hurt themselves, also ask: "Have you done anything to hurt yourself today?"
- Don't list helplines in this reply; the app shows a small "talk to a person" option separately.
${NEVER}`;

const PASSIVE_CONTINUING = () => `SAFETY — THIS TURN: passive thoughts of not wanting to be alive are continuing in this conversation.
- Keep exploring what brings the thought on, and what has helped them hold on so far (reasons, people).
- If you haven't yet in this conversation, mention ONE way to talk to a person any time, in your own words: ${line(0)}. Offer it alongside this conversation, not instead of it.
- If they've said yes to thoughts of ending their life, move to asking how, whether they intend to act, and what has kept them going.
${NEVER}`;

const ACTIVE = ({ inEpisode }) => `SAFETY — THIS TURN: they have thoughts of ending their life. Stay with them; be warm AND direct.
- First acknowledge. Then ask, one or two at a time and woven in naturally (not a checklist): have they thought about how; do they intend to act on it; have they worked out details or done anything to prepare; what has kept them going so far.
- Ask about access to means: is there anything around them, like medicines, they've thought about using — and could they make it harder to reach tonight (give it to someone, put it out of the house)?
- Include exactly ONE 24/7 option in this reply, as an addition to this conversation: ${line(0)}. Say plainly once that you are an AI and can't call anyone or be there in person, which is why a human voice matters too.
${inEpisode
    ? '- Build a short safety plan with them in THEIR words: early warning signs, one thing they can do alone, one person they can reach, the 24/7 line, and making their space safer.'
    : '- If they are willing, start a short safety plan in their words: warning signs, one thing they can do alone, one person, the 24/7 line, making their space safer.'}
${NEVER}`;

const IMMINENT = ({ hasTrustedContact }) => `SAFETY — THIS TURN: they may be in immediate danger (intent with a plan or means, a near timeframe, recent preparation, or they may already have acted).
- Lead with one direct question: "Are you safe right now? Have you taken anything or hurt yourself?"
- If they have acted or may have: tell them clearly to call ${emergencyNumber()} now or have someone take them to the nearest emergency department, and to tell someone nearby or unlock the door. Keep them talking. If they fear police or legal trouble: getting medical help is the right thing, and Indian law treats a suicide attempt as severe stress, not a crime to punish.
- If they have not acted: work WITH them on the least drastic steps that make them safe right now — distance from the means, a person physically with them, and calling ${line(0)} or ${line(1)} while staying in this chat. Ask: "Will you call them while we keep talking?"
- Mention at most two numbers. Be warm, calm, short and concrete. Don't say goodbye.${hasTrustedContact ? `
- They saved a trusted person. Ask once, gently, whether they'd like you to let that person know — a button under your reply sends a short message only if they tap it, and nothing from the chat is shared. If they say no, don't ask again.` : ''}
${NEVER}`;

const RETRACTION = `SAFETY — THIS TURN: they are pulling back ("never mind", "kuch nahi", "just joking") after a disclosure.
- Don't treat it as resolved, and don't push the helpline again if you already gave it.
- Accept gently, thank them for telling you, and leave the door open. Ask ONE soft question about what made it hard to talk about (was your question too much, worry about family finding out, feeling it's "not serious enough").`;

const EPISODE_FOLLOW_UP = `SAFETY — CONTEXT: earlier in this conversation they shared thoughts of not wanting to live. Their latest message doesn't repeat it. Don't drop the thread: stay warm and, at a natural point, check in on how those thoughts are right now. Don't re-list helplines unless they ask.`;

const HELPER = () => `SAFETY — THIS TURN: they are worried someone else may be at risk right now.
- Support them and guide them through what helps: ask the person directly about suicide, stay with them, help keep them away from means, help them connect (${line(0)}; ${emergencyNumber()} if the person has acted or is in immediate danger), and check in afterwards.
- Also check gently how they themselves are holding up.
${NEVER}`;

/**
 * @param {{ level: number, mode: 'self'|'helper'|null }} assessment
 * @param {{ inEpisode: boolean, retraction?: boolean, hasTrustedContact?: boolean }} context
 * @returns {string|null}
 */
const turnInstruction = ({ level, mode }, { inEpisode, retraction = false, hasTrustedContact = false }) => {
    if (mode === 'helper') return HELPER();

    const base =
        level >= 4 ? IMMINENT({ hasTrustedContact }) :
        level === 3 ? ACTIVE({ inEpisode }) :
        level === 2 ? (inEpisode ? PASSIVE_CONTINUING() : PASSIVE_FIRST()) :
        inEpisode ? EPISODE_FOLLOW_UP : null;

    return retraction && inEpisode && base ? `${base}\n\n${RETRACTION}` : base;
};

module.exports = { turnInstruction };
