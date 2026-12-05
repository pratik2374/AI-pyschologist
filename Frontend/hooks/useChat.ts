"use client";

import { useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { createParser } from 'eventsource-parser';
import { useCurrentUser } from '@/components/AuthGuard';
import { API_URL, ApiError, errorMessage, getChatHistory, toApiError, type SafetyAlert } from '@/lib/api';

export type Message = {
  id: string;
  role: 'user' | 'aria';
  content: string;
  isError?: boolean;
};

const UNAVAILABLE = 'Dr. Aria is unavailable right now. Please try again in a moment.';

export function useChat() {
  const router = useRouter();
  const { user } = useCurrentUser();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [safety, setSafety] = useState<SafetyAlert | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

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

  const fetchHistory = async () => {
    try {
      const { messages } = await getChatHistory();
      setMessages(messages.map(m => ({ id: m._id, role: m.role, content: m.content })));
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) router.replace('/login');
      else console.error('Failed to fetch history', err);
    }
  };

  const sendMessage = async () => {
    if (!input.trim()) return;

    const userMsg: Message = { id: Date.now().toString(), role: 'user', content: input };
    appendMessage(userMsg);
    setInput('');
    setIsTyping(true);

    const ariaMsgId = (Date.now() + 1).toString();
    appendMessage({ id: ariaMsgId, role: 'aria', content: '' });

    const showError = (text: string) => {
      setMessages(prev => prev.map(m => (m.id === ariaMsgId ? { ...m, content: text, isError: true } : m)));
    };

    abortControllerRef.current = new AbortController();

    try {
      // Mode B: the server requires the context to end with this user message, and
      // the message is not yet encrypted client-side. See "Decision needed: Mode B"
      // in docs/superpowers/plans/2026-11-21-00-overview.md.
      const payload = user.encryptionMode === 'A'
        ? { message: userMsg.content }
        : {
            encryptedMessage: userMsg.content,
            conversationContext: messages
              .filter(m => !m.isError)
              .concat(userMsg)
              .map(m => ({ role: m.role === 'aria' ? 'assistant' : 'user', content: m.content })),
          };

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
              setMessages(prev => prev.map(m =>
                m.id === ariaMsgId ? { ...m, content: m.content + data.content } : m
              ));
            } else if (data.type === 'done') {
              if (data.opener) {
                appendMessage({ id: (Date.now() + 2).toString(), role: 'aria', content: data.opener });
              }
            } else if (data.type === 'safety') {
              setSafety(data);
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
    safety,
    dismissSafety: () => setSafety(null),
    sendMessage,
    stopConversation,
    fetchHistory
  };
}
