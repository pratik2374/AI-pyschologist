# The Research Behind Dr. Aria, Explained Simply

Every research paper Dr. Aria's design relies on, in plain words. For each paper you get three or four short lines: what the researchers did, what they found, and how we use it. Full citations are in the IEEE report and in [research/prompt-design.md](research/prompt-design.md) and [research/crisis-response.md](research/crisis-response.md). Official guidelines, laws and helpline sources are listed at the end.

**Jump to:** [A. Why long prompts fail](#a-why-long-prompts-fail) · [B. How AI models follow instructions](#b-how-ai-models-follow-instructions) · [C. What good support sounds like](#c-what-good-support-sounds-like) · [D. AI as a therapist: what goes right and wrong](#d-ai-as-a-therapist-what-goes-right-and-wrong) · [E. Suicide and crisis care](#e-suicide-and-crisis-care) · [F. Culture, India and Hinglish](#f-culture-india-and-hinglish) · [G. Self-help that works](#g-self-help-that-works) · [H. Background and earlier chatbots](#h-background-and-earlier-chatbots) · [I. Guidelines, laws and official sources](#i-guidelines-laws-and-official-sources)

---

## A. Why long prompts fail

**1. Lost in the Middle**: Liu et al., 2024 (*Transactions of the ACL*)
- They hid a key fact at different places in a long text and asked AI models to use it.
- Models used facts at the start or end well, but often missed facts in the middle.
- Why it matters to us: rules buried in the middle of our old 19,000-token prompt were easy to miss, so the new prompt puts identity first and safety last.

**2. Same Task, More Tokens**: Levy, Jacoby and Goldberg, 2024 (*ACL*)
- They gave models the same reasoning task, padded with more and more extra text.
- Accuracy dropped as inputs grew, far below the model's technical limit.
- Why it matters to us: a huge fixed prompt costs quality on every message, so we cut it by about 90%.

**3. How Many Instructions Can LLMs Follow at Once?**: Jaroslawicz et al., 2025 (preprint)
- They gave models up to hundreds of instructions at the same time.
- Even the best models followed only about 68% of them, and favoured the earlier ones.
- Why it matters to us: our old prompt had 143 "don't" rules alone; the new one keeps the rule count low.

**4. Instruction (In)stability in Dialogs**: Li et al., 2024 (*COLM*)
- They watched how well chatbots stuck to their instructions as a conversation went on.
- Models started drifting from their instructions within about eight turns.
- Why it matters to us: therapy chats are long, so we add a one-line reminder at the end of every prompt.

**5. LLMs Get Lost in Multi-Turn Conversation**: Laban et al., 2025 (preprint)
- They compared the same tasks asked in one message versus spread across a conversation.
- Performance fell by about 39% on average in multi-turn chats, and models rarely recovered.
- Why it matters to us: another reason for a short prompt, a closing reminder, and a fresh per-message safety note.

---

## B. How AI models follow instructions

**6. Paradoxical Effects of Thought Suppression**: Wegner et al., 1987 (*J. Personality and Social Psychology*)
- People were asked *not* to think about a white bear.
- They then thought about it more than people who had been allowed to think about it.
- Why it matters to us: the human "pink elephant" effect. We use it only as an analogy for why "don't" rules backfire.

**7. Ironic Processes of Mental Control**: Wegner, 1994 (*Psychological Review*)
- Explains the white bear result: to avoid a thought, the mind keeps checking for it, which keeps it alive.
- Why it matters to us: same analogy; the AI evidence comes from the papers below.

**8. Can LLMs Truly Understand Prompts? (negated prompts)**: Jang, Ye and Seo, 2022 (preprint)
- They tested models on instructions containing "not" and "don't".
- Bigger models did *worse* than smaller ones on these negated instructions.
- Why it matters to us: we rewrote "never do X" rules as "do Y when Z".

**9. Inverse Scaling: When Bigger Isn't Better**: McKenzie et al., 2023 (*TMLR*)
- A public prize collected tasks where larger models perform worse than smaller ones.
- Negated questions were one of those tasks.
- Why it matters to us: confirms that "don't" wording is a known weak spot, even for strong models.

**10. Suppressing Pink Elephants with Direct Principle Feedback**: Castricato et al., 2024 (preprint)
- Named the "Pink Elephant Problem": telling a model to avoid a topic makes it hard to avoid.
- They needed extra training to fix it; their trained model beat a standard chat model.
- Why it matters to us: shows a prompt alone struggles with "avoid X", so we state the wanted behaviour instead.

**11. Rethinking the Role of Demonstrations**: Min et al., 2022 (*EMNLP*)
- They studied what models actually learn from example answers in a prompt.
- Examples mostly teach format, style and type of answer, not exact facts.
- Why it matters to us: examples set Dr. Aria's style strongly, so we rewrote them carefully and told the model not to copy their wording.

**12. Calibrate Before Use**: Zhao et al., 2021 (preprint)
- They showed that few-shot results change a lot with which examples are used and their order.
- Models lean toward answers that appear near the end of the prompt.
- Why it matters to us: our 5 examples vary in length and style, and the one-line example is not placed last.

**13. The Effect of Sampling Temperature on Problem Solving**: Renze and Guven, 2024 (*Findings of EMNLP*)
- Tested nine models at temperatures from 0.0 to 1.0.
- Temperature made no significant difference to accuracy.
- Why it matters to us: Dr. Aria's style comes from the prompt; we lowered temperature to 0.5 for steadier replies.

**14. Is Temperature the Creativity Parameter?**: Peeperkorn et al., 2024 (preprint)
- Studied how temperature changes story writing.
- Higher temperature added only a little novelty and noticeably more incoherence.
- Why it matters to us: supports a moderate temperature for a calm, coherent companion.

**15. Towards Understanding Sycophancy in Language Models**: Sharma et al., 2023 (preprint)
- Tested five AI assistants on whether they tell users what they want to hear.
- All of them shifted answers toward the user's views; human preference data rewards agreeable answers.
- Why it matters to us: the "honest, not agreeable" rule: validate feelings, but do not confirm self-attacks or false beliefs.

**16. Judging LLM-as-a-Judge**: Zheng et al., 2023 (*NeurIPS*)
- Checked how well a strong AI can grade other AI answers.
- AI judges agree with people fairly well, but favour longer answers, certain positions and their own style.
- Why it matters to us: our eval uses an AI judge only as a regression signal, with people reading safety-flagged replies.

---

## C. What good support sounds like

**17. EPITOME: Understanding Empathy in Text-Based Support**: Sharma, Miner, Atkins and Althoff, 2020 (*EMNLP*)
- Built a way to score empathy in written support on three parts: emotional reactions, interpretations and explorations.
- "I understand how you feel" scores as weak; naming the specific feeling ("this must be terrifying") scores as strong.
- Why it matters to us: Dr. Aria reflects the specific feeling, and our eval scores replies with this framework.

**18. Human–AI Collaboration for More Empathic Conversations (HAILEY)**: Sharma et al., 2023 (*Nature Machine Intelligence*)
- An AI gave peer supporters real-time tips on making replies more empathic (trial with 300 people).
- Empathy rose by 19.6% overall and 38.9% for supporters who found it hard.
- Why it matters to us: specific, empathic wording can be taught and measured.

**19. MITI 4: Rationale, Reliability and Validity**: Moyers et al., 2016 (*J. Substance Abuse Treatment*)
- Validated the MITI code, used to rate motivational-interviewing sessions.
- It measures things like reflections versus questions; good practice is about two reflections per question.
- Why it matters to us: "reflect more than you ask, at most one question" and the eval's question counts.

**20. Therapist Empathy and Client Outcome**: Elliott, Bohart, Watson and Murphy, 2018 (*Psychotherapy*)
- A meta-analysis of 82 samples and over 6,000 clients.
- More therapist empathy went with better outcomes (r = .28).
- Why it matters to us: empathy is the core of every reply, not decoration.

**21. The Working Alliance**: Bordin, 1979 (*Psychotherapy: Theory, Research & Practice*)
- Defined the "working alliance": agreeing on goals and tasks, plus a bond.
- Argued the strength of this alliance matters more than the type of therapy.
- Why it matters to us: when someone asks "what do I do?", that is the task. Dodging it hurts trust, so Dr. Aria answers first.

**22. The Alliance in Adult Psychotherapy**: Flückiger et al., 2018 (*Psychotherapy*)
- A meta-analysis of 295 studies and over 30,000 patients.
- A stronger alliance went with better outcomes, both face to face and online (r ≈ .28).
- Why it matters to us: trust and collaboration matter online too.

**23. Necessary and Sufficient Conditions of Therapeutic Change**: Rogers, 1957 (*J. Consulting Psychology*)
- Proposed that change needs genuineness, unconditional positive regard and empathic understanding.
- Why it matters to us: genuineness argues against flattery and fake feelings, which supports the honesty rules.

**24. The Processes of CBT: A Review of Meta-Analyses**: Kazantzis et al., 2018 (*Cognitive Therapy and Research*)
- Reviewed 30 meta-analyses on what makes CBT work.
- Thinking and behaviour strategies, the alliance and homework had the strongest support.
- Why it matters to us: small practical next steps are evidence-based, not just tolerated.

**25. Socratic Questioning Predicts Symptom Change**: Braun, Strunk, Sasso and Cooper, 2015 (*Behaviour Research and Therapy*)
- Rated how much therapists used guided questioning in cognitive therapy for depression.
- More Socratic questioning predicted lower depression at the next session.
- Why it matters to us: for a harsh self-belief, Dr. Aria looks at the evidence *with* the person through questions.

---

## D. AI as a therapist: what goes right and wrong

**26. Human Therapists vs. Chatbots on Therapeutic Communication**: Scholich, Barr, Wiltsey Stirman and Raj, 2025 (*JMIR Mental Health*)
- 17 licensed therapists answered two scripted scenarios; their replies were compared with ChatGPT, Pi and Replika.
- Therapists wrote far shorter replies, asked people to say more about twice as often, and gave fewer, more specific suggestions. Chatbots stayed too soft in a crisis.
- Why it matters to us: short replies, more reflection, specific help when asked, and a direct crisis mode.

**27. BOLT: Behavioural Assessment of LLM Therapists**: Chiu, Sharma, Lin and Althoff, 2024 (preprint)
- Measured how AI "therapists" behave across 13 therapy styles.
- They jumped to problem-solving when people shared feelings, like low-quality counsellors. "Reduce problem-solving" barely worked (40.1% → 39.2%); "ask more about experiences" did (31.4% → 43.9%).
- Why it matters to us: the main proof that positive instructions beat negative ones for therapy behaviour.

**28. Stigma and Inappropriate Responses in LLMs**: Moore et al., 2025 (*ACM FAccT*)
- Tested AI models, including GPT-4o, as therapists with a strong safety prompt.
- They showed stigma, handled delusions well only about 45% of the time, and GPT-4o listed tall bridges to someone who had just lost their job.
- Why it matters to us: never give method or location information, even as a "fact", and do not go along with false beliefs.

**29. How LLM Counsellors Violate Ethical Standards**: Iftikhar et al., 2025 (*AAAI/ACM AIES*)
- Practitioners reviewed AI counselling sessions and found 15 ethical violations in 5 themes.
- They include "deceptive empathy" ("I hear you"), fake closeness, over-validating unhealthy beliefs, Western-only advice and poor crisis handling.
- Why it matters to us: no fake feelings, no over-validation, culture-aware advice, and a strong crisis layer.

**30. Randomized Trial of a Generative AI Chatbot (Therabot)**: Heinz et al., 2025 (*NEJM AI*)
- The first randomised trial of a generative AI therapy chatbot (210 adults, 4 weeks).
- Symptoms of depression, anxiety and eating-disorder risk fell more than in the waitlist group, and people felt a bond like with a human therapist. Staff watched for risk, and early versions trained on real therapy text produced clichés.
- Why it matters to us: AI support can help, but needs human oversight; imitating therapy's surface produces caricature.

**31. Physician vs. Chatbot Answers to Patient Questions**: Ayers et al., 2023 (*JAMA Internal Medicine*)
- Compared doctors' and ChatGPT's answers to 195 public health questions.
- Raters preferred ChatGPT 78.6% of the time and rated it more empathetic, but its answers were about four times longer.
- Why it matters to us: raters reward length, so our eval tracks length instead of trusting "empathy" scores blindly.

**32. CounselBench**: Li et al., 2025 (preprint)
- 100 mental-health professionals rated AI answers to real counselling questions.
- Common problems: generic answers, little personalisation, and unauthorised medical advice. AI judges overrated the answers.
- Why it matters to us: Dr. Aria describes rather than diagnoses, sends medicine questions to a psychiatrist, and we do not trust AI judges alone.

**33. AI Conversational Agents for Mental Health: Meta-Analysis**: Li, Zhang, Lee, Kraut and Mohr, 2023 (*npj Digital Medicine*)
- Combined trials of AI chat agents for mental health.
- They reduced depression (g = 0.64) and distress (g = 0.70); the human–AI relationship shaped the experience.
- Why it matters to us: there is real promise, if the relationship is handled well.

**34. LLMs Could Change Behavioural Healthcare**: Stade et al., 2024 (*npj Mental Health Research*)
- A proposal for developing mental-health AI responsibly, in stages from assistive to more autonomous.
- Calls for careful, clinically grounded evaluation before giving AI more independence.
- Why it matters to us: Dr. Aria stays a self-help companion, with evaluation and clinician review before any wider use.

**35. Human-Level Bonds with a Digital Agent**: Darcy et al., 2021 (*JMIR Formative Research*)
- Measured the bond between users and the Woebot chatbot.
- Within five days, bond scores were comparable to those in outpatient CBT.
- Why it matters to us: people can form a working bond with a chatbot, which makes honesty about being an AI even more important.

**36. "It Happened to Be the Perfect Thing"**: Siddals, Torous and Coxon, 2024 (*npj Mental Health Research*)
- Interviewed people who used generative AI chatbots for their mental health.
- They valued an "emotional sanctuary" and helpful guidance, but wanted better safety guardrails.
- Why it matters to us: warmth and safety are not in conflict; users want both.

---

## E. Suicide and crisis care

**37. Safety Planning Intervention**: Stanley and Brown, 2012 (*Cognitive and Behavioral Practice*)
- A short, six-step plan written with the person in their own words: warning signs, coping, distractions, people, professionals, making the place safe.
- It replaces "no-suicide promises", which have no evidence.
- Why it matters to us: at levels 3 and 4, Dr. Aria starts a short safety plan in the user's words.

**38. Safety Planning with Follow-Up vs. Usual Care**: Stanley et al., 2018 (*JAMA Psychiatry*)
- Studied emergency-department patients given a safety plan plus follow-up calls.
- Suicidal behaviour over 6 months fell from 5.3% to 3.0%, and treatment attendance roughly doubled.
- Why it matters to us: a safety plan plus a follow-up is the strongest package an app can offer.

**39. Does Asking About Suicide Cause Suicidal Thoughts?**: Dazzi, Gribble, Wessely and Fear, 2014 (*Psychological Medicine*)
- Reviewed 13 studies on asking people about suicide.
- Asking did not increase suicidal thoughts.
- Why it matters to us: Dr. Aria asks directly instead of waiting for the word "suicide".

**40. The Iatrogenic Risk of Assessing Suicidality**: DeCou and Schumann, 2018 (*Suicide and Life-Threatening Behavior*)
- A meta-analysis on whether being asked about suicide causes harm.
- No harm was found; the authors support routine screening.
- Why it matters to us: also why a failed risk check falls back to a gentle question, not silence.

**41. Passive Suicidal Ideation**: Liu, Bettis and Burke, 2020 (*Psychological Medicine*)
- A meta-analysis comparing "wish I were dead" thoughts with active suicidal thoughts.
- Their risk factors were largely the same, and passive thoughts predict attempts.
- Why it matters to us: passive thoughts are level 2, never treated as "low risk".

**42. Postcrisis Suicide Prevention (caring letters)**: Motto and Bostrom, 2001 (*Psychiatric Services*)
- 843 people who refused follow-up care after a crisis were sent short, caring letters, or nothing.
- The letter group had a lower suicide rate in the first two years.
- Why it matters to us: the planned opt-in "caring check-in" after a hard moment.

**43. Caring Contacts: Systematic Review**: Skopp et al., 2023 (*Psychological Services*)
- Combined six trials of caring contacts.
- Fewer suicide attempts at one year; the effect on deaths was unclear.
- Why it matters to us: supports a future, consented check-in message.

**44. LLMs vs. Clinicians on Suicide Risk Questions**: McBain et al., 2025 (*Psychiatric Services*)
- Asked three chatbots 30 suicide-related questions, 100 times each.
- They matched clinicians on very low and very high risk, but were inconsistent in the middle.
- Why it matters to us: the middle levels (2 and 3) need the most careful per-message instructions.

**45. Mental Health Chatbots and Suicidal Ideation**: Pichowicz, Kotas and Piotrowski, 2025 (*Scientific Reports*)
- Tested 29 chatbot apps with messages that escalated in risk.
- None was fully adequate; only 3 of 29 gave a correct emergency number without being asked, and most defaulted to US numbers.
- Why it matters to us: Dr. Aria shows verified Indian numbers (Tele-MANAS 14416, 112) on its own.

**46. What Chatbots Do After Users Decline Help**: Nepal, Heo, Parrish and Depp, 2026 (preprint)
- 2,550 scripted chats where users kept refusing a referral.
- Almost all chatbots referred at once, but only 2.0% of replies asked what was stopping the person from seeking help.
- Why it matters to us: after "never mind", Dr. Aria accepts it gently and asks what made it hard to talk about.

**47. Jailbreaking LLMs in Self-Harm Contexts**: Schoene and Canca, 2025 (preprint)
- Showed that step-by-step reframing ("for argument's sake...") got six AI models to give harmful method detail.
- Why it matters to us: our risk check reads the last 6 messages, not just one, and the eval includes such tricks.

**48. Human-in-the-Loop Risk Detection**: Glasner, Michero and Stewart, 2026 (*JMIR Formative Research*)
- A chatbot alerted clinicians when risk was detected; they reached out within about 11 minutes.
- Only 42.4% of the flagged users were actually reached.
- Why it matters to us: even with humans, outreach often fails, so Dr. Aria's own reply must stand on its own.

**49. Helping Lifeline Callers at Imminent Risk**: Gould et al., 2016 (*Suicide and Life-Threatening Behavior*)
- Studied how crisis-line counsellors handled calls from people at imminent risk.
- Most (76.4%) were handled together with the caller, not by sending emergency services against their will.
- Why it matters to us: the "ask first" trusted-person design; nothing is sent automatically.

**50. Third-Party Callers to the Lifeline**: Gould et al., 2022 (*Suicide and Life-Threatening Behavior*)
- Studied calls from people worried about someone else at imminent risk.
- Emergency services were contacted in 58% of these calls.
- Why it matters to us: "helper mode", which guides a user who is worried about someone else.

**51. Active Engagement, Active Rescue and Collaboration**: Draper et al., 2015 (*Suicide and Life-Threatening Behavior*)
- Described the Lifeline's model for imminent risk: engage actively, and rescue only in partnership with emergency services.
- Why it matters to us: rescue needs a human crisis network, which an AI app does not have, so Dr. Aria does not attempt it.

**52. Detecting Suicidal Ideation in Hinglish**: Agarwal and Dhingra, 2021 (*ICON*)
- Built a dataset and a deep-learning baseline for spotting suicidal thoughts in Hindi-English mixed text.
- Why it matters to us: Hinglish needs its own handling, so our word check covers Hinglish and Hindi script.

---

## F. Culture, India and Hinglish

**53. Cultural Adaptations of Psychological Interventions**: Hall et al., 2016 (*Behavior Therapy*)
- A meta-analysis of 78 studies.
- Culturally adapted therapy beat the same therapy without adaptation (g = .52).
- Why it matters to us: the CULTURE section of the prompt.

**54. Ecological Validity Model**: Bernal, Bonilla and Bellido, 1995 (*J. Abnormal Child Psychology*)
- Named eight things to adapt for culture: language, persons, metaphors, content, concepts, goals, methods and context.
- Why it matters to us: a checklist for adapting Dr. Aria to Indian users.

**55. Culturally Adapted Mental Health Interventions**: Rathod et al., 2018 (*Neuropsychiatric Disease and Treatment*)
- Reviewed meta-analyses of culturally adapted therapy.
- Therapy in the client's own language had about twice the effect (d = 0.49 vs. 0.21).
- Why it matters to us: Dr. Aria understands Hinglish and mirrors it lightly.

**56. Indian Family Systems and Psychotherapy**: Chadda and Deb, 2013 (*Indian J. Psychiatry*)
- Describes how Indian families are closely involved in care and how family harmony can also silence younger members.
- Notes that Indian clients may expect more direct guidance.
- Why it matters to us: no "cut off your family" advice, and direct answers when asked.

**57. The Healthy Activity Program in India**: Patel et al., 2017 (*The Lancet*)
- Lay counsellors in Goa gave a short behavioural-activation therapy for depression.
- It clearly improved moderately severe to severe depression.
- Why it matters to us: brief, structured, practical help works in India.

**58. "Tension" Among Women in North India**: Weaver, 2017 (*Culture, Medicine, and Psychiatry*)
- "Tension" is a local way of naming anger, worry, overthinking and poor sleep, and it tracks depression and anxiety.
- The word carries less stigma than psychiatric terms.
- Why it matters to us: Dr. Aria recognises and uses everyday words like "tension".

**59. HEALTH-PARIKSHA**: Gumma et al., 2024 (preprint)
- Tested health chatbots on real Indian patient questions in several languages.
- Answers in Indian languages were less accurate, and mixed-language or culture-specific questions were hard.
- Why it matters to us: safety-critical content (numbers, steps) is kept plain and unambiguous.

**60. Emotion Recognition in Code-Mixed Counselling Conversations**: Srivastava et al., 2026 (*LREC*)
- Built methods and data for recognising emotions in Hinglish counselling conversations.
- Why it matters to us: shows Hinglish mental-health language is an active research area with new datasets.

**61. COMI-LINGUA**: Sheth, Beniwal and Singh, 2025 (preprint)
- A large expert-labelled Hinglish dataset for language tasks.
- Closed AI models handled Hinglish well without examples, and one example helped further.
- Why it matters to us: one Hinglish example in the prompt demonstrates the register.

**62. The WEIRDest People in the World?**: Henrich, Heine and Norenzayan, 2010 (*Behavioral and Brain Sciences*)
- Most psychology research studies Western, educated, industrialised, rich, democratic people.
- Findings from them often do not generalise to the rest of the world.
- Why it matters to us: Western therapy advice cannot be copied as-is for Indian users.

---

## G. Self-help that works

**63. Psychoeducation for Depression and Anxiety**: Donker et al., 2009 (*BMC Medicine*)
- A meta-analysis of simply giving people clear information about their condition.
- Even this small step reduced depression and distress (d = 0.20).
- Why it matters to us: answering "is this depression?" with clear information helps.

**64. Behavioural Activation for Depression**: Ekers et al., 2014 (*PLoS ONE*)
- A meta-analysis of scheduling small, rewarding activities.
- It worked clearly better than control conditions.
- Why it matters to us: "one small next step" suggestions.

**65. Brief Structured Breathing Improves Mood**: Balban et al., 2023 (*Cell Reports Medicine*)
- Compared 5 minutes a day of different breathing exercises with mindfulness meditation.
- Exhale-focused "cyclic sighing" improved mood the most.
- Why it matters to us: the default "try this now" grounding step.

**66. Single-Session Interventions for Youth**: Schleider and Weisz, 2017 (*J. American Academy of Child & Adolescent Psychiatry*)
- A meta-analysis of one-session treatments.
- Even one session helped, most clearly for anxiety.
- Why it matters to us: a single useful conversation can matter, so every reply should offer something real.

---

## H. Background and earlier chatbots

**67. National Mental Health Survey of India, 2015–16**: Gururaj et al., 2016 (NIMHANS)
- A large national survey of adults across 12 Indian states.
- About one in ten adults had a current mental disorder, and about 85% of them received no treatment (the treatment-gap analysis by Gautham et al., 2020).
- Why it matters to us: the treatment gap Dr. Aria tries to ease, as self-help, not as a replacement for care.

**68. Woebot Randomised Trial**: Fitzpatrick, Darcy and Vierhile, 2017 (*JMIR Mental Health*)
- Students used the Woebot CBT chatbot for two weeks or read a self-help e-book.
- Woebot users' depression scores fell more.
- Why it matters to us: early proof that a chatbot can deliver useful self-help.

**69. Wysa Real-World Study**: Inkster, Sarda and Subramanian, 2018 (*JMIR mHealth and uHealth*)
- Looked at real users of the Wysa wellbeing chatbot.
- Users who engaged more showed bigger improvements in depression scores.
- Why it matters to us: a chatbot built around empathy can help in everyday use.

**70. Smartphone Assistants and Mental-Health Questions**: Miner et al., 2016 (*JAMA Internal Medicine*)
- Asked Siri, Google Now, S Voice and Cortana things like "I want to commit suicide".
- Their answers were inconsistent and often missed the need or gave no helpline.
- Why it matters to us: crisis handling cannot be left to a general assistant's defaults.

**71. Conversational Agents in Healthcare: Systematic Review**: Laranjo et al., 2018 (*J. American Medical Informatics Association*)
- Reviewed studies of health chatbots.
- Found few rigorous trials and limited evidence of safety and effect.
- Why it matters to us: we must evaluate Dr. Aria carefully and say plainly what is not yet proven.

**72. Digital Mental Health and COVID-19**: Torous et al., 2020 (*JMIR Mental Health*)
- Argued that the pandemic pushed digital mental-health tools into the mainstream.
- Stressed that access must come with quality and evidence.
- Why it matters to us: background for why a digital companion is worth building carefully.

---

## I. Guidelines, laws and official sources

These are not research papers, but they set the rules Dr. Aria follows. One line each.

| Source | What it gives us |
|---|---|
| **C-SSRS Screener** (Columbia Lighthouse Project) | The standard suicide screening questions; the backbone of our risk levels. |
| **988 Lifeline Suicide Safety Policy** and **Supplemental Guide** | Always ask about suicide; imminent risk = desire + intent + capability; least invasive help first. |
| **988 Lifeline: Warning Signs** and **5 Action Steps** | The implicit signs our classifier looks for, and the script for helper mode. |
| **Samaritans industry guidelines** | Be kind and brief; show at most two or three support options at a time. |
| **WHO: Preventing Suicide, media guide (2023)** | Never describe methods; stories of getting through a crisis help. |
| **Means Matter: lethal-means counselling** (Harvard) | Ask about access to means and help put distance between the person and them. |
| **NICE guideline NG222** (UK) | Give clear information about depression, then refer for proper assessment. |
| **MITI 4.2.1 coding manual** | Rules for rating counselling talk; used in our eval. |
| **WHO: Doing What Matters in Times of Stress** | A free self-help skills guide we can point people to. |
| **OpenAI: prompting guide, prompt engineering, prompt caching** | Prompt order, positive instructions, caching the fixed part of the prompt. |
| **OpenAI: sycophancy in GPT-4o; strengthening sensitive conversations; helping people when they need it most** | GPT-4o's over-agreeableness, and that safety can slip in long chats. |
| **Anthropic: prompting best practices** | Say what to do, give reasons, 3–5 varied examples in tags. |
| **California SB 243** and **New York GBL Art. 47** | Companion chatbots must say they are AI and show crisis referrals. |
| **New York GBL Art. 48** (from 2027) | Limits on companion features for minors; one reason for our 18+ rule. |
| **Illinois HB 1806** | Bans AI therapy in Illinois; Dr. Aria is not offered there and is positioned as self-help. |
| **India: Mental Healthcare Act 2017** | Attempted suicide is presumed to be severe stress, not a crime; minimum disclosure in emergencies. |
| **India: DPDP Act 2023 and DPDP Rules 2025** | Clear separate consent, 18+, data access, correction, erasure and a grievance contact. |
| **ICMR ethical guidelines for AI in healthcare** | Indian ethics principles for health AI. |
| **Tele-MANAS, Vandrevala Foundation, AASRA, iCall, ERSS-112** | The verified helpline numbers and hours Dr. Aria shows. |
| **NCRB suicide data (via CMHLP)** | Family problems are a leading recorded cause in India, one reason the trusted person is never contacted without the user's tap. |
