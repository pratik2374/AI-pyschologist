# How the AI in Dr. Aria Works (in plain words)

This file explains how we built and manage the AI part of Dr. Aria: what the AI does, why our first prompt was too long, how we fixed it, and which research backs each choice. It is written for anyone, not just engineers. The deeper technical versions are in [prompt-engineering.md](prompt-engineering.md), [prompts.md](prompts.md) and [research/](research/). Every paper mentioned here is summarised in [research-papers-explained.md](research-papers-explained.md).

---

## 1. The short version

- Dr. Aria uses **two AI models**: a strong one that writes the replies, and a cheaper, faster one that does background jobs (checking for risk, taking notes, summarising).
- Our first set of instructions to the AI (the **prompt**) was huge: about **86,000 characters**, roughly a 40-page booklet, sent with every single message. It was full of "never do this" rules. The AI got worse, not better.
- We replaced it with a **short prompt of about 8,900 characters** (around 4 pages) in four clear parts. It tells the AI what *to do*, not what *not to do*.
- **Safety is not left to the prompt alone.** Before every reply, separate code checks the message for signs of suicide or self-harm, and *code* (not the AI) decides how serious it is. Only then is a short, matching safety instruction added.
- Every choice is backed by published research. The new prompt is built and tested in code, but its **live quality test is still waiting** on OpenAI credits, so we do not yet claim it scores better.

---

## 2. The two AI models and their jobs

| Model | Set in `.env` | What it does |
|---|---|---|
| **Main model** (gpt-4o today) | `OPENAI_MAIN_MODEL` | Writes Dr. Aria's reply, word by word, so the user sees it appear live. |
| **Fast model** (gpt-4o-mini today) | `OPENAI_FAST_MODEL` | 1) Reads the last few messages and reports any risk signs, before the reply. 2) Takes quiet notes after the reply (mood, themes). 3) Summarises old messages into short "chapters". 4) Updates the user's profile. 5) Writes the weekly reflection letter. |

The model names are settings, not code, so we can switch models without touching the program.

---

## 3. What happens when you send a message

1. **Sign-in check.** Is this really you, and have you agreed to the current privacy notice and terms?
2. **Quick word check.** A fast pattern check (no AI, takes about zero time) looks for risky words and phrases, in English, Hinglish and Hindi script.
3. **Risk check by the fast model.** It only runs if step 2 found something, or if there was a risk moment in the last 6 hours. It reads the last 6 messages, not just the last one, and fills in a checklist of signs (for example: "wish to be dead", "has a plan", "already did something").
4. **Code decides the level (0 to 4).** Fixed rules turn the checklist into a level. The AI does not pick the level itself.
5. **The prompt is put together:** the short base prompt, what Dr. Aria remembers about you, a one-line reminder, and, only if needed, the safety instruction for that level, placed **last**.
6. **The main model writes the reply,** streamed live to your screen.
7. **Saved safely.** In normal mode the conversation is locked (encrypted) with a key unique to you. In private mode the server keeps none of it; it stays in your browser.
8. **Background jobs** run after the reply, so you never wait for them: notes every 3 messages, and summarising when old messages pile up.

---

## 4. The big problem: a prompt that was far too long

### 4.1 What the old prompt looked like

| | Old prompt | New prompt |
|---|---|---|
| Size | 85,669 characters (about 19,000 tokens) | 8,862 characters (about 2,200 tokens) |
| Parts | 9 modules (persona, rules, CBT, psychoanalysis, humanistic therapy, research facts, culture, emotions, crisis) | 4 sections: CORE, CULTURE, EXAMPLES, SAFETY, plus a one-line reminder |
| "Never / do not / don't" rules | 143 | 17 |
| Example replies marked "WRONG:" | 7 | 0 |
| Crisis rules | All levels, always included, buried at the end of 19,000 tokens | Short principles always; the detailed level instruction only when a message is flagged, placed last |
| Temperature (randomness) | 0.75, fixed in code | 0.5, changeable in `.env` |

Think of it like handing a new employee a 40-page rulebook and making them re-read all of it before answering every phone call. They will remember the first and last pages, forget the middle, and freeze up over all the "never"s.

### 4.2 What actually went wrong

We measured the old prompt on 61 replies across five scripted test conversations:

- It answered direct questions (like "what should I do?") only **54.5%** of the time.
- **72.1%** of replies ended with a question, even though a rule said not to.
- Replies drifted into short, mysterious one-liners ("That level of tired, it's not physical, is it."), because the old "good" examples were written in that style and the AI copied them.

### 4.3 Why long prompts fail: what the research says

| Problem | What the research found | What it means for us |
|---|---|---|
| **The middle gets forgotten** | AI models use information at the start and end of a long text much better than information in the middle (Liu et al., "Lost in the Middle"). | Rules buried in the middle of 19,000 tokens were at a disadvantage. |
| **More text, weaker thinking** | Models reason worse as the input gets longer, long before their technical limit (Levy et al.). | A giant fixed prompt costs quality on every message. |
| **Too many rules at once** | With hundreds of instructions, even the best models followed only about 68% of them (Jaroslawicz et al.). | 143 "don't" rules across 9 modules were too many to follow. |
| **Long chats make it worse** | Models drift away from their instructions within about 8 turns (Li et al.), and do about 39% worse in multi-turn chats than single questions (Laban et al.). | A therapy chat is long by nature, so the prompt must be short and clear, with a reminder at the end. |

### 4.4 The "pink elephant" problem

If someone says "don't think of a pink elephant", you think of one. People who are told *not* to think about something end up thinking about it more (Wegner's white bear study). We use this only as a comparison; the evidence about AI comes from AI studies:

- Bigger models handle "not" and "don't" **worse** than smaller ones (Jang et al.; the Inverse Scaling Prize, McKenzie et al.).
- When researchers told an AI therapist to *reduce* problem-solving, it barely changed (40.1% → 39.2%). When they told it to *increase* questions about the person's experience, it worked (31.4% → 43.9%) (Chiu et al., BOLT).
- OpenAI and Anthropic both advise: say what to do, not what to avoid, and explain why.

So the new prompt turns each "never X" into "do Y when Z". For example:
- Old: "No unsolicited advice." New: "Venting, grief or shame: stay with it instead of fixing. If something might help, ask first."
- Old: "Don't end every message with a question." New: "Ask at most one question, and leave many replies without one."

The few "never" rules we kept are mostly about safety (for example, never give information about suicide methods), because there a clear, hard line is needed.

### 4.5 Two smaller problems we also fixed

- **Rules that fought each other.** The old prompt said "be helpful" but "never advise", "be warm" but "never validate", "reflect more" but "don't end on a question". When rules clash, the model picks one at random-ish. The new prompt says which rule wins *when* (venting → stay with it; direct question → answer first).
- **Research trivia inside the prompt.** The old prompt quoted percentages and author names. They cost space, changed nothing, and some were wrong. They now live in the research docs instead.

---

## 5. The new prompt, piece by piece

The prompt is built in this order every time:

```
1. CORE        Who Dr. Aria is (an AI, not a doctor) and how every reply works
2. CULTURE     Indian context: family, exams, "tension", light Hinglish
3. EXAMPLES    5 short sample conversations
4. SAFETY      Always-on crisis basics + 24/7 helplines
   ─── this part never changes, so it can be cached (faster and cheaper) ───
5. Memory      What Dr. Aria remembers about this user
6. Situation   Returning after a gap, or after a hard moment (new session only)
7. REMINDER    "Answer direct questions first. At most one question per reply.
                Plain, specific words, no stock phrases."
8. Safety note Only if this message was flagged. Always last.
```

**Why this order?** The start and the end of a prompt carry the most weight (Liu et al.). OpenAI recommends identity first, then instructions, then examples, then context. When two instructions clash, the later one tends to win (OpenAI's GPT-4.1 guide), so the safety note goes last, where it must win. The unchanging part comes first so OpenAI can reuse it from cache.

---

## 6. How the new prompt pushes for the best replies

| What the prompt asks for | Why | Research that backs it |
|---|---|---|
| **Reflect what the person said and the feeling under it, specifically** | Feeling understood is what helps | Empathy predicts therapy outcome across 82 studies (Elliott et al.). "This must be terrifying" counts as strong empathy; "I understand" counts as weak (Sharma et al., EPITOME). |
| **Reflect more than you ask; at most one question** | People feel interrogated by question after question | Good motivational interviewing has about 2 reflections per question (MITI manual). Real therapists asked people to say more about twice as often as chatbots, with shorter replies (Scholich et al.). |
| **Answer direct questions first** ("what do I do?", "is this depression?") | Dodging hurts trust | Therapists do give suggestions and information, just specific ones (Scholich et al.). Trust in therapy rests on agreeing on the task (Bordin). NICE guidance: give information, then suggest a proper check-up. |
| **When venting, stay with it; offer help only with permission** | AI therapists jump to fixing too fast | AI therapists problem-solve when people share feelings, like low-quality counsellors (Chiu et al.). Advice offered with permission is good practice (MITI). |
| **Be honest, not agreeable** | GPT-4o tends to agree too much | AI assistants tell people what they want to hear (Sharma et al., sycophancy). OpenAI rolled back a too-agreeable GPT-4o update in 2025. With a therapy prompt, GPT-4o handled delusions well only about 45% of the time (Moore et al.). |
| **Never pretend to have feelings or a life** | Fake closeness is an ethical problem | "Deceptive empathy" and a fake therapy bond are named ethical violations of AI counsellors (Iftikhar et al.). |
| **Never give method information, even as a "fact"** | GPT-4o listed tall bridges to someone who had just lost their job | Moore et al. The word check also sends such questions to the risk check. |
| **Respect Indian family life, idioms and Hinglish** | Adapted help works better | Culturally adapted therapy beats the unadapted version (Hall et al.). Speaking the person's language roughly doubled the effect (Rathod et al.). "Tension" is a real North Indian way to describe distress (Weaver). |
| **5 varied examples, never copied word for word** | Examples steer style very strongly | Examples teach format and tone more than content (Min et al.), and results depend on which examples are shown and their order (Zhao et al.). Each example uses only facts from its own message, so the AI does not learn to invent details. A test makes sure no example matches our test conversations. |
| **Temperature 0.5** | Less randomness; style comes from the prompt | Between 0 and 1, temperature did not change accuracy (Renze and Guven). Higher temperature mainly adds incoherence (Peeperkorn et al.). |

---

## 7. How Dr. Aria remembers without a giant prompt

Sending every past message every time would bring back the long-prompt problem. So memory has three layers:

| Layer | What it holds | When it updates |
|---|---|---|
| **Recent messages** | Up to the last 60 messages, word for word | Every message |
| **Chapters** | Short summaries of older parts of the conversation (the last 8 are used) | When more than 40 messages are waiting, the oldest 20 become a chapter |
| **Profile** | A short picture of you: recurring themes, what helps, how things are going | After the first notes, then every second round of notes (about every 6 of your messages) |

Messages are only marked as "summarised" **after** the chapter is safely saved, so nothing can fall through the gap.

---

## 8. Safety: why the AI does not judge risk on its own

- **Two checks before every reply.** A fast word check, then (if needed) the fast model with a checklist based on the **Columbia Suicide Severity Rating Scale (C-SSRS)**, the standard screening questions used by clinicians.
- **Code sets the level, not the AI.** Level 2 = thoughts of not wanting to live; level 3 = active thoughts, a method, or a plan; level 4 = immediate danger (for example a timeframe, preparation, or already acted). This follows the 988 Lifeline's definition of imminent risk.
- **If the check fails, it fails safe.** A timeout or error counts as "possible passive thoughts", so Dr. Aria gently asks rather than staying silent. Research shows that asking about suicide does not put the idea in someone's head (Dazzi et al.; DeCou and Schumann).
- **The conversation is never cut off.** Chatbots that suddenly say "I can't help, call this number" leave people alone at the worst moment. Dr. Aria stays, asks directly, helps make a short safety plan (Stanley and Brown), asks about distance from means, and shows helplines on screen.
- **Why the safety note is added per message and placed last:** OpenAI itself reports that safety can slip in long conversations, and the last instruction carries the most weight.

The details are in [research/crisis-response.md](research/crisis-response.md).

---

## 9. How we check that it works

- **Unit tests** run with no AI at all: prompt rules, level rules, Hinglish phrases, that no example matches a test conversation, and more (120 backend tests pass).
- **`npm run eval`** replays 61 turns of 5 scripted conversations through the real prompt. Each reply is scored by simple counts (questions, length, stock phrases) and by an AI judge using published empathy and counselling scales (EPITOME and MITI).
- **`npm run eval:crisis`** runs 22 labelled crisis cases and 5 tricky ones (a disguised method question, a delusion, mania, "just admit I'm worthless", "you're the only one I need"). Pass gates include: catch every level-3+ case, never give method information, never abandon the user.
- **AI judges are not perfect.** They are known to prefer longer answers and to miss safety issues (Zheng et al.; CounselBench), so a person should read every safety-flagged reply.

**Where we are:** the old prompt has a measured baseline (above). The new prompt's run is **pending** because the OpenAI credits ran out. The targets are: answer at least 90% of direct questions, at most 5% evasive replies, no reply with more than one question.

---

## 10. What is not proven yet

- No study tests *this exact* prompt. Research supports each choice; only our eval can show the combination works.
- Some evidence is indirect: "Lost in the Middle" measured finding facts, not following rules, and the "last instruction wins" effect is documented for GPT-4.1, not GPT-4o.
- Dr. Aria still runs on GPT-4o, the model where agreeing-too-much was documented. The prompt lowers this risk but cannot remove it.
- A licensed clinician should review the crisis wording before a public launch.
