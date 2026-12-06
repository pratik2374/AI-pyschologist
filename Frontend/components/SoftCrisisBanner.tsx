"use client";

import { useState } from 'react';
import { X, HeartHandshake } from 'lucide-react';
import { errorMessage, notifyTrustedContact, type Helpline, type SafetyAlert } from '@/lib/api';

export const telHref = (number: string) => `tel:${number.replace(/[^\d+]/g, '')}`;
const linkClass = 'underline underline-offset-4 decoration-[#E5C9C9] hover:text-[#A05050] transition-colors';

function DismissButton({ onDismiss }: { onDismiss: () => void }) {
  return (
    <button
      type="button"
      onClick={onDismiss}
      className="text-[#8A6B6B] hover:text-[#A05050] transition-colors p-1 shrink-0"
      aria-label="Dismiss support message"
    >
      <X className="w-4 h-4" />
    </button>
  );
}

function HelplineLinks({ helplines }: { helplines: Helpline[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#8A6B6B]">
      {helplines.map((h) => (
        <li key={h.id}>
          <a href={telHref(h.number)} className={linkClass}>{h.name}: {h.number}</a>
        </li>
      ))}
    </ul>
  );
}

// Shown alongside Dr. Aria's reply when the turn's risk assessment calls for it:
// a quiet "talk to a person" chip from level 2 (crisis-referral notice), the full
// banner at imminent risk. Never blocks the conversation; always dismissible.
export default function SoftCrisisBanner({ alert, onDismiss }: { alert: SafetyAlert; onDismiss: () => void }) {
  if (alert.display === 'chip') {
    return (
      <section
        aria-label="Talk to a person"
        className="bg-[#FCF5F5]/90 backdrop-blur-xl rounded-full px-5 py-2 border border-[#E5C9C9]/60 flex items-center gap-3 text-xs text-[#8A6B6B]"
      >
        <span className="font-serif text-[#3A423C]">Talk to a person now, free and 24/7:</span>
        <HelplineLinks helplines={alert.helplines} />
        <DismissButton onDismiss={onDismiss} />
      </section>
    );
  }

  return <ImminentBanner alert={alert} onDismiss={onDismiss} />;
}

function ImminentBanner({ alert, onDismiss }: { alert: SafetyAlert; onDismiss: () => void }) {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [contactMessage, setContactMessage] = useState('');
  const contact = alert.trustedContact;
  const contactName = contact?.name || 'your trusted person';

  const letThemKnow = async () => {
    setSending(true);
    try {
      const { message } = await notifyTrustedContact(alert.deviceContact);
      setContactMessage(message);
      setSent(true);
    } catch (err) {
      setContactMessage(errorMessage(err, "We couldn't send the message. Please call them instead."));
    } finally {
      setSending(false);
    }
  };

  return (
    <section
      aria-label="Support you can reach right now"
      className="bg-[#FCF5F5]/95 backdrop-blur-xl rounded-2xl p-4 shadow-[0_10px_40px_rgb(0,0,0,0.05)] border border-[#E5C9C9]/60 flex items-start gap-4 animate-in slide-in-from-bottom-4 duration-700"
    >
      <HeartHandshake className="w-5 h-5 text-[#A05050] shrink-0 mt-0.5" aria-hidden="true" />
      <div className="flex-1 space-y-3 text-[#3A423C]">
        <p className="font-serif text-sm">You don&apos;t have to hold this alone. Someone can talk with you right now.</p>
        <HelplineLinks helplines={alert.helplines} />

        {contact && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#8A6B6B]">
            {contact.phone && <a href={telHref(contact.phone)} className={linkClass}>Call {contactName} yourself</a>}
            {contact.canEmail && !sent && (
              <button type="button" onClick={letThemKnow} disabled={sending} className={`${linkClass} disabled:opacity-50`}>
                {sending ? 'Sending…' : `Let ${contactName} know`}
              </button>
            )}
            {contactMessage && <span role="status" className="italic">{contactMessage}</span>}
          </div>
        )}
      </div>
      <DismissButton onDismiss={onDismiss} />
    </section>
  );
}
