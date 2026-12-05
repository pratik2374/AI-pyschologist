import type { Metadata } from 'next';
import LegalPage from '@/components/LegalPage';

export const metadata: Metadata = { title: 'Terms · Dr. Aria' };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of use" updated="5 December 2026">
      <section>
        <h2>What Dr. Aria is</h2>
        <p>
          Dr. Aria is an AI companion for emotional wellbeing and self-help. It is not a doctor, a psychologist, a therapist
          or a medical device, and it does not diagnose, treat or prescribe. Nothing it says is medical or professional advice.
          If you are worried about your health, please see a qualified professional.
        </p>
        <p>
          Dr. Aria is an early version. It is provided as it is, may change or be unavailable at times, and we cannot promise
          that every reply will be right or helpful.
        </p>
      </section>

      <section>
        <h2>Not an emergency service</h2>
        <p>
          Dr. Aria cannot call anyone, send help or check on you in person. If you or someone else is in immediate danger, call
          112 (India) or your local emergency number. Free support lines are listed under &ldquo;Get help now&rdquo; on every page.
        </p>
      </section>

      <section>
        <h2>Who can use it</h2>
        <ul>
          <li>You must be 18 or over.</li>
          <li>The service is not offered to residents of the State of Illinois, USA.</li>
          <li>You are responsible for keeping your password safe.</li>
        </ul>
      </section>

      <section>
        <h2>Using it well</h2>
        <ul>
          <li>Don&apos;t use Dr. Aria to plan harm to yourself or anyone else, or to obtain information that could be used for it.</li>
          <li>Don&apos;t try to break, overload or misuse the service.</li>
          <li>AI can be wrong. Use your own judgement and check anything important with a person you trust or a professional.</li>
        </ul>
      </section>

      <section>
        <h2>Your data and these terms</h2>
        <p>
          How we handle your information is described in the privacy notice. You can download or erase all your data at any
          time from your profile. When we change these terms or the privacy notice, we ask you to agree again before you can
          keep chatting.
        </p>
      </section>
    </LegalPage>
  );
}
