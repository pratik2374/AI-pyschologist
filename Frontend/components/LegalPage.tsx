import Link from 'next/link';

// Shared layout for the public policy pages (/terms, /privacy, /safety).
export default function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main className="relative z-10 mx-auto w-full max-w-2xl px-6 py-24 text-[#3A423C]">
      <h1 className="font-serif text-4xl mb-2">{title}</h1>
      <p className="text-xs uppercase tracking-[0.2em] text-[#8A9386] mb-12">
        Last updated {updated} · Draft pending legal review
      </p>
      <div className="space-y-8 text-sm leading-relaxed text-[#4A524C] [&_h2]:font-serif [&_h2]:text-xl [&_h2]:text-[#3A423C] [&_h2]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1">
        {children}
      </div>
      <nav className="mt-16 flex gap-6 text-xs uppercase tracking-widest text-[#8A9386]">
        <Link href="/terms" className="hover:text-[#5C7060]">Terms</Link>
        <Link href="/privacy" className="hover:text-[#5C7060]">Privacy</Link>
        <Link href="/safety" className="hover:text-[#5C7060]">How we handle crisis</Link>
        <Link href="/" className="hover:text-[#5C7060]">Home</Link>
      </nav>
    </main>
  );
}
