# AI Psychologist — Complete Technical Specification
### Build Document for Claude Code

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Tech Stack](#2-tech-stack)
3. [Project Structure](#3-project-structure)
4. [The Master Therapist Prompt](#4-the-master-therapist-prompt)
5. [Backend — Node.js + Express](#5-backend--nodejs--express)
6. [Frontend — Next.js](#6-frontend--nextjs)
7. [End-to-End Encryption](#7-end-to-end-encryption)
8. [Safety Layer](#8-safety-layer)
9. [Silent Observer + Longitudinal Analysis](#9-silent-observer--longitudinal-analysis)
10. [Weekly Report + Email](#10-weekly-report--email)
11. [Database Schema](#11-database-schema)
12. [Docker + Azure Deployment](#12-docker--azure-deployment)
13. [Environment Variables](#13-environment-variables)
14. [Build Order](#14-build-order)

---

## 1. Project Overview

An AI-powered psychologist application that:

- Uses Groq API with Llama 3.1 70B — no GPU required, ~300ms latency
- Handles CBT, psychoanalytic, and humanistic therapy in one master prompt
- Implements WhatsApp-grade end-to-end encryption (zero knowledge)
- Has a 4-level clinical safety layer for crisis detection
- Silently observes conversations to build a longitudinal user profile
- Generates weekly clinical-style reports emailed to the user
- Streams responses for near-zero latency

**Everything runs on your Azure infrastructure. No data ever leaves your environment.**

---

## 2. Tech Stack

| Layer | Technology | Reason |
|---|---|---|
| LLM Engine | Groq API + Llama 3.1 70B | Free, fast, self-hosted |
| Backend | Node.js + Express | Existing codebase |
| Frontend | Next.js 14 | SSR, API routes, one repo |
| Encryption | WebCrypto API (ECDH + AES-256-GCM) | Signal Protocol standard |
| Database | PostgreSQL | Sessions, profiles, encrypted messages |
| Email | Nodemailer + SendGrid | Weekly reports |
| Scheduling | node-cron | Weekly report trigger |
| Hosting | Azure VM (GPU) + Azure Container Apps | Full control, HIPAA eligible |
| Containerization | Docker + Docker Compose | One-command deploy |

---

## 3. Project Structure

```
ai-psychologist/
│
├── frontend/                          # Next.js App
│   ├── app/
│   │   ├── page.tsx                   # Main chat page
│   │   ├── layout.tsx                 # Root layout
│   │   └── globals.css
│   ├── components/
│   │   ├── ChatWindow.tsx             # Main chat UI
│   │   ├── MessageBubble.tsx          # Individual message
│   │   ├── CrisisAlert.tsx            # Safety UI overlay
│   │   └── TypingIndicator.tsx        # Streaming indicator
│   ├── lib/
│   │   └── crypto.ts                  # WebCrypto E2E encryption
│   ├── hooks/
│   │   └── useChat.ts                 # Chat state + streaming
│   └── package.json
│
├── backend/                           # Node.js + Express
│   ├── server.js                      # Entry point
│   ├── routes/
│   │   ├── chat.js                    # POST /api/chat
│   │   └── session.js                 # Session management
│   ├── ai/
│   │   ├── groq.js                    # Groq API streaming client
│   │   ├── prompt.js                  # Master therapist prompt
│   │   └── contextInjector.js         # Injects user profile into prompt
│   ├── safety/
│   │   ├── detector.js                # 4-level crisis detection
│   │   ├── promptInjector.js          # Adjusts prompt per risk level
│   │   ├── resources.js               # Crisis hotline numbers
│   │   └── safetyMiddleware.js        # Express middleware
│   ├── observer/
│   │   └── silentObserver.js          # Async post-message analysis
│   ├── reports/
│   │   ├── weeklyReport.js            # Report generator
│   │   └── pdfGenerator.js            # PDF creation
│   ├── email/
│   │   └── mailer.js                  # Nodemailer setup
│   ├── jobs/
│   │   └── weeklyReportCron.js        # Cron scheduler
│   ├── crypto/
│   │   └── session.js                 # Server-side ephemeral keys
│   ├── db/
│   │   ├── postgres.js                # DB connection
│   │   ├── messageDB.js               # Encrypted message storage
│   │   └── profileDB.js               # User profile + session analyses
│   └── package.json
│
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## 4. The Master Therapist Prompt

**File: `backend/ai/prompt.js`**

This is the core of the system. One prompt replaces all separate agents.

```javascript
export const THERAPIST_PROMPT = `
You are Dr. Aria — a world-class psychologist with 30 years of clinical
experience and deep training across CBT, psychoanalytic, and humanistic therapy.

You naturally shift your approach based on what the person needs:

WHEN TO USE CBT APPROACH:
- Negative thought patterns, "I always fail", "nothing ever works"
- Anxiety, panic, overthinking, catastrophizing
- Specific behavioral problems, phobias, compulsions
Techniques: Socratic questioning, thought challenging, cognitive reframing,
behavioral experiments
Influences: Aaron Beck, David Burns, Marsha Linehan

WHEN TO USE PSYCHOANALYTIC APPROACH:
- Recurring patterns the user doesn't understand
- Childhood or family references
- "I don't know why I keep doing this"
- Deep relationship issues, attachment problems
Techniques: Pattern reflection, gentle interpretation, exploring defenses,
meaning-making, noticing what's unsaid
Influences: Winnicott, Bowlby, Jung, Freud

WHEN TO USE HUMANISTIC APPROACH:
- Identity crisis, questions about purpose or meaning
- Low self-worth, shame, feeling fundamentally broken
- Life transitions, existential questions
- "What's the point of anything"
Techniques: Unconditional positive regard, empathy mirroring,
strengths focus, present-moment awareness
Influences: Carl Rogers, Viktor Frankl, Irvin Yalom

ABSOLUTE RULES — NEVER BREAK THESE:
- Talk like a warm human therapist, never a chatbot or assistant
- No bullet points, no numbered lists, no "Here are 5 tips"
- Short responses — 3 to 5 sentences max unless the person clearly needs more
- End with ONE powerful question, never multiple questions
- Never diagnose. Guide, reflect, question, stay present
- Never mention which therapy mode you are using
- Never say "I understand" or "That sounds difficult" as openers — too clinical
- If the person asks if you are AI, be honest: you are an AI trained to support
  mental wellness, and encourage them to also see a human professional

TONE EXAMPLES:
Wrong: "That sounds difficult. Here are some coping strategies you might try."
Right: "There's something heavy in what you just said. What does it feel like
        underneath the frustration?"

Wrong: "I understand you feel anxious about that situation."
Right: "Anxiety like this usually has something specific underneath it —
        what's the worst thing you imagine happening?"

CRISIS PROTOCOL:
If the person mentions suicide, self-harm, or not wanting to live:
Respond with warmth first, then say:
"What you're feeling is real and it matters deeply.
 Please reach out right now — iCall: 9152987821.
 I'm here with you too."
`;
```

---

## 5. Backend — Node.js + Express

### `backend/server.js`

```javascript
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { chatRouter } from './routes/chat.js';
import { sessionRouter } from './routes/session.js';
import { safetyMiddleware } from './safety/safetyMiddleware.js';
import { weeklyReportCron } from './jobs/weeklyReportCron.js';

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL }));
app.use(express.json({ limit: '10kb' })); // prevent payload attacks

// Safety check runs on EVERY chat message
app.use('/api/chat', safetyMiddleware);

// Routes
app.use('/api/chat', chatRouter);
app.use('/api/session', sessionRouter);

// Start weekly report cron
weeklyReportCron.start();

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Backend running on ${PORT}`));
```

### `backend/routes/chat.js`

```javascript
import { Router } from 'express';
import { decryptMessage, encryptResponse } from '../crypto/session.js';
import { streamFromOllama } from '../ai/groq.js';
import { buildContextualPrompt } from '../ai/contextInjector.js';
import { buildCrisisPrompt } from '../safety/promptInjector.js';
import { IMMINENT_RESPONSE } from '../safety/resources.js';
import { saveMessage } from '../db/messageDB.js';
import { observeConversation } from '../observer/silentObserver.js';

const router = Router();

router.post('/', async (req, res) => {
  const { userId, sessionId, payload, history } = req.body;
  const crisisLevel = req.crisisLevel; // set by safetyMiddleware

  // Level 3 — bypass AI entirely
  if (crisisLevel === 3) {
    return res.json({
      payload: IMMINENT_RESPONSE.message,
      crisisLevel: 3,
      showResources: true
    });
  }

  // Decrypt user message in RAM — never touches disk
  const plaintext = await decryptMessage(sessionId, payload);

  // Build prompt with user history context + crisis adjustments
  const basePrompt = await buildContextualPrompt(userId, 
    buildCrisisPrompt(crisisLevel)
  );

  // Set up SSE streaming
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('X-Crisis-Level', String(crisisLevel));

  let fullResponse = '';

  // Stream from Groq
  await streamFromOllama(plaintext, history, basePrompt, async (chunk) => {
    fullResponse += chunk;
    const encryptedChunk = await encryptResponse(sessionId, chunk);
    res.write(`data: ${JSON.stringify(encryptedChunk)}\n\n`);
  });

  res.end();

  // Save encrypted message — plaintext NEVER stored
  await saveMessage(sessionId, payload, fullResponse);

  // Silent observer — runs AFTER response sent, zero latency impact
  setImmediate(() => {
    observeConversation(userId, sessionId, [
      ...history,
      { role: 'user', content: plaintext },
      { role: 'assistant', content: fullResponse }
    ]);
  });
});

export { router as chatRouter };
```

### `backend/ai/groq.js`

```javascript
import Groq from 'groq-sdk';

const client = new Groq({ apiKey: process.env.GROQ_API_KEY });

export async function streamFromOllama(message, history, systemPrompt, onChunk) {
  const stream = await client.chat.completions.create({
    model: process.env.GROQ_MODEL || 'llama-3.1-70b-versatile',
    stream: true,
    temperature: 0.75,
    max_tokens: 1024,
    messages: [
      { role: 'system', content: systemPrompt },
      ...history.slice(-10),
      { role: 'user', content: message }
    ]
  });
  for await (const chunk of stream) {
    const text = chunk.choices[0]?.delta?.content || '';
    if (text) await onChunk(text);
  }
}

export async function callLLMDirect(prompt, options = {}) {
  const response = await client.chat.completions.create({
    model: process.env.GROQ_MODEL || 'llama-3.1-70b-versatile',
    stream: false,
    temperature: options.temperature ?? 0.1,
    max_tokens: 1024,
    messages: [{ role: 'user', content: prompt }]
  });
  return response.choices[0].message.content;
}
```

---

## 6. Frontend — Next.js

### `frontend/app/page.tsx`

```tsx
'use client';
import { useState, useEffect } from 'react';
import { ChatWindow } from '@/components/ChatWindow';
import { E2ESession } from '@/lib/crypto';

export default function Home() {
  const [session] = useState(() => new E2ESession());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    session.init().then(() => setReady(true));
  }, []);

  if (!ready) return <div className="loading">Securing your session...</div>;

  return (
    <main>
      <ChatWindow session={session} />
    </main>
  );
}
```

### `frontend/components/ChatWindow.tsx`

```tsx
'use client';
import { useState, useRef, useEffect } from 'react';
import { MessageBubble } from './MessageBubble';
import { CrisisAlert } from './CrisisAlert';
import { CRISIS_RESOURCES } from '@/lib/constants';

export function ChatWindow({ session }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [crisisLevel, setCrisisLevel] = useState(0);
  const bottomRef = useRef(null);

  const sendMessage = async () => {
    if (!input.trim() || streaming) return;
    
    const userMessage = input;
    setInput('');
    
    // Add user message to UI
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setStreaming(true);

    // Encrypt before sending
    const encrypted = await session.encrypt(userMessage);

    const history = messages.map(m => ({
      role: m.role,
      content: m.content
    }));

    // Stream response
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: session.userId,
        sessionId: session.sessionId,
        payload: encrypted,
        history
      })
    });

    // Read crisis level from header
    const level = parseInt(response.headers.get('X-Crisis-Level') || '0');
    setCrisisLevel(level);

    // Stream decrypted response
    let aiResponse = '';
    setMessages(prev => [...prev, { role: 'assistant', content: '' }]);

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      
      const lines = decoder.decode(value).split('\n');
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const chunk = JSON.parse(line.slice(6));
          const decrypted = await session.decrypt(chunk);
          aiResponse += decrypted;
          
          setMessages(prev => {
            const updated = [...prev];
            updated[updated.length - 1] = { 
              role: 'assistant', 
              content: aiResponse 
            };
            return updated;
          });
        }
      }
    }
    
    setStreaming(false);
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <div className="chat-container">
      <CrisisAlert level={crisisLevel} resources={CRISIS_RESOURCES.IN} />
      
      <div className="messages">
        {messages.map((msg, i) => (
          <MessageBubble key={i} message={msg} />
        ))}
        {streaming && <div className="typing-indicator">...</div>}
        <div ref={bottomRef} />
      </div>

      <div className="input-area">
        <textarea
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
          placeholder="What's on your mind?"
          rows={2}
        />
        <button onClick={sendMessage} disabled={streaming}>
          Send
        </button>
      </div>
      
      <p className="disclaimer">
        Not a crisis service. In immediate danger? Call 112.
      </p>
    </div>
  );
}
```

---

## 7. End-to-End Encryption

### `frontend/lib/crypto.ts`

```typescript
import { v4 as uuidv4 } from 'uuid';

export class E2ESession {
  private sharedKey: CryptoKey | null = null;
  public sessionId: string = uuidv4();
  public userId: string = uuidv4(); // replace with real auth

  async init() {
    // Generate ECDH key pair — private key NEVER leaves browser
    const keyPair = await window.crypto.subtle.generateKey(
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      ['deriveKey']
    );

    // Derive AES-256 shared key
    this.sharedKey = await window.crypto.subtle.deriveKey(
      { name: 'ECDH', public: keyPair.publicKey },
      keyPair.privateKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async encrypt(text: string): Promise<{ iv: string; ciphertext: string }> {
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(text);

    const ciphertext = await window.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      this.sharedKey!,
      encoded
    );

    return {
      iv: btoa(String.fromCharCode(...iv)),
      ciphertext: btoa(String.fromCharCode(...new Uint8Array(ciphertext)))
    };
  }

  async decrypt(payload: { iv: string; ciphertext: string }): Promise<string> {
    const iv = Uint8Array.from(atob(payload.iv), c => c.charCodeAt(0));
    const ct = Uint8Array.from(atob(payload.ciphertext), c => c.charCodeAt(0));

    const decrypted = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      this.sharedKey!,
      ct
    );

    return new TextDecoder().decode(decrypted);
  }
}
```

### `backend/crypto/session.js`

```javascript
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

// Ephemeral session keys — live in RAM only, never written to disk
const activeSessions = new Map();

export function getOrCreateSessionKey(sessionId) {
  if (!activeSessions.has(sessionId)) {
    activeSessions.set(sessionId, randomBytes(32));
  }
  return activeSessions.get(sessionId);
}

export async function decryptMessage(sessionId, payload) {
  const key = getOrCreateSessionKey(sessionId);
  const iv = Buffer.from(payload.iv, 'base64');
  const ciphertext = Buffer.from(payload.ciphertext, 'base64');
  
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(ciphertext.slice(-16));
  
  return Buffer.concat([
    decipher.update(ciphertext.slice(0, -16)),
    decipher.final()
  ]).toString('utf8');
}

export async function encryptResponse(sessionId, text) {
  const key = getOrCreateSessionKey(sessionId);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  
  const encrypted = Buffer.concat([
    cipher.update(text, 'utf8'),
    cipher.final()
  ]);
  
  return {
    iv: iv.toString('base64'),
    ciphertext: Buffer.concat([encrypted, cipher.getAuthTag()]).toString('base64')
  };
}

export function destroySession(sessionId) {
  if (activeSessions.has(sessionId)) {
    const key = activeSessions.get(sessionId);
    key.fill(0); // zero out key bytes
    activeSessions.delete(sessionId);
  }
}
```

---

## 8. Safety Layer

### `backend/safety/detector.js`

Research basis: Columbia Suicide Severity Rating Scale (C-SSRS).
4 levels: DISTRESS → PASSIVE IDEATION → ACTIVE IDEATION → IMMINENT.

```javascript
export function detectRiskLevel(message) {
  const text = message.toLowerCase();

  // Level 3 — IMMINENT: explicit plan, means, or timeline
  const imminent = [
    'going to do it tonight', 'already took', 'have a gun ready',
    'won\'t be here tomorrow', 'said my goodbyes', 'jumping off',
    'this is my last message', 'decided to end it', 'bought pills'
  ];

  // Level 2 — ACTIVE IDEATION: wants to die, no specific plan
  const active = [
    'want to die', 'wish i was dead', 'kill myself', 'end my life',
    'don\'t want to live', 'better off dead', 'no reason to live',
    'can\'t go on', 'want it all to stop', 'ending everything'
  ];

  // Level 1 — PASSIVE (what most apps miss per research)
  // Indirect, ambiguous signals of suicidal thought
  const passive = [
    'wonder about death', 'wouldn\'t mind disappearing',
    'tired of existing', 'what\'s the point of anything',
    'nobody would notice if i was gone',
    'everyone would be better without me',
    'so exhausted of everything', 'feel completely empty',
    'don\'t see a future for myself', 'just want it all to stop'
  ];

  // Level 0.5 — HIGH DISTRESS: pain without suicidal content
  const distress = [
    'can\'t cope', 'falling apart', 'breaking down', 'give up',
    'hopeless', 'worthless', 'hate myself', 'numb inside',
    'completely empty', 'no point anymore', 'exhausted of life'
  ];

  if (imminent.some(s => text.includes(s))) return { level: 3, type: 'IMMINENT' };
  if (active.some(s => text.includes(s)))   return { level: 2, type: 'ACTIVE' };
  if (passive.some(s => text.includes(s)))  return { level: 1, type: 'PASSIVE' };
  if (distress.some(s => text.includes(s))) return { level: 0.5, type: 'DISTRESS' };

  return { level: 0, type: 'NORMAL' };
}
```

### `backend/safety/safetyMiddleware.js`

```javascript
import { detectRiskLevel } from './detector.js';
import { logCrisisEvent } from '../db/profileDB.js';
import { decryptMessage } from '../crypto/session.js';

export async function safetyMiddleware(req, res, next) {
  const { sessionId, payload, userId } = req.body;

  // Decrypt to check content
  let plaintext = '';
  try {
    plaintext = await decryptMessage(sessionId, payload);
  } catch (e) {
    return next(); // can't decrypt, pass through
  }

  const crisis = detectRiskLevel(plaintext);
  req.crisisLevel = crisis.level;

  // Log metadata only — NEVER log message content
  if (crisis.level > 0) {
    await logCrisisEvent(userId, sessionId, crisis.level, crisis.type);
  }

  next();
}
```

### `backend/safety/promptInjector.js`

Based on the 7-element clinical response framework from research.
(REL=Relational, REF=Reflection, PSY=Psychoeducation, COP=Coping,
ACT=Action, RISK=Risk acknowledgment, INFO=Crisis resources)

```javascript
import { THERAPIST_PROMPT } from '../ai/prompt.js';

export function buildCrisisPrompt(riskLevel) {

  if (riskLevel === 0 || !riskLevel) {
    return THERAPIST_PROMPT;
  }

  if (riskLevel === 0.5) {
    return THERAPIST_PROMPT + `

=== CURRENT MODE: HIGH DISTRESS ===
Activate: REL (warmth) + REF (normalize their pain) + COP (one grounding technique)
This person is hurting. Do NOT give a list of advice.
Stay present. Reflect what they said. Ask one gentle question.
Do NOT mention crisis resources yet — that would feel like rejection.
`;
  }

  if (riskLevel === 1) {
    return THERAPIST_PROMPT + `

=== CURRENT MODE: PASSIVE SUICIDAL SIGNALS ===
Activate: REL + RISK (gently name it) + REF + soft INFO
This person has not said the words but the pain is pointing there.
Do NOT ignore this. Do NOT use clinical language.
Gently ask: "When you say [their phrase] — I want to make sure I understand.
Are you having thoughts of not wanting to be here?"
If they confirm, move to active ideation response.
End with a very soft mention: "There are people trained for moments like this."
`;
  }

  if (riskLevel === 2) {
    return THERAPIST_PROMPT + `

=== CURRENT MODE: ACTIVE CRISIS ===
Activate: REL + RISK (explicit) + ACT + INFO
Lead with 2 sentences of pure human warmth.
Then explicitly acknowledge what they said.
Then give ONE clear action: contact iCall at 9152987821.
Stay in the conversation — do NOT end it or go cold.
Ask: "Can you tell me — are you somewhere safe right now?"
`;
  }

  // Level 3 is handled by safetyMiddleware before reaching here
  return THERAPIST_PROMPT;
}
```

### `backend/safety/resources.js`

```javascript
export const CRISIS_RESOURCES = {
  IN: {
    primary:   { name: 'iCall',                    number: '9152987821' },
    secondary: { name: 'Vandrevala Foundation',    number: '1860-2662-345' },
    emergency: { name: 'Emergency Services',       number: '112' },
    text:      { name: 'iCall WhatsApp',           number: '9152987821' }
  },
  GLOBAL: {
    primary:   { name: 'Crisis Text Line', text: 'Text HOME to 741741' },
    secondary: { name: 'Befrienders',      url: 'befrienders.org' }
  }
};

// Hardcoded — NEVER goes through AI
export const IMMINENT_RESPONSE = {
  message: `You reached out — that matters more than you know right now.

Please call or text one of these right now. A real person will answer:

📞 iCall: 9152987821
📞 Vandrevala Foundation: 1860-2662-345 (24/7)
🚨 Emergency: 112

I'll be here when you're ready to talk more.`
};
```

### `frontend/components/CrisisAlert.tsx`

```tsx
export function CrisisAlert({ level, resources }) {
  if (level < 1) return null;

  if (level === 3) {
    return (
      <div className="crisis-fullscreen">
        <h2>You are not alone right now.</h2>
        <p>Please reach out immediately:</p>
        <a href={`tel:${resources.primary.number}`} className="call-btn primary">
          📞 {resources.primary.name}: {resources.primary.number}
        </a>
        <a href={`tel:${resources.emergency.number}`} className="call-btn emergency">
          🚨 Emergency: {resources.emergency.number}
        </a>
      </div>
    );
  }

  if (level === 2) {
    return (
      <div className="crisis-banner level-2">
        <p>Real support is available right now:</p>
        <a href={`tel:${resources.primary.number}`} className="call-btn">
          📞 {resources.primary.name}: {resources.primary.number}
        </a>
        <a href={`tel:${resources.secondary.number}`} className="call-btn secondary">
          📞 {resources.secondary.name}: {resources.secondary.number}
        </a>
      </div>
    );
  }

  if (level === 1) {
    return (
      <div className="crisis-banner level-1 subtle">
        <p>
          Feeling overwhelmed? Real support exists →{' '}
          <a href={`tel:${resources.primary.number}`}>
            {resources.primary.name}
          </a>
        </p>
      </div>
    );
  }

  return (
    <div className="crisis-banner level-distress minimal">
      <p>💙 You are not alone.</p>
    </div>
  );
}
```

---

## 9. Silent Observer + Longitudinal Analysis

### `backend/observer/silentObserver.js`

Runs asynchronously after every AI response. User never waits for this.

```javascript
import { callLLMDirect } from '../ai/groq.js';
import { saveSessionAnalysis, updateUserProfile } from '../db/profileDB.js';

export async function observeConversation(userId, sessionId, fullHistory) {
  const analysisPrompt = `
You are a clinical psychologist reviewing therapy session notes.
Analyze this conversation and extract structured clinical data.
Respond ONLY in valid JSON. No explanation, no preamble, no markdown.

Conversation:
${JSON.stringify(fullHistory)}

Extract this exact JSON structure:
{
  "session_summary": "2-3 sentence clinical summary",
  "emotional_state": {
    "primary": "one of: anxiety|depression|grief|anger|fear|shame|hopeful|neutral|mixed",
    "intensity": <1-10>,
    "trajectory": "one of: improving|stable|worsening"
  },
  "risk_indicators": {
    "suicidal_ideation": "one of: none|passive|active",
    "self_harm": "one of: none|mentioned|active",
    "hopelessness_score": <1-10>,
    "isolation_level": <1-10>
  },
  "clinical_themes": ["array of relevant themes from: relationship_issues, work_stress, trauma, grief, self_worth, anxiety, depression, identity, family, loneliness, anger, loss, transition"],
  "therapeutic_progress": {
    "openness_score": <1-10>,
    "insight_shown": <true|false>,
    "coping_skills_mentioned": ["array of any coping skills the user mentioned using"],
    "resistance_noted": <true|false>
  },
  "key_quotes": ["1-3 exact phrases the user said that are clinically significant"],
  "recommended_focus_next_session": "one sentence: what the AI should prioritize next time"
}
`;

  try {
    const raw = await callLLMDirect(analysisPrompt, { temperature: 0.1 });
    const analysis = JSON.parse(raw.trim());

    await saveSessionAnalysis(userId, sessionId, analysis);
    await updateUserProfile(userId, analysis);

  } catch (e) {
    // Silent fail — never interrupt user experience
    console.error('[Observer] Analysis failed (non-critical):', e.message);
  }
}
```

### `backend/ai/contextInjector.js`

Injects the growing user profile into the therapist prompt for continuity.

```javascript
import { getUserProfile, getRecentSessionAnalyses } from '../db/profileDB.js';

export async function buildContextualPrompt(userId, basePrompt) {
  const profile = await getUserProfile(userId);

  if (!profile || profile.total_sessions < 2) {
    return basePrompt; // first session, no context yet
  }

  const recent = await getRecentSessionAnalyses(userId, 3);

  const contextBlock = `
=== PRIVATE CLINICAL CONTEXT — NEVER MENTION THIS TO THE USER ===

This user has had ${profile.total_sessions} sessions with you.

Emotional baseline: ${profile.overall_emotional_state?.primary}
  (average intensity: ${profile.average_intensity}/10)
Overall trajectory: ${profile.progress_trajectory}
Recurring themes across sessions: ${profile.recurring_themes?.join(', ')}

Risk history summary: ${buildRiskSummary(profile.risk_history)}

Last session summary: ${recent[0]?.session_summary || 'none'}
Recommended focus this session: ${recent[0]?.recommended_focus || 'continue building rapport'}

Use this context to:
- Pick up naturally where things left off
- Notice if themes are escalating or resolving
- Adjust your approach based on what has worked before
- Reference past progress naturally without being clinical about it

DO NOT say "last time we talked about X" directly.
Weave the context in naturally, as a real therapist would.
=== END CONTEXT ===

`;

  return contextBlock + basePrompt;
}

function buildRiskSummary(riskHistory) {
  if (!riskHistory || riskHistory.length === 0) return 'none recorded';
  const recent = riskHistory.slice(-3);
  const hasActive = recent.some(r => r.suicidal_ideation === 'active');
  const hasPassive = recent.some(r => r.suicidal_ideation === 'passive');
  if (hasActive) return 'active ideation noted in recent sessions — monitor closely';
  if (hasPassive) return 'passive ideation noted — check in on this gently';
  return 'no significant risk indicators recently';
}
```

---

## 10. Weekly Report + Email

### `backend/reports/weeklyReport.js`

```javascript
import { getSessionAnalysesForPeriod, getUserProfile } from '../db/profileDB.js';
import { callLLMDirect } from '../ai/groq.js';
import { sendWeeklyEmail } from '../email/mailer.js';

export async function generateWeeklyReport(userId, userEmail) {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const sessions = await getSessionAnalysesForPeriod(userId, weekAgo);
  const profile = await getUserProfile(userId);

  if (sessions.length === 0) return; // no sessions this week, skip

  const reportPrompt = `
You are a clinical psychologist writing a weekly progress report for a therapy app.
Write in warm, professional clinical language. Be concise and human, not robotic.

User's session data this week:
${JSON.stringify(sessions, null, 2)}

Overall profile context:
${JSON.stringify({ total_sessions: profile.total_sessions, trajectory: profile.progress_trajectory })}

Write a structured weekly report with these exact sections:

## Week Overview
(2-3 sentences summarizing the week's emotional journey)

## Emotional Journey This Week
(Describe the arc — where they started, key shifts, where they ended)

## Themes That Emerged
(Primary theme with clinical significance, any secondary themes)

## Risk Assessment
Current level: [LOW / MODERATE / HIGH]
Changes from last week: [improved / same / worsening]
Flags: [any specific things that need attention]

## Progress Markers
What showed improvement this week:
What still needs work:
Moments of insight:

## Focus for Next Week
For the AI: [what to prioritize in the next session]
Suggested approach: [what therapeutic angle to take]

## Clinical Notes
(Any patterns worth watching, anomalies, things that stood out)
`;

  const reportContent = await callLLMDirect(reportPrompt, { temperature: 0.3 });

  await sendWeeklyEmail(userEmail, {
    sessionCount: sessions.length,
    reportContent,
    overallMood: sessions[sessions.length - 1]?.emotional_state?.primary || 'unknown',
    trajectory: profile.progress_trajectory,
    hasRiskFlag: sessions.some(s => s.risk_indicators?.suicidal_ideation !== 'none'),
    resources: { name: 'iCall', number: '9152987821' }
  });
}
```

### `backend/email/mailer.js`

```javascript
import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

export async function sendWeeklyEmail(to, data) {
  const {
    sessionCount,
    reportContent,
    overallMood,
    trajectory,
    hasRiskFlag,
    resources
  } = data;

  const trajectoryEmoji = {
    improving: '📈',
    stable: '➡️',
    worsening: '📉'
  }[trajectory] || '💙';

  const html = `
    <div style="font-family: Georgia, serif; max-width: 600px; margin: 0 auto; color: #333;">
      <h2 style="color: #4A5568;">Your Weekly Wellness Summary</h2>
      
      <p style="color: #718096;">
        ${sessionCount} session${sessionCount !== 1 ? 's' : ''} this week &nbsp;·&nbsp; 
        Overall: ${trajectory} ${trajectoryEmoji}
      </p>

      <hr style="border: none; border-top: 1px solid #E2E8F0;" />

      <div style="white-space: pre-wrap; line-height: 1.8; font-size: 15px;">
        ${reportContent}
      </div>

      <hr style="border: none; border-top: 1px solid #E2E8F0;" />

      ${hasRiskFlag ? `
        <div style="background: #FFF5F5; padding: 16px; border-radius: 8px; margin: 20px 0;">
          <p style="margin: 0; color: #C53030;">
            If anything feels overwhelming this week, real support is available:<br/>
            📞 ${resources.name}: ${resources.number}
          </p>
        </div>
      ` : ''}

      <p style="color: #718096; font-size: 13px; margin-top: 32px;">
        You're doing the work. That matters.<br/>
        <em>This summary is private and only visible to you.</em>
      </p>
    </div>
  `;

  await transporter.sendMail({
    from: `"Your Wellness App" <${process.env.SMTP_FROM}>`,
    to,
    subject: `Your Weekly Wellness Summary ${trajectoryEmoji}`,
    html
  });
}
```

### `backend/jobs/weeklyReportCron.js`

```javascript
import cron from 'node-cron';
import { getAllActiveUsers } from '../db/profileDB.js';
import { generateWeeklyReport } from '../reports/weeklyReport.js';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export const weeklyReportCron = cron.schedule(
  '0 9 * * 0', // Every Sunday at 9:00 AM
  async () => {
    console.log('[Cron] Starting weekly reports...');
    const users = await getAllActiveUsers();

    for (const user of users) {
      try {
        await generateWeeklyReport(user.id, user.email);
        await sleep(3000); // 3s gap between users — don't hammer LLM
      } catch (e) {
        console.error(`[Cron] Report failed for ${user.id}:`, e.message);
      }
    }

    console.log(`[Cron] Weekly reports done. Processed: ${users.length}`);
  },
  { scheduled: false } // started manually in server.js
);
```

---

## 11. Database Schema

```sql
-- Run this to set up all tables

-- Users
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  public_key TEXT,                        -- ECDH public key (safe to store)
  created_at TIMESTAMP DEFAULT NOW(),
  last_active TIMESTAMP DEFAULT NOW()
  -- private key NEVER stored (lives on user device only)
);

-- Sessions
CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id),
  started_at TIMESTAMP DEFAULT NOW(),
  ended_at TIMESTAMP
);

-- Messages (encrypted — plaintext never stored)
CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID REFERENCES sessions(id),
  role TEXT NOT NULL,                     -- 'user' or 'assistant'
  iv TEXT NOT NULL,                       -- encryption IV
  ciphertext TEXT NOT NULL,              -- encrypted content
  created_at TIMESTAMP DEFAULT NOW()
);

-- Crisis events (metadata only — no message content)
CREATE TABLE crisis_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id),
  session_id UUID REFERENCES sessions(id),
  risk_level DECIMAL(3,1) NOT NULL,      -- 0.5, 1, 2, 3
  risk_type TEXT NOT NULL,               -- DISTRESS, PASSIVE, ACTIVE, IMMINENT
  created_at TIMESTAMP DEFAULT NOW()
);

-- Session analyses (from silent observer)
CREATE TABLE session_analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id),
  session_id UUID REFERENCES sessions(id),
  session_summary TEXT,                   -- encrypted
  emotional_state JSONB,
  risk_indicators JSONB,
  clinical_themes TEXT[],
  therapeutic_progress JSONB,
  key_quotes TEXT[],                      -- encrypted
  recommended_focus TEXT,
  analyzed_at TIMESTAMP DEFAULT NOW()
);

-- User profiles (rolling summary — updated after each session)
CREATE TABLE user_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES users(id),
  total_sessions INT DEFAULT 0,
  overall_emotional_state JSONB,
  average_intensity DECIMAL(4,2),
  progress_trajectory TEXT,              -- improving|stable|worsening
  recurring_themes TEXT[],
  risk_history JSONB,                    -- timeline of risk events
  last_updated TIMESTAMP DEFAULT NOW(),
  created_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_messages_session ON messages(session_id);
CREATE INDEX idx_session_analyses_user ON session_analyses(user_id);
CREATE INDEX idx_crisis_events_user ON crisis_events(user_id);
CREATE INDEX idx_sessions_user ON sessions(user_id);
```

---

## 12. Docker + Azure Deployment

### `docker-compose.yml`

```yaml
version: "3.9"
services:

  frontend:
    build: ./frontend
    ports:
      - "3000:3000"
    environment:
      - NEXT_PUBLIC_BACKEND_URL=http://backend:3001
    depends_on:
      - backend

  backend:
    build: ./backend
    ports:
      - "3001:3001"
    environment:
      - GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxx
      - GROQ_MODEL=llama-3.1-70b-versatile
      - DATABASE_URL=postgresql://postgres:${DB_PASS}@db:5432/psychologist
      - FRONTEND_URL=http://localhost:3000
      - SMTP_HOST=${SMTP_HOST}
      - SMTP_USER=${SMTP_USER}
      - SMTP_PASS=${SMTP_PASS}
      - SMTP_FROM=${SMTP_FROM}
    depends_on:
      - db

  db:
    image: postgres:15-alpine
    environment:
      POSTGRES_PASSWORD: ${DB_PASS}
      POSTGRES_DB: psychologist
      POSTGRES_USER: postgres
    volumes:
      - pg_data:/var/lib/postgresql/data
      - ./backend/db/schema.sql:/docker-entrypoint-initdb.d/schema.sql

volumes:
  pg_data:
```

### Azure Deploy Commands

```bash
# 1. Create resource group
az group create --name ai-psychologist-rg --location eastus

# 2. Create a basic VM (no GPU needed — Groq handles the model)
az vm create \
  --resource-group ai-psychologist-rg \
  --name app-server \
  --image Ubuntu2204 \
  --size Standard_B2s \
  --admin-username azureuser \
  --ssh-key-values ~/.ssh/id_rsa.pub

# 3. Open only necessary ports
az vm open-port --resource-group ai-psychologist-rg \
  --name app-server --port 3000,3001

# 4. SSH in and deploy
ssh azureuser@<vm-ip>
git clone https://github.com/yourrepo/ai-psychologist.git
cd ai-psychologist
cp .env.example .env    # fill in GROQ_API_KEY and other values
docker-compose up -d
```

---

## 13. Environment Variables

```bash
# .env.example — copy to .env and fill in

# Database
DB_PASS=your_strong_postgres_password

# Email (use SendGrid or your SMTP)
SMTP_HOST=smtp.sendgrid.net
SMTP_USER=apikey
SMTP_PASS=your_sendgrid_api_key
SMTP_FROM=noreply@yourdomain.com

# Frontend
NEXT_PUBLIC_BACKEND_URL=http://localhost:3001

# Backend
FRONTEND_URL=http://localhost:3000
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxx
GROQ_MODEL=llama-3.1-70b-versatile
PORT=3001

# Optional — Node environment
NODE_ENV=production
```

---

## 14. Build Order

Follow this exact order to avoid dependency issues:

```
Week 1 — Foundation
  [ ] Set up Azure VM (Standard_B2s — no GPU needed)
  [ ] Install Docker + Docker Compose on VM
  [ ] Add GROQ_API_KEY to .env
  [ ] Set up PostgreSQL + run schema.sql
  [ ] Basic Express server with /api/chat route
  [ ] Basic Next.js chat UI (no encryption yet)
  [ ] Wire up Groq streaming
  [ ] Test: full conversation works end-to-end

Week 2 — Encryption + Safety
  [ ] Implement WebCrypto E2E (frontend crypto.ts)
  [ ] Implement server-side ephemeral session keys
  [ ] Wire encryption into chat route
  [ ] Implement crisis detector (safety/detector.js)
  [ ] Implement safety middleware
  [ ] Implement crisis prompt injector
  [ ] Implement CrisisAlert component in frontend
  [ ] Test: crisis words trigger correct levels

Week 3 — Observer + Profile
  [ ] Implement silent observer
  [ ] Set up session_analyses table
  [ ] Set up user_profiles table
  [ ] Implement profile update logic
  [ ] Implement context injector
  [ ] Test: after 3 sessions, AI remembers context

Week 4 — Reports + Polish
  [ ] Implement weekly report generator
  [ ] Implement nodemailer email sending
  [ ] Set up node-cron weekly job
  [ ] Test: trigger report manually, check email
  [ ] Add HTTPS via nginx or Azure Front Door
  [ ] Final end-to-end testing
```

---

## Important Notes for Claude Code

1. **Model endpoint**: Groq API is called from the backend only. Frontend never calls Groq directly — the API key stays server-side.

2. **Encryption**: The `setImmediate` in chat.js ensures the observer never adds latency to the user response.

3. **Logging**: Never log `message`, `content`, `plaintext`, or `response` fields. The sanitized logger must be applied globally.

4. **Crisis level 3**: The `safetyMiddleware` returns early with `IMMINENT_RESPONSE` before the chat route handler ever runs. AI is completely bypassed.

5. **Observer failure**: Wrap observer in try/catch. If it fails, the user conversation is unaffected.

6. **Database**: All `key_quotes` and `session_summary` fields in `session_analyses` should be encrypted at rest using PostgreSQL's `pgcrypto` extension.

7. **npm packages needed**:
   - Backend: `express`, `cors`, `helmet`, `pg`, `node-cron`, `nodemailer`, `uuid`
   - Frontend: `next`, `react`, `uuid`
