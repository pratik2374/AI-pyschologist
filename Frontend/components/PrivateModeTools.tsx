"use client";

import { useState } from 'react';
import { useCurrentUser } from '@/components/AuthGuard';
import { errorMessage, getChatHistory, getEmergencyContact, switchToPrivate } from '@/lib/api';
import { decryptBackup, encryptBackup } from '@/lib/privateCrypto';
import { emptyPrivateData, type PrivateData } from '@/lib/privateMemory';
import { loadPrivate, savePrivate } from '@/lib/privateStore';

const inputClass =
  'w-full bg-transparent border-b border-[#D5D0C5]/40 py-2 focus:outline-none focus:border-[#5C7060] font-serif text-base text-[#3A423C]';
const actionClass =
  'text-xs tracking-widest uppercase text-[#5C7060] hover:text-[#3A423C] transition-colors border-b border-[#5C7060]/30 pb-1 disabled:opacity-50';
const MIN_PASSWORD = 8;

const isPrivateData = (value: unknown): value is PrivateData =>
  typeof value === 'object' && value !== null && (value as PrivateData).version === 1 && Array.isArray((value as PrivateData).messages);

function download(text: string, filename: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  link.click();
  URL.revokeObjectURL(url);
}

/** Mode B: move the device-held conversation between devices as a password-protected file. */
export function PrivateBackup() {
  const { user } = useCurrentUser();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [restorePassword, setRestorePassword] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');

  const run = async (action: () => Promise<string>) => {
    setPending(true);
    setMessage('');
    try {
      setMessage(await action());
    } catch (err) {
      setMessage(err instanceof Error ? err.message : errorMessage(err));
    } finally {
      setPending(false);
    }
  };

  const exportBackup = () => run(async () => {
    if (password.length < MIN_PASSWORD) throw new Error(`Choose a backup password of at least ${MIN_PASSWORD} characters.`);
    if (password !== confirm) throw new Error('The two passwords do not match.');
    const backup = await encryptBackup(await loadPrivate(user._id), password);
    download(backup, `dr-aria-private-backup-${new Date().toISOString().slice(0, 10)}.json`);
    setPassword('');
    setConfirm('');
    return 'Backup downloaded. Keep the file and the password somewhere safe — we cannot recover either.';
  });

  const restoreBackup = () => run(async () => {
    if (!file) throw new Error('Choose a backup file first.');
    const data = await decryptBackup<unknown>(await file.text(), restorePassword);
    if (!isPrivateData(data)) throw new Error('This backup is not in a format Dr. Aria recognises.');
    await savePrivate(user._id, data);
    setRestorePassword('');
    return `Restored ${data.messages.length} messages to this browser.`;
  });

  return (
    <div className="space-y-8 text-sm text-[#6B7567]">
      <p className="leading-relaxed">
        Your conversation lives only in this browser. To keep it safe or move it to another device, download an encrypted backup.
        Restoring a backup replaces what is stored in this browser.
      </p>

      <div className="space-y-3">
        <input type="password" aria-label="Backup password" placeholder="Backup password" autoComplete="new-password"
          value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
        <input type="password" aria-label="Confirm backup password" placeholder="Confirm password" autoComplete="new-password"
          value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputClass} />
        <button type="button" onClick={exportBackup} disabled={pending} className={actionClass}>Download encrypted backup</button>
      </div>

      <div className="space-y-3">
        <input type="file" accept="application/json,.json" aria-label="Backup file"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="text-xs" />
        <input type="password" aria-label="Password of the backup" placeholder="Password of the backup" autoComplete="off"
          value={restorePassword} onChange={(e) => setRestorePassword(e.target.value)} className={inputClass} />
        <button type="button" onClick={restoreBackup} disabled={pending} className={actionClass}>Restore backup</button>
      </div>

      {message && <p role="status" className="italic">{message}</p>}
    </div>
  );
}

/**
 * Mode A → B. The full history (and the trusted person) is saved to this browser first;
 * only then does the server delete its copies and the key. Cannot be undone.
 */
export function SwitchToPrivate() {
  const { user, refreshUser } = useCurrentUser();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const switchNow = async () => {
    setPending(true);
    setError('');
    try {
      const [{ messages }, { contact, consent }] = await Promise.all([getChatHistory(), getEmergencyContact()]);
      await savePrivate(user._id, {
        ...emptyPrivateData(),
        messages: messages.map((m) => ({ id: m._id, role: m.role, content: m.content })),
        contact: contact ? { name: contact.name ?? '', phone: contact.phone ?? '', email: contact.email ?? '' } : null,
        contactConsent: consent,
      });
      await switchToPrivate();
      await refreshUser();
    } catch (err) {
      setError(errorMessage(err, 'Could not switch. Nothing was deleted; please try again.'));
      setPending(false);
    }
  };

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className={actionClass}>
        Switch to private mode
      </button>
    );
  }

  return (
    <div className="space-y-4 text-sm text-[#6B7567] leading-relaxed">
      <p>
        Your full conversation and trusted person will be saved, encrypted, in <strong>this browser only</strong>. Then everything
        on our servers — messages, summaries, insights and reports — is deleted, and Dr. Aria stops writing weekly reports.
        Clearing this browser&apos;s data would then erase your history, so download a backup afterwards. This cannot be undone.
      </p>
      {error && <p role="alert" className="text-[#A05050]">{error}</p>}
      <div className="flex gap-6">
        <button type="button" onClick={() => setConfirming(false)} disabled={pending} className={actionClass}>Keep things as they are</button>
        <button type="button" onClick={switchNow} disabled={pending} className={actionClass}>
          {pending ? 'Switching…' : 'Switch to private mode'}
        </button>
      </div>
    </div>
  );
}
