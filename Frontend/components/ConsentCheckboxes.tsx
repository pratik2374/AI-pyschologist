"use client";

import Link from 'next/link';

export type Consents = { healthData: boolean; terms: boolean };

// The two separate, unticked agreements (DPDP §6), shared by sign-up and the
// re-consent screen shown when the privacy notice or terms change.
export default function ConsentCheckboxes({ value, onChange }: { value: Consents; onChange: (next: Consents) => void }) {
  return (
    <div className="space-y-4 text-xs text-[#6B7567] leading-relaxed">
      <p className="text-center italic">
        Dr. Aria is an AI companion for self-help, not a doctor, a therapist or an emergency service.
      </p>
      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={value.healthData}
          onChange={(e) => onChange({ ...value, healthData: e.target.checked })}
          className="mt-0.5 accent-[#5C7060]"
        />
        <span>
          I agree that what I share, including information about my mental health, is processed to provide this service,
          as described in the <Link href="/privacy" target="_blank" className="underline underline-offset-2">privacy notice</Link>.
        </span>
      </label>
      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={value.terms}
          onChange={(e) => onChange({ ...value, terms: e.target.checked })}
          className="mt-0.5 accent-[#5C7060]"
        />
        <span>
          I am 18 or over and I accept the <Link href="/terms" target="_blank" className="underline underline-offset-2">terms</Link>.
        </span>
      </label>
    </div>
  );
}
