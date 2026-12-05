"use client";

import { useState } from 'react';
import { LifeBuoy, X } from 'lucide-react';
import { getHelplines, type Helpline } from '@/lib/api';
import { telHref } from './SoftCrisisBanner';

// Always-available route to a human, on every screen (docs/research/crisis-response.md A1).
// Numbers come from the server's verified list; nothing here is hard-coded.
export default function GetHelpNow() {
  const [open, setOpen] = useState(false);
  const [helplines, setHelplines] = useState<Helpline[] | null>(null);
  const [failed, setFailed] = useState(false);

  const toggle = () => {
    setOpen((wasOpen) => !wasOpen);
    if (!helplines) {
      getHelplines().then(({ helplines }) => setHelplines(helplines)).catch(() => setFailed(true));
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls="get-help-panel"
        className="flex items-center gap-2 bg-white/50 hover:bg-[#FCF5F5] backdrop-blur-md px-4 py-2 rounded-full text-xs tracking-widest uppercase text-[#A05050] shadow-sm focus-visible:ring-2 focus-visible:ring-[#A05050]/40 focus:outline-none transition-colors"
      >
        <LifeBuoy className="w-4 h-4" aria-hidden="true" /> Get help now
      </button>

      {open && (
        <section
          id="get-help-panel"
          aria-label="Free support lines"
          className="absolute right-0 mt-3 w-72 bg-[#FCF5F5]/95 backdrop-blur-xl rounded-2xl p-5 border border-[#E5C9C9]/60 shadow-[0_10px_40px_rgb(0,0,0,0.06)] text-[#3A423C]"
        >
          <div className="flex items-start justify-between gap-3 mb-3">
            <p className="font-serif text-sm">Talk to a person right now. These lines are free.</p>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="text-[#8A6B6B] hover:text-[#A05050]">
              <X className="w-4 h-4" />
            </button>
          </div>

          {failed && <p className="text-xs text-[#8A6B6B]">Couldn&apos;t load the list. In an emergency in India, call 112.</p>}
          {!helplines && !failed && <p className="text-xs text-[#8A6B6B]">Loading…</p>}

          {helplines && (
            <ul className="space-y-3 text-sm">
              {helplines.map((h) => (
                <li key={h.id}>
                  <a href={telHref(h.number)} className="font-medium underline underline-offset-4 decoration-[#E5C9C9] hover:text-[#A05050]">
                    {h.name}: {h.number}
                  </a>
                  <span className="block text-xs text-[#8A6B6B]">{h.kind === 'emergency' ? 'Emergency' : h.hours}</span>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-4 text-[11px] text-[#8A6B6B]">Dr. Aria is an AI and cannot call anyone or send help.</p>
        </section>
      )}
    </div>
  );
}
