"use client";

import { useState } from 'react';
import Link from 'next/link';
import { errorMessage, forgotPassword } from '@/lib/api';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await forgotPassword(email);
      setSent(true);
    } catch (err) {
      // The server answers identically for unknown emails, so any error here is real.
      setError(errorMessage(err, 'We could not send the link right now. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] p-6 text-[#2C332E]">
      <div className="w-full max-w-md relative z-10 animate-in fade-in duration-1000">
        <div className="text-center mb-16">
          <h1 className="text-4xl font-serif text-[#3A423C] tracking-wide mb-3">Forgot Password</h1>
          <p className="text-[#6B7567] text-xs tracking-[0.2em] uppercase">We will send you a link</p>
        </div>

        {sent ? (
          <p role="status" className="text-center font-serif text-lg text-[#5C7060]">
            If that email has an account, a reset link is on its way.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-8">
            {error && (
              <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-100 text-red-600 text-sm text-center">
                {error}
              </div>
            )}
            <input
              type="email"
              aria-label="Email"
              placeholder="Your Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full bg-transparent border-b border-[#D5D0C5]/60 py-4 px-2 focus:outline-none focus:border-[#5C7060] transition-colors placeholder-[#B8B4AA] text-lg text-center font-serif text-[#2C332E]"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-12 bg-[#3A423C] text-[#F7F5F0] rounded-full py-4 hover:bg-[#2C332E] transition-all tracking-widest uppercase text-sm disabled:opacity-50"
            >
              {loading ? 'Sending...' : 'Send reset link'}
            </button>
          </form>
        )}

        <div className="text-center mt-10">
          <Link href="/login" className="text-xs text-[#8A9386] hover:text-[#5C7060] uppercase tracking-widest transition-colors">
            Back to log in
          </Link>
        </div>
      </div>
    </div>
  );
}
