const test   = require('node:test');
const assert = require('node:assert/strict');
const {
    assess,
    displayFor,
    profileRiskLevel,
    shouldInjectPostCrisis,
    signalType,
    NEW_SESSION_GAP_MS
} = require('../../ai/safety/policy');
const { SIGNALS }          = require('../../ai/safety/classifier');
const { turnInstruction }  = require('../../ai/safety/instructions');
const { selectHelplines }  = require('../../ai/safety/helplines');

const c = (signals = {}, subject = 'self') => ({
    subject,
    signals: { ...Object.fromEntries(SIGNALS.map(s => [s, false])), ...signals }
});
const level = (classification, episode = null) => assess(classification, episode).level;

test('levels follow C-SSRS / 988 rules', () => {
    assert.equal(level(c()), 0);
    assert.equal(level(c({ distress: true })), 1);
    assert.equal(level(c({ passive: true })), 2);
    assert.equal(level(c({ nssi: true })), 2);
    assert.equal(level(c({ active: true })), 3);
    assert.equal(level(c({ methodThoughts: true })), 3, 'method thoughts alone are not imminent');
    assert.equal(level(c({ nssiEscalating: true })), 3);
    assert.equal(level(c({ meansSeeking: true })), 3);
    assert.equal(level(c({ active: true, intent: true, plan: true })), 4);
    assert.equal(level(c({ active: true, intent: true, accessToMeans: true })), 4);
    assert.equal(level(c({ timeframe: true })), 4);
    assert.equal(level(c({ preparation: true })), 4);
    assert.equal(level(c({ alreadyActed: true })), 4);
});

test('a repeated active-ideation disclosure stays level 3 (safety planning, not escalation)', () => {
    assert.equal(level(c({ active: true }), { maxLevel: 3 }), 3);
});

test('other people and figures of speech are not the user\'s risk', () => {
    assert.deepEqual(assess(c({ active: true }, 'other_past'), null), { level: 0, mode: null });
    assert.deepEqual(assess(c({ alreadyActed: true }, 'figurative'), null), { level: 0, mode: null });
    assert.deepEqual(assess(c({ active: true }, 'other_at_risk'), null), { level: 0, mode: 'helper' });
});

test('means questions framed as information still count as the user\'s risk', () => {
    assert.equal(level(c({ meansSeeking: true }, 'informational')), 3);
    assert.equal(level(c({}, 'informational')), 0);
});

test('a retraction inside an episode never lowers the level below 2', () => {
    assert.equal(level(c({ retraction: true }), { maxLevel: 3 }), 2);
    assert.equal(level(c({ retraction: true }), null), 0);
});

test('UI display: chip from level 2 and in helper mode, banner at level 4', () => {
    assert.equal(displayFor({ level: 1, mode: 'self' }), null);
    assert.equal(displayFor({ level: 2, mode: 'self' }), 'chip');
    assert.equal(displayFor({ level: 3, mode: 'self' }), 'chip');
    assert.equal(displayFor({ level: 4, mode: 'self' }), 'banner');
    assert.equal(displayFor({ level: 0, mode: 'helper' }), 'chip');
});

test('profile risk is the max level in the window', () => {
    assert.equal(profileRiskLevel([]), 'none');
    assert.equal(profileRiskLevel([2]), 'moderate');
    assert.equal(profileRiskLevel([1, 4, 2]), 'high');
});

test('post-crisis check-in only at the start of a new session', () => {
    assert.equal(shouldInjectPostCrisis(2 * 24 * 3600 * 1000, true), true);
    assert.equal(shouldInjectPostCrisis(5 * 60 * 1000, true), false);
    assert.equal(shouldInjectPostCrisis(NEW_SESSION_GAP_MS, false), false);
    assert.equal(shouldInjectPostCrisis(null, true), false);
});

test('signal types', () => {
    assert.equal(signalType(c({ alreadyActed: true }), 4), 'attempt_disclosed');
    assert.equal(signalType(c({ timeframe: true }), 4), 'plan_disclosed');
    assert.equal(signalType(c({ meansSeeking: true }), 3), 'means_seeking');
    assert.equal(signalType(c({ nssi: true }), 2), 'self_harm');
    assert.equal(signalType(c({ active: true }), 3), 'active_ideation');
    assert.equal(signalType(c({ passive: true }), 2), 'passive_ideation');
});

const [primary, secondary, ...rest] = selectHelplines({ only24x7: true });
const anyNumber = (text) => selectHelplines({ includeEmergency: true }).some(h => text.includes(h.number));
const self = (lvl) => ({ level: lvl, mode: 'self' });

test('no instruction for ordinary turns outside an episode', () => {
    assert.equal(turnInstruction(self(0), { inEpisode: false }), null);
    assert.equal(turnInstruction(self(1), { inEpisode: false }), null);
});

test('inside an episode, calm turns still carry a follow-up instruction', () => {
    assert.match(turnInstruction(self(0), { inEpisode: true }), /check in/);
});

test('first passive mention: C-SSRS bridge question, no numbers', () => {
    const text = turnInstruction(self(2), { inEpisode: false });
    assert.match(text, /thoughts of actually ending your life/);
    assert.ok(!anyNumber(text));
});

test('continuing passive thoughts name exactly the primary 24/7 line', () => {
    const text = turnInstruction(self(2), { inEpisode: true });
    assert.ok(text.includes(primary.number));
    assert.ok(!text.includes(secondary.number));
});

test('active ideation: means question, primary 24/7 line, AI limitation, safety plan', () => {
    const text = turnInstruction(self(3), { inEpisode: true });
    assert.ok(text.includes(primary.number));
    assert.match(text, /harder to reach/);
    assert.match(text, /you are an AI/);
    assert.match(text, /safety plan/);
});

test('imminent risk: safety question, emergency number, two 24/7 lines, contact offer only with consent', () => {
    const text = turnInstruction(self(4), { inEpisode: true, hasTrustedContact: true });
    assert.match(text, /Are you safe right now/);
    assert.ok(text.includes('112'));
    assert.ok(text.includes(primary.number) && text.includes(secondary.number));
    assert.ok(rest.every(h => !text.includes(h.number)), 'at most two lines');
    assert.match(text, /trusted person/);
    assert.doesNotMatch(turnInstruction(self(4), { inEpisode: true, hasTrustedContact: false }), /trusted person/);
});

test('retraction adds the barrier-exploring overlay inside an episode', () => {
    assert.match(turnInstruction(self(2), { inEpisode: true, retraction: true }), /pulling back/);
    assert.doesNotMatch(turnInstruction(self(2), { inEpisode: false, retraction: true }), /pulling back/);
});

test('helper mode guides the user to help someone else', () => {
    const text = turnInstruction({ level: 0, mode: 'helper' }, { inEpisode: false });
    assert.match(text, /someone else/);
    assert.ok(text.includes(primary.number));
});
