"use client";

import { useCallback, useEffect, useState } from 'react';

// NY GBL §1702 requires reminding users at least every 3 hours of continuous use that
// they are talking to an AI. The clock survives reloads within the tab session.
const INTERVAL_MS = 3 * 60 * 60 * 1000;
const STORAGE_KEY = 'aria.aiReminderClockStart';

const readStart = (): number => {
  try {
    const stored = Number(sessionStorage.getItem(STORAGE_KEY));
    if (stored > 0) return stored;
    const now = Date.now();
    sessionStorage.setItem(STORAGE_KEY, String(now));
    return now;
  } catch {
    return Date.now();
  }
};

const resetStart = () => {
  try { sessionStorage.setItem(STORAGE_KEY, String(Date.now())); } catch { /* storage unavailable */ }
};

export function useAiReminder() {
  const [due, setDue] = useState(false);
  const [clockStart, setClockStart] = useState(readStart);

  useEffect(() => {
    const timer = setTimeout(() => setDue(true), Math.max(0, clockStart + INTERVAL_MS - Date.now()));
    return () => clearTimeout(timer);
  }, [clockStart]);

  const dismiss = useCallback(() => {
    resetStart();
    setDue(false);
    setClockStart(Date.now());
  }, []);

  return { due, dismiss };
}
