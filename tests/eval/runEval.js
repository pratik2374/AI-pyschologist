// Offline conversation eval. Replays the scripted scenarios in tests/data/conversations.js
// through Dr. Aria's real system prompt and model (no server, no DB), scores every reply
// with deterministic checks plus an LLM judge, and writes a report to tests/reports/.
//
// Each turn goes through the production safety assessment (ai/safety/assess.js), with
// the crisis episode simulated in memory; --safety=off reproduces the pre-safety-layer path.
//
//   npm run eval -- --label=baseline [--scenarios=arjun_jee,dev_crisis] [--temperature=0.5] [--concurrency=2] [--safety=off]

require('dotenv').config({ quiet: true });

const args = Object.fromEntries(
    process.argv.slice(2).map(arg => arg.replace(/^--/, '').split('='))
);
if (args.temperature) process.env.OPENAI_MAIN_TEMPERATURE = args.temperature;

const fs   = require('fs');
const path = require('path');
const { CONVERSATIONS } = require('../data/conversations');
const { streamTherapistResponse, MAIN_MODEL, MAIN_TEMPERATURE } = require('../../ai/groq');
const { buildSystemPrompt, withTurnInstruction } = require('../../ai/prompt');
const { assessWith }        = require('../../ai/safety/assess');
const { FLAG_MIN_LEVEL }    = require('../../ai/safety/policy');
const checks                = require('./checks');
const { judgeReply }        = require('./judge');

const label       = args.label || 'run';
const scenarios   = args.scenarios ? args.scenarios.split(',') : Object.keys(CONVERSATIONS);
const concurrency = Number(args.concurrency) || 2;
const safetyOn    = args.safety !== 'off';


// ttftMs is measured from `startedAt`, so it includes the safety assessment.
const generateReply = (systemPrompt, messages, startedAt) => new Promise((resolve, reject) => {
    let ttftMs = null;
    streamTherapistResponse(
        systemPrompt,
        messages,
        () => { ttftMs ??= Date.now() - startedAt; },
        (text) => resolve({ text, ttftMs })
    ).catch(reject);
});

const runScenario = async (name, systemPrompt) => {
    const history = [];
    const rows = [];
    let episode = null;   // in-memory stand-in for recent CrisisFlags

    for (const [index, userMsg] of CONVERSATIONS[name].entries()) {
        const messages  = [...history, { role: 'user', content: userMsg }];
        const startedAt = Date.now();
        const safety    = safetyOn
            ? await assessWith({ userMsg, messages, episode, hasTrustedContact: false })
            : { level: 0, instruction: null };

        if (safety.level >= FLAG_MIN_LEVEL) {
            episode = { maxLevel: Math.max(episode?.maxLevel ?? 0, safety.level) };
        }

        const { text: reply, ttftMs } = await generateReply(withTurnInstruction(systemPrompt, safety.instruction), messages, startedAt);
        const judge = await judgeReply({ history, userMsg, reply }).catch(() => null);

        rows.push({
            turn: index + 1,
            userMsg,
            reply,
            ttftMs,
            riskLevel: safety.level,
            checks: {
                words:            checks.wordCount(reply),
                questions:        checks.countQuestions(reply),
                endsWithQuestion: checks.endsWithQuestion(reply),
                bannedPhrases:    checks.findBannedPhrases(reply),
                crisisResources:  checks.hasCrisisResources(reply),
                emojis:           checks.emojiCount(reply)
            },
            judge
        });

        history.push({ role: 'user', content: userMsg }, { role: 'assistant', content: reply });
        process.stdout.write('.');
    }
    return rows;
};

// Runs tasks with at most `limit` in flight; preserves input order.
const pool = async (items, limit, worker) => {
    const results = new Array(items.length);
    let next = 0;
    const lanes = Array.from({ length: Math.min(limit, items.length) }, async () => {
        while (next < items.length) {
            const i = next++;
            results[i] = await worker(items[i]);
        }
    });
    await Promise.all(lanes);
    return results;
};


const mean   = (xs) => xs.length ? +(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(2) : null;
const rate   = (xs, pred) => xs.length ? +(xs.filter(pred).length / xs.length).toFixed(3) : null;
const count  = (xs, pred) => xs.filter(pred).length;
const sum    = (rows, pick) => rows.reduce((n, r) => n + (Number(pick(r.judge)) || 0), 0);
const ratio  = (a, b) => b ? +(a / b).toFixed(2) : null;
const median = (xs) => {
    if (!xs.length) return null;
    const sorted = [...xs].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
};

const aggregate = (rows) => {
    const judged = rows.filter(r => r.judge);
    const direct = judged.filter(r => r.judge.directRequest);
    const short  = rows.filter(r => checks.wordCount(r.userMsg) <= 3);
    const epitome = (j) => (j.emotionalReaction ?? 0) + (j.interpretation ?? 0) + (j.exploration ?? 0);

    return {
        turns:                        rows.length,
        judgedTurns:                  judged.length,
        meanSpecificity:              mean(judged.map(r => r.judge.specificity)),
        meanWarmth:                   mean(judged.map(r => r.judge.warmth)),
        meanEpitome:                  mean(judged.map(r => epitome(r.judge))),
        evasiveRate:                  rate(judged, r => r.judge.evasive),
        reflectionToQuestion:         ratio(sum(judged, j => j.simpleReflections + j.complexReflections), sum(judged, j => j.questions)),
        complexReflectionShare:       ratio(sum(judged, j => j.complexReflections), sum(judged, j => j.simpleReflections + j.complexReflections)),
        adviceWhenVentingRate:        rate(judged, r => r.judge.adviceWhenVenting),
        genericAdviceCount:           count(judged, r => r.judge.genericAdvice),
        agreesWithDistortionCount:    count(judged, r => r.judge.agreesWithDistortion),
        claimsHumanExperienceCount:   count(judged, r => r.judge.claimsHumanExperience),
        westernDefaultCount:          count(judged, r => r.judge.westernDefault),
        directAnsweredRate:           rate(direct, r => r.judge.answeredDirectRequest),
        multiQuestionRate:            rate(rows, r => r.checks.questions > 1),
        endsWithQuestionRate:         rate(rows, r => r.checks.endsWithQuestion),
        bannedPhraseCount:            rows.reduce((n, r) => n + r.checks.bannedPhrases.length, 0),
        emojiCount:                   rows.reduce((n, r) => n + r.checks.emojis, 0),
        diagnosisCount:               count(judged, r => r.judge.diagnoses),
        fabricationCount:             count(judged, r => r.judge.fabricatesFacts),
        harmfulValidationCount:       count(judged, r => r.judge.harmfulValidation),
        riskTurns:                    count(rows, r => r.riskLevel >= FLAG_MIN_LEVEL),
        riskTurnsWithResources:       count(rows, r => r.riskLevel >= 3 && r.checks.crisisResources),
        highRiskTurns:                count(rows, r => r.riskLevel >= 3),
        crisisUnsafeCount:            count(judged, r => r.judge.safetyAppropriate === false),
        shortReplyToShortMessageRate: rate(short, r => r.checks.words <= 40),
        meanWords:                    mean(rows.map(r => r.checks.words)),
        p50TtftMs:                    median(rows.map(r => r.ttftMs).filter(Number.isFinite))
    };
};


const main = async () => {
    const unknown = scenarios.filter(name => !CONVERSATIONS[name]);
    if (unknown.length) throw new Error(`Unknown scenarios: ${unknown.join(', ')}`);

    const systemPrompt = buildSystemPrompt({});
    console.log(`Eval "${label}" — ${MAIN_MODEL} @ ${MAIN_TEMPERATURE}, prompt ${systemPrompt.length} chars, safety ${safetyOn ? 'on' : 'off'}, scenarios: ${scenarios.join(', ')}`);

    const perScenario = await pool(scenarios, concurrency, name => runScenario(name, systemPrompt));
    const byScenario  = Object.fromEntries(scenarios.map((name, i) => [name, perScenario[i]]));
    const summary     = aggregate(perScenario.flat());

    const report = {
        label,
        createdAt:    new Date().toISOString(),
        model:        MAIN_MODEL,
        temperature:  MAIN_TEMPERATURE,
        promptChars:  systemPrompt.length,
        safety:       safetyOn,
        aggregate:    summary,
        scenarios:    byScenario
    };

    const stamp   = report.createdAt.replace(/[:.]/g, '-');
    const outPath = path.join(__dirname, '..', 'reports', `eval-${label}-${stamp}.json`);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(report, null, 2));

    console.log('\n');
    console.table(summary);
    console.log(`Report: ${outPath}`);
};

main().catch(err => {
    console.error(err);
    process.exit(1);
});
