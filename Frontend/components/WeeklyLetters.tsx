"use client";

import { useEffect, useState } from 'react';
import { errorMessage, getReports, type ReportsResponse } from '@/lib/api';

const weekLabel = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// Weekly reflections are read here only — the email just says one is ready.
export default function WeeklyLetters() {
  const [data, setData] = useState<ReportsResponse | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getReports()
      .then((response) => {
        setData(response);
        setOpenId(response.reports[0]?.id ?? null);
      })
      .catch((err) => setError(errorMessage(err, 'Your weekly reflections could not be loaded.')));
  }, []);

  if (error) return <p role="alert" className="text-center text-sm text-[#8A9386]">{error}</p>;
  if (!data) return null;

  return (
    <section className="space-y-6 animate-in fade-in duration-700" aria-labelledby="weekly-letters">
      <h2 id="weekly-letters" className="text-xs uppercase tracking-[0.2em] text-[#8A9386] text-center">Weekly reflections</h2>

      {!data.available && (
        <p className="text-center text-sm italic text-[#8A9386]">
          Weekly reflections need your conversation history, which private mode keeps only on your device.
        </p>
      )}
      {data.available && data.reports.length === 0 && (
        <p className="text-center text-sm italic text-[#8A9386]">
          {data.optedIn
            ? 'Your first reflection will arrive on Sunday morning after a week of conversations.'
            : 'Turn on weekly reflections on your profile to get a short letter from Dr. Aria every Sunday.'}
        </p>
      )}

      <ul className="space-y-4">
        {data.reports.map((report) => {
          const open = openId === report.id;
          return (
            <li key={report.id} className="bg-white/40 backdrop-blur-md rounded-[2rem] border border-white/60">
              <button
                type="button"
                onClick={() => setOpenId(open ? null : report.id)}
                aria-expanded={open}
                className="w-full px-8 py-5 text-left font-serif text-lg flex justify-between items-center"
              >
                <span>Week of {weekLabel(report.weekOf)}</span>
                <span className="text-xs text-[#8A9386]" aria-hidden="true">{open ? '−' : '+'}</span>
              </button>
              {open && (
                <div className="px-8 pb-8 space-y-4 text-[#4A524C] leading-relaxed">
                  {report.letter.split(/\n{2,}/).map((paragraph, i) => <p key={i}>{paragraph}</p>)}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
