import type { Metadata } from 'next';
import LegalPage from '@/components/LegalPage';
import { API_URL, type Helpline } from '@/lib/api';

export const metadata: Metadata = { title: 'How Dr. Aria handles crisis' };

// Helplines come from the backend's verified list so this page can never show a stale number.
async function loadHelplines(): Promise<Helpline[]> {
  try {
    const res = await fetch(`${API_URL}/safety/helplines`, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    return (await res.json()).helplines ?? [];
  } catch {
    return [];
  }
}

// Published crisis protocol (CA SB 243 §22602(b), NY GBL §1701). Keep in step with
// ai/safety/* and docs/research/crisis-response.md.
export default async function SafetyPage() {
  const helplines = await loadHelplines();

  return (
    <LegalPage title="How Dr. Aria handles crisis" updated="5 December 2026">
      <section>
        <h2>The short version</h2>
        <p>
          Dr. Aria is an AI, not an emergency service. It cannot call anyone or send help. If you are in danger right now, call
          112 or one of the free lines below. Dr. Aria will never end the conversation because you are struggling.
        </p>
      </section>

      <section>
        <h2>Free support you can reach now</h2>
        {helplines.length > 0 ? (
          <ul>
            {helplines.map((h) => (
              <li key={h.id}>
                <strong>{h.name}</strong>: {h.number} ({h.kind === 'emergency' ? 'emergency' : h.hours})
              </li>
            ))}
          </ul>
        ) : (
          <p>Tap &ldquo;Get help now&rdquo; at the top of any page for free support lines. In an emergency in India, call 112.</p>
        )}
      </section>

      <section>
        <h2>What happens when you share something hard</h2>
        <ul>
          <li>Every message is checked, before Dr. Aria replies, for signs that you may be thinking about suicide or self-harm.</li>
          <li>
            If it looks like you might be, Dr. Aria stays with you and asks you directly and calmly how you are — asking does not
            put the idea in anyone&apos;s head. A small &ldquo;talk to a person now&rdquo; link appears with free 24/7 lines.
          </li>
          <li>
            If you have thoughts of ending your life, Dr. Aria will gently ask about your safety, help you think about what keeps
            you going and how to make things safer tonight, and share a 24/7 line alongside the conversation.
          </li>
          <li>
            If you may be in immediate danger, Dr. Aria asks whether you are safe right now, encourages you to call a 24/7 line or
            112, and shows a support banner. If you have saved a trusted person and agreed to it, Dr. Aria asks whether you&apos;d
            like them to be told — a short message is sent only if you tap &ldquo;Let them know&rdquo;, and it never includes
            anything you said.
          </li>
          <li>Phrases like &ldquo;this exam is killing me&rdquo; are understood as figures of speech.</li>
          <li>If you are worried about someone else, Dr. Aria helps you support them and reach help for them.</li>
        </ul>
      </section>

      <section>
        <h2>What we record</h2>
        <p>
          Only a risk level and the time, so Dr. Aria can check in with care next time. Nothing is shared with anyone without your
          tap. Safety records are deleted after 12 months, or immediately if you erase your data.
        </p>
      </section>

      <section>
        <h2>How we keep this reliable</h2>
        <ul>
          <li>The approach follows the Columbia Suicide Severity Rating Scale screener and crisis-line practice.</li>
          <li>Helpline numbers are checked against official sources every quarter.</li>
          <li>The safety behaviour is tested before every release against a fixed set of difficult conversations.</li>
          <li>We count, without any personal information, how often support links are shown, to report and improve.</li>
        </ul>
      </section>
    </LegalPage>
  );
}
