"use client";

import { useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { createParser } from 'eventsource-parser';
import { useCurrentUser } from '@/components/AuthGuard';
import { API_URL, ApiError, errorMessage, getChatHistory, summarizeChapter, toApiError, type SafetyAlert } from '@/lib/api';
import { emptyPrivateData, nextSummaryBlock, requestFor, withChapter, type PrivateData } from '@/lib/privateMemory';
import { loadPrivate, savePrivate } from '@/lib/privateStore';

export type Message = {
  id: string;
  role: 'user' | 'aria';
  content: string;
  isError?: boolean;
};

const UNAVAILABLE = 'Dr. Aria is unavailable right now. Please try again in a moment.';
const STORAGE_UNAVAILABLE = 'Private mode keeps your conversation in this browser, but its storage is unavailable here (for example in a private window).';

const newId = () => crypto.randomUUID();

export function useChat() {
  const router = useRouter();
  const { user } = useCurrentUser();
  const isPrivate = user.encryptionMode === 'B';

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  // Sending waits for the history: a late history response would replace the turn in progress.
  const [historyReady, setHistoryReady] = useState(false);
  const [safety, setSafety] = useState<SafetyAlert | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const historyRequestRef = useRef(0);
  // Private mode: the device-held conversation (sealed in IndexedDB between turns).
  const privateRef = useRef<PrivateData | null>(null);

  const appendMessage = useCallback((msg: Message) => {
    setMessages(prev => [...prev, msg]);
  }, []);

  const stopConversation = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsTyping(false);
  };

  // Only the latest call applies its result (effects run twice in development).
  const fetchHistory = async () => {
    const request = ++historyRequestRef.current;
    const isLatest = () => request === historyRequestRef.current;
    try {
      if (isPrivate) {
        const stored = await loadPrivate(user._id);
        if (!isLatest()) return;
        privateRef.current = stored;
        setMessages(stored.messages);
        return;
      }
      const { messages } = await getChatHistory();
      if (!isLatest()) return;
      setMessages(messages.map(m => ({ id: m._id, role: m.role, content: m.content })));
    } catch (err) {
      if (!isLatest()) return;
      if (err instanceof ApiError && err.status === 401) router.replace('/login');
      else if (isPrivate) appendMessage({ id: newId(), role: 'aria', content: STORAGE_UNAVAILABLE, isError: true });
      else console.error('Failed to fetch history', err);
    } finally {
      if (isLatest()) setHistoryReady(true);
    }
  };

  // Folds the oldest device-held messages into a chapter once enough have built up.
  const summarizeIfNeeded = async (data: PrivateData) => {
    const block = nextSummaryBlock(data);
    if (!block) return;
    try {
      const { summary } = await summarizeChapter(block.messages, block.chapterNumber);
      privateRef.current = withChapter(privateRef.current ?? data, summary, block.upTo);
      await savePrivate(user._id, privateRef.current);
    } catch (err) {
      console.error('Private summary failed; will retry after the next message', err);
    }
  };

  // Private mode: the server cannot know the trusted person, so the banner uses the
  // device's own (consented) contact; it is sent only if the user taps "Let them know".
  const withDeviceContact = (alert: SafetyAlert): SafetyAlert => {
    const stored = privateRef.current;
    if (!isPrivate || alert.display !== 'banner' || !stored?.contact || !stored.contactConsent) return alert;
    const { name, phone, email } = stored.contact;
    return {
      ...alert,
      trustedContact: { name: name || null, phone: phone || null, canEmail: Boolean(email) },
      deviceContact: email ? { name, email } : undefined,
    };
  };

  const rememberPrivateTurn = async (turn: Message[]) => {
    const base = privateRef.current ?? emptyPrivateData();
    const next = { ...base, messages: [...base.messages, ...turn.map(({ id, role, content }) => ({ id, role, content }))] };
    await savePrivate(user._id, next);
    privateRef.current = next;
    void summarizeIfNeeded(next);
  };

  const sendMessage = async () => {
    if (!input.trim() || !historyReady || isTyping) return;

    const userMsg: Message = { id: newId(), role: 'user', content: input };
    const ariaMsgId = newId();
    appendMessage(userMsg);
    appendMessage({ id: ariaMsgId, role: 'aria', content: '' });
    setInput('');
    setIsTyping(true);

    let reply = '';
    let opener: Message | null = null;
    let failed = false;

    const showError = (text: string) => {
      failed = true;
      setMessages(prev => prev.map(m => (m.id === ariaMsgId ? { ...m, content: text, isError: true } : m)));
    };

    abortControllerRef.current = new AbortController();

    try {
      const payload = isPrivate
        ? requestFor(privateRef.current ?? emptyPrivateData(), userMsg.content)
        : { message: userMsg.content };

      const res = await fetch(`${API_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: abortControllerRef.current.signal,
        credentials: 'include',
      });

      if (!res.ok) {
        const err = await toApiError(res, UNAVAILABLE);
        if (err.status === 401) {
          router.replace('/login');
          return;
        }
        throw err;
      }

      if (!res.body) return;
      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      const parser = createParser({
        onEvent: (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type === 'chunk') {
              reply += data.content;
              setMessages(prev => prev.map(m =>
                m.id === ariaMsgId ? { ...m, content: m.content + data.content } : m
              ));
            } else if (data.type === 'done') {
              if (data.opener) {
                opener = { id: newId(), role: 'aria', content: data.opener };
                setMessages(prev => [opener!, ...prev]);
              }
            } else if (data.type === 'safety') {
              setSafety(withDeviceContact(data));
            } else if (data.type === 'error') {
              showError(data.message || UNAVAILABLE);
            }
          } catch (e) {
            console.error('SSE JSON parse error', e);
          }
        }
      });

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        parser.feed(decoder.decode(value, { stream: true }));
      }

      if (isPrivate && reply && !failed) {
        await rememberPrivateTurn([...(opener ? [opener] : []), userMsg, { id: ariaMsgId, role: 'aria', content: reply }]);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setMessages(prev => prev.filter(m => m.id !== ariaMsgId || m.content));
      } else {
        showError(errorMessage(error, UNAVAILABLE));
      }
    } finally {
      setIsTyping(false);
    }
  };

  return {
    messages,
    setMessages,
    input,
    setInput,
    isTyping,
    historyReady,
    safety,
    dismissSafety: () => setSafety(null),
    sendMessage,
    stopConversation,
    fetchHistory
  };
}
