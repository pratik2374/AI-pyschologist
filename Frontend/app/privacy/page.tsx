import type { Metadata } from 'next';
import LegalPage from '@/components/LegalPage';
import PrivacyContact from '@/components/PrivacyContact';

export const metadata: Metadata = { title: 'Privacy · Dr. Aria' };

// Keep this page true to what the code does at every commit; update it in the same
// change that alters data handling, and bump CONSENT_VERSION (utils/eligibility.js).
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy notice" updated="5 December 2026">
      <section>
        <h2>What we collect</h2>
        <ul>
          <li>Account details: your name, email, a hashed password and your age at sign-up (not your date of birth).</li>
          <li>Your conversations with Dr. Aria.</li>
          <li>
            In continuous-thread mode, insights derived from them so Dr. Aria can remember you: recurring themes, a mood score
            and a short profile. In both modes, a safety record (risk level and time) when a message suggests you may be at risk.
          </li>
          <li>Optionally, a trusted person&apos;s name, phone and email, if you add one.</li>
        </ul>
      </section>

      <section>
        <h2>How it is protected</h2>
        <ul>
          <li>
            Continuous-thread mode: your messages, conversation summaries, weekly reports, trusted person, and the insights and
            safety notes derived from your conversations are encrypted at rest with a key unique to you (AES-256-GCM), and each
            encrypted item is bound to your account. Our server can decrypt them to remember you and write your reports.
          </li>
          <li>Numbers we need to look things up — risk level, mood score, dates — are stored without encryption.</li>
          <li>
            Private mode: your conversations are encrypted with a key that never leaves your browser and are stored only on that
            device. Our servers keep no message content and no profile — only a risk level, signal type and time when a message
            suggests you may be at risk. Dr. Aria still sees each message while writing its reply. Your trusted person is kept
            in your browser too, and is sent to us only for the one message if you tap &ldquo;Let them know&rdquo;. Clearing
            your browser&apos;s data erases your private history unless you download an encrypted backup, which is protected by a
            password only you know.
          </li>
          <li>
            Switching from continuous-thread to private mode copies your history to your browser, then permanently deletes our
            copies, the insights derived from them and your key.
          </li>
        </ul>
      </section>

      <section>
        <h2>Weekly reflections</h2>
        <p>
          Only if you turn them on (continuous-thread mode): every Sunday morning Dr. Aria writes a short letter about your week
          from that week&apos;s conversations. It is encrypted like your messages and read on the Reflections page. We email
          you only a notice that it is ready — the letter itself is never sent by email. You can turn this off at any time.
        </p>
      </section>

      <section>
        <h2>Who processes it</h2>
        <ul>
          <li>
            OpenAI writes Dr. Aria&apos;s replies, so each message and recent context is sent to OpenAI&apos;s API. OpenAI does not
            train on API data and keeps it for up to 30 days for abuse monitoring.
          </li>
          <li>MongoDB Atlas stores our database; Resend delivers our emails.</li>
          <li>We never sell your data or use it for advertising.</li>
        </ul>
      </section>

      <section>
        <h2>Safety</h2>
        <p>
          Every message is checked for signs that you may be at risk, so Dr. Aria can respond carefully. We record only the risk
          level and time. We never contact anyone on your behalf unless you tap &ldquo;Let them know&rdquo; in that moment, and
          only if you agreed to that option when adding a trusted person.
        </p>
      </section>

      <section>
        <h2>Your rights</h2>
        <ul>
          <li>Download a readable copy of everything our servers hold about you from your profile (&ldquo;Download my data&rdquo;).</li>
          <li>See what Dr. Aria has inferred about you on the Reflections page, and correct your details on your profile.</li>
          <li>Withdraw consent and erase everything with &ldquo;Erase my data&rdquo;; deletion is immediate and permanent.</li>
          <li>
            When this notice or our terms change, we ask for your agreement again before you can keep chatting. Until then you
            can still download or erase your data.
          </li>
          <li>You may nominate someone to exercise these rights for you if you die or cannot act; tell us who at the contact below.</li>
          <li>
            Questions, requests or complaints: <PrivacyContact />. We reply within 90 days at the latest. If you are not satisfied, you may
            complain to the Data Protection Board of India.
          </li>
        </ul>
      </section>

      <section>
        <h2>Cookies and your browser</h2>
        <p>
          We set one cookie, to keep you signed in. We use no analytics, advertising or tracking of any kind, and our fonts are
          served from our own site. Your browser also keeps the time of the last &ldquo;I&apos;m an AI&rdquo; reminder for the
          current tab and, in private mode, your encrypted conversation.
        </p>
      </section>

      <section>
        <h2>Keeping data</h2>
        <p>
          We keep your data until you erase it or delete your account. Safety records are deleted automatically after 12 months.
          We also keep anonymous monthly counts of how often support links were shown, with no link to any person.
        </p>
      </section>
    </LegalPage>
  );
}
