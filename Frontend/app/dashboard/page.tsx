"use client";

import { useEffect, useState } from 'react';
import { errorMessage, getPrivacyProfile, type PrivacyProfile } from '@/lib/api';
import { themeFrequency, timesPhrase, toEmotionSeries, toThemeLabel } from '@/lib/dashboard';
import WeeklyLetters from '@/components/WeeklyLetters';

export default function ProgressDashboard() {
  const [data, setData] = useState<PrivacyProfile | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getPrivacyProfile()
      .then(setData)
      .catch((err) => setError(errorMessage(err, 'Your reflections could not be loaded. Please try again in a moment.')));
  }, []);

  return (
    <div className="flex flex-col items-center pb-32 relative z-10 text-[#3A423C]">
      <div className="max-w-3xl w-full mx-auto px-6 py-16">
        <header className="mb-16 text-center animate-in fade-in duration-700">
          <h1 className="text-3xl font-serif mb-4">Reflections</h1>
          <p className="text-[#8A9386] italic text-sm">A gentle look back at your recent conversations.</p>
        </header>

        {error && <p role="alert" className="text-center font-serif text-lg text-[#8A9386]">{error}</p>}

        {data && (data.recentObservations.length === 0 ? (
          <p className="text-center font-serif text-lg text-[#8A9386] italic animate-in fade-in duration-700">
            Your reflections will appear here after a few conversations.
          </p>
        ) : (
          <Reflections data={data} />
        ))}

        <div className="mt-16">
          <WeeklyLetters />
        </div>
      </div>
    </div>
  );
}

function Reflections({ data }: { data: PrivacyProfile }) {
  const series = toEmotionSeries(data.recentObservations);
  const recurringThemes = data.profile?.recurringThemes ?? [];
  const threads: { label: string; count?: number }[] = recurringThemes.length
    ? recurringThemes.slice(0, 5).map((theme) => ({ label: toThemeLabel(theme) }))
    : themeFrequency(data.recentObservations);

  return (
    <div className="space-y-12">
      <div className="bg-white/40 backdrop-blur-md rounded-[2.5rem] p-10 border border-white/60 animate-in fade-in slide-in-from-bottom-4 duration-700 delay-100">
        <h2 className="text-xs uppercase tracking-[0.2em] text-[#8A9386] mb-8 text-center">Your Emotional Landscape</h2>

        <div
          role="img"
          aria-label={`How you have been feeling across your last ${series.length} reflections`}
          className="h-40 w-full relative flex items-end justify-between gap-2"
        >
          {series.map((height, i) => (
            <div key={i} className="w-full h-full flex items-end">
              <div
                className="w-full bg-[#5C7060] rounded-full opacity-10 hover:opacity-30 transition-opacity duration-500"
                style={{ height: `${height}%` }}
              />
            </div>
          ))}
          <svg className="absolute inset-0 h-full w-full pointer-events-none" preserveAspectRatio="none" viewBox="0 0 100 100">
            <polyline
              points={series.map((v, i) => `${((i + 0.5) / series.length) * 100},${100 - v}`).join(' ')}
              fill="none"
              stroke="#8A9386"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
              className="opacity-50"
            />
          </svg>
        </div>
      </div>

      {threads.length > 0 && (
        <div className="bg-transparent px-4 animate-in fade-in slide-in-from-bottom-4 duration-700 delay-200">
          <h2 className="text-xs uppercase tracking-[0.2em] text-[#8A9386] mb-8 text-center">Current Threads</h2>
          <ul className="space-y-6">
            {threads.map(({ label, count }, i) => (
              <li key={label} className="space-y-6">
                {i > 0 && <div className="w-full h-[1px] bg-gradient-to-r from-transparent via-[#D5D0C5] to-transparent" />}
                <div className="flex items-center justify-between">
                  <span className="font-serif text-lg">{label}</span>
                  {count !== undefined && <span className="text-xs text-[#8A9386] italic">{timesPhrase(count)}</span>}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
