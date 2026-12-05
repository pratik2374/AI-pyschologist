"use client";

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { errorMessage, resetPassword } from '@/lib/api';

const MIN_PASSWORD_LENGTH = 8;

const inputClass =
  'w-full bg-transparent border-b border-[#D5D0C5]/60 py-4 px-2 focus:outline-none focus:border-[#5C7060] transition-colors placeholder-[#B8B4AA] text-lg text-center font-serif text-[#2C332E]';
const linkClass = 'text-xs text-[#8A9386] hover:text-[#5C7060] uppercase tracking-widest transition-colors';

export default function ResetPassword() {
  const { token } = useParams<{ token: string }>();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [hint, setHint] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setHint(`Your password needs at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setHint('The two passwords do not match.');
      return;
    }
    setHint('');
    setLoading(true);
    setError('');
    try {
      await resetPassword(token, newPassword, confirmPassword);
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] p-6 text-[#2C332E]">
      <div className="w-full max-w-md relative z-10 animate-in fade-in duration-1000">
        <div className="text-center mb-16">
          <h1 className="text-4xl font-serif text-[#3A423C] tracking-wide mb-3">New Password</h1>
          <p className="text-[#6B7567] text-xs tracking-[0.2em] uppercase">Choose something only you know</p>
        </div>

        {done ? (
          <div role="status" className="text-center space-y-10">
            <p className="font-serif text-lg text-[#5C7060]">Password updated.</p>
            <Link href="/login" className={linkClass}>Log in</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-8">
            {error && (
              <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-100 text-red-600 text-sm text-center space-y-3">
                <p>{error}</p>
                <Link href="/forgot-password" className="underline underline-offset-4">Request a new link</Link>
              </div>
            )}
            <div className="space-y-6">
              <input
                type="password"
                aria-label="New password"
                placeholder="New Password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                className={inputClass}
              />
              <input
                type="password"
                aria-label="Confirm new password"
                placeholder="Confirm Password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                className={inputClass}
              />
            </div>
            {hint && <p role="alert" className="text-sm text-center text-[#A05050]">{hint}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-12 bg-[#3A423C] text-[#F7F5F0] rounded-full py-4 hover:bg-[#2C332E] transition-all tracking-widest uppercase text-sm disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Set password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
