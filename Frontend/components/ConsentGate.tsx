"use client";

import { useState } from 'react';
import Link from 'next/link';
import ConsentCheckboxes, { type Consents } from './ConsentCheckboxes';
import { errorMessage, recordConsent } from '@/lib/api';

// Shown instead of the app when the privacy notice or terms have changed since the user
// last agreed (or for accounts created before consent was recorded). Chat is paused
// server-side until they accept; erasing data stays available from the profile.
export default function ConsentGate({ onAccepted }: { onAccepted: () => Promise<void> }) {
  const [consents, setConsents] = useState<Consents>({ healthData: false, terms: false });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const accept = async () => {
    setPending(true);
    setError('');
    try {
      await recordConsent(consents);
      await onAccepted();
    } catch (err) {
      setError(errorMessage(err));
      setPending(false);
    }
  };

  return (
    <main className="m-auto w-full max-w-md px-6 py-24 space-y-8 text-[#3A423C]">
      <div className="text-center space-y-3">
        <h1 className="font-serif text-3xl">We&apos;ve updated our terms</h1>
        <p className="text-sm text-[#6B7567] leading-relaxed">
          Please read the privacy notice and terms, and agree to continue. If you&apos;d rather not, you can download or
          erase your data from <Link href="/profile" className="underline underline-offset-2">your profile</Link>.
        </p>
      </div>
      <ConsentCheckboxes value={consents} onChange={setConsents} />
      {error && <p role="alert" className="text-sm text-center text-[#A05050]">{error}</p>}
      <button
        type="button"
        onClick={accept}
        disabled={pending || !consents.healthData || !consents.terms}
        className="w-full bg-[#3A423C] text-[#F7F5F0] rounded-full py-4 hover:bg-[#2C332E] transition-all font-serif text-lg disabled:opacity-50"
      >
        {pending ? 'Saving…' : 'Agree and continue'}
      </button>
    </main>
  );
}
