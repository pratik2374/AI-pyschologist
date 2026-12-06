"use client";

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCurrentUser } from '@/components/AuthGuard';
import { deleteAccount, errorMessage } from '@/lib/api';
import { erasePrivate } from '@/lib/privateStore';

const CONFIRM_WORD = 'erase';

export default function EraseDataDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { user } = useCurrentUser();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [typed, setTyped] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const handleCancel = (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!pending) onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    setError('');
    try {
      await deleteAccount();
      await erasePrivate(user._id).catch(() => { /* nothing stored on this device */ });
      localStorage.clear();
      sessionStorage.clear();
      router.replace('/');
    } catch (err) {
      setError(errorMessage(err, 'Your data could not be erased. Please try again.'));
      setPending(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-modal="true"
      aria-labelledby="erase-title"
      aria-describedby="erase-description"
      onCancel={handleCancel}
      className="m-auto w-[calc(100%-3rem)] max-w-md rounded-[2rem] border border-[#E5C9C9]/60 bg-[#FCF5F5] p-8 text-[#3A423C] shadow-[0_10px_40px_rgb(0,0,0,0.08)] backdrop:bg-[#2C332E]/20 backdrop:backdrop-blur-sm"
    >
      <form onSubmit={handleSubmit} className="space-y-6 text-center">
        <h2 id="erase-title" className="font-serif text-2xl text-[#A05050]">Erase everything?</h2>
        <p id="erase-description" className="text-sm text-[#8A6B6B] leading-relaxed">
          This permanently deletes your account, conversations, memories and insights. It cannot be undone.
        </p>

        <div className="flex flex-col text-left">
          <label htmlFor="erase-confirm" className="text-xs uppercase tracking-[0.2em] text-[#8A6B6B] mb-2">
            Type &ldquo;{CONFIRM_WORD}&rdquo; to confirm
          </label>
          <input
            id="erase-confirm"
            type="text"
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            disabled={pending}
            className="bg-transparent border-b border-[#E5C9C9] py-2 focus:outline-none focus:border-[#A05050] font-serif text-lg text-[#3A423C]"
          />
        </div>

        {error && <p role="alert" className="text-sm text-[#A05050]">{error}</p>}

        <div className="flex items-center justify-center gap-8 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            className="text-xs tracking-widest uppercase text-[#8A9386] hover:text-[#5C7060] transition-colors disabled:opacity-50"
          >
            Keep my data
          </button>
          <button
            type="submit"
            disabled={pending || typed.trim() !== CONFIRM_WORD}
            className="text-xs tracking-widest uppercase font-medium text-[#A05050] hover:text-[#7A3A3A] transition-colors border-b border-[#A05050]/30 pb-1 disabled:opacity-40"
          >
            {pending ? 'Erasing…' : 'Erase permanently'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
