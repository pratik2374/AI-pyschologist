"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Shield, AlertCircle } from 'lucide-react';
import { useCurrentUser } from '@/components/AuthGuard';
import EraseDataDialog from '@/components/EraseDataDialog';
import { PrivateBackup, SwitchToPrivate } from '@/components/PrivateModeTools';
import { errorMessage, exportMyData, getEmergencyContact, logout, updateEmergencyContact, updateProfile } from '@/lib/api';
import { downloadJson } from '@/lib/download';
import type { TrustedContact } from '@/lib/privateMemory';
import { loadPrivate, savePrivate } from '@/lib/privateStore';

// Where the trusted person is kept: sealed on the server (continuous thread) or only
// in this browser (private mode). One form, two stores.
type ContactSource = {
  load: () => Promise<{ contact: TrustedContact | null; consent: boolean }>;
  save: (contact: TrustedContact, consent: boolean) => Promise<unknown>;
};

const serverContacts: ContactSource = {
  load: async () => {
    const { contact, consent } = await getEmergencyContact();
    return { contact: contact && { name: contact.name ?? '', phone: contact.phone ?? '', email: contact.email ?? '' }, consent };
  },
  save: (contact, consent) => updateEmergencyContact({ ...contact, consent }),
};

const deviceContacts = (userId: string): ContactSource => ({
  load: async () => {
    const data = await loadPrivate(userId);
    return { contact: data.contact, consent: data.contactConsent };
  },
  save: async (contact, consent) => {
    const data = await loadPrivate(userId);
    await savePrivate(userId, { ...data, contact, contactConsent: consent });
  },
});

const saveButtonClass =
  'text-xs tracking-widest uppercase text-[#5C7060] hover:text-[#3A423C] transition-colors border-b border-[#5C7060]/30 pb-1 disabled:opacity-50';

function useSave(action: () => Promise<unknown>, doneMessage = 'Saved') {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');

  const save = async () => {
    setPending(true);
    setMessage('');
    try {
      await action();
      setMessage(doneMessage);
    } catch (err) {
      setMessage(errorMessage(err));
    } finally {
      setPending(false);
    }
  };

  return { save, pending, message };
}

function SaveRow({ label, onSave, pending, message }: { label: string; onSave: () => void; pending: boolean; message: string }) {
  return (
    <div className="flex items-center justify-end gap-4">
      <span role="status" className="text-xs italic text-[#8A9386]">{message}</span>
      <button type="button" onClick={onSave} disabled={pending} className={saveButtonClass}>
        {pending ? 'Saving…' : label}
      </button>
    </div>
  );
}

export default function ProfileSettings() {
  const { user } = useCurrentUser();
  const [eraseOpen, setEraseOpen] = useState(false);

  return (
    <div className="flex flex-col items-center pb-32 relative z-10 text-[#3A423C]">
      <div className="w-full max-w-2xl px-6 py-16">
        <h1 className="text-4xl font-serif mb-16 text-center">You</h1>

        <div className="space-y-16">
          <ProfileDetails />

          <section className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700 delay-100">
            <h2 className="text-xs uppercase tracking-[0.2em] text-[#8A9386] border-b border-[#D5D0C5]/40 pb-3 flex items-center gap-2">
              <Shield className="w-3 h-3" /> Safety Network
            </h2>
            <div className="bg-white/30 backdrop-blur-md p-8 rounded-[2rem] border border-white/50">
              <p className="text-sm text-[#8A9386] mb-6 leading-relaxed">
                A trusted person we can reach out to if you ever feel overwhelmed and need an external anchor.
                {user.encryptionMode === 'B' && ' In private mode they are kept only in this browser.'}
              </p>
              <EmergencyContactForm source={user.encryptionMode === 'B' ? deviceContacts(user._id) : serverContacts} />
            </div>
          </section>

          <section className="space-y-6">
            <h2 className="text-xs uppercase tracking-[0.2em] text-[#8A9386] border-b border-[#D5D0C5]/40 pb-3">Privacy</h2>
            {user.encryptionMode === 'B' ? (
              <PrivateBackup />
            ) : (
              <div className="space-y-4 text-sm text-[#6B7567] leading-relaxed">
                <p>
                  Your conversations are encrypted on our servers so Dr. Aria can remember you. You can move them to this browser
                  only, so our servers keep nothing you write.
                </p>
                <WeeklyReflectionsToggle />
                <SwitchToPrivate />
              </div>
            )}
            <DownloadMyData />
          </section>

          <LogoutRow />

          <section className="space-y-6 pt-12 animate-in fade-in slide-in-from-bottom-4 duration-700 delay-200">
            <div className="p-8 rounded-[2rem] border border-[#E5C9C9]/50 bg-[#FCF5F5]/50 backdrop-blur-sm">
              <div className="flex flex-col items-center text-center gap-4">
                <AlertCircle className="w-6 h-6 text-[#A05050]/70" />
                <div>
                  <h2 className="font-serif text-lg text-[#A05050] mb-2">Forget Everything</h2>
                  <p className="text-sm text-[#8A6B6B] mb-6 max-w-sm mx-auto leading-relaxed">
                    Ask Aria to permanently erase all memories, insights, and journals. We will start completely fresh.
                  </p>
                  <button
                    type="button"
                    onClick={() => setEraseOpen(true)}
                    className="text-xs tracking-widest uppercase font-medium text-[#A05050] hover:text-[#7A3A3A] transition-colors border-b border-[#A05050]/30 pb-1"
                  >
                    Erase My Data
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {eraseOpen && <EraseDataDialog onClose={() => setEraseOpen(false)} />}
    </div>
  );
}

function ProfileDetails() {
  const { user, refreshUser } = useCurrentUser();
  const [preferredName, setPreferredName] = useState(user.preferredName || user.name);
  const [city, setCity] = useState(user.city ?? '');
  const { save, pending, message } = useSave(async () => {
    await updateProfile({ preferredName, city });
    await refreshUser();
  });

  return (
    <section className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="space-y-8">
        <div className="flex flex-col group">
          <label htmlFor="preferred-name" className="text-xs uppercase tracking-[0.2em] text-[#8A9386] mb-2">I call you</label>
          <input
            id="preferred-name"
            type="text"
            value={preferredName}
            onChange={(e) => setPreferredName(e.target.value)}
            className="bg-transparent border-b border-[#D5D0C5]/40 py-2 focus:outline-none focus:border-[#5C7060] text-2xl font-serif text-[#3A423C] transition-colors w-full"
          />
        </div>
        <div className="flex flex-col group">
          <label htmlFor="city" className="text-xs uppercase tracking-[0.2em] text-[#8A9386] mb-2">You are joining from</label>
          <input
            id="city"
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="bg-transparent border-b border-[#D5D0C5]/40 py-2 focus:outline-none focus:border-[#5C7060] text-xl font-serif text-[#3A423C] transition-colors w-full"
          />
        </div>
      </div>
      <SaveRow label="Save" onSave={save} pending={pending} message={message} />
    </section>
  );
}

function LogoutRow() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const handleLogout = async () => {
    setPending(true);
    setError('');
    try {
      await logout();
      router.replace('/login');
    } catch (err) {
      setError(errorMessage(err, 'Could not log out. Please try again.'));
      setPending(false);
    }
  };

  return (
    <div className="flex items-center justify-center gap-4">
      {error && <span role="alert" className="text-xs italic text-[#A05050]">{error}</span>}
      <button type="button" onClick={handleLogout} disabled={pending} className={saveButtonClass}>
        {pending ? 'Logging out…' : 'Log out'}
      </button>
    </div>
  );
}

// DPDP right of access: everything the server holds about the user, opened, as one file.
function DownloadMyData() {
  const { user } = useCurrentUser();
  const { save, pending, message } = useSave(async () => {
    const data = await exportMyData();
    downloadJson(JSON.stringify(data, null, 2), `dr-aria-my-data-${new Date().toISOString().slice(0, 10)}.json`);
  }, 'Downloaded');

  return (
    <div className="space-y-3 text-sm text-[#6B7567] leading-relaxed">
      <p>
        Download a copy of everything our servers hold about you, readable, in one file.
        {user.encryptionMode === 'B' && ' Your conversation is not in it: it lives only in this browser.'}
      </p>
      <div className="flex items-center justify-end gap-4">
        <span role="status" className="text-xs italic text-[#8A9386]">{message}</span>
        <button type="button" onClick={save} disabled={pending} className={saveButtonClass}>
          {pending ? 'Preparing…' : 'Download my data'}
        </button>
      </div>
    </div>
  );
}

function WeeklyReflectionsToggle() {
  const { user, refreshUser } = useCurrentUser();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const toggle = async (reportOptIn: boolean) => {
    setPending(true);
    setError('');
    try {
      await updateProfile({ reportOptIn });
      await refreshUser();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <label className="flex items-start gap-3 cursor-pointer">
      <input
        type="checkbox"
        checked={Boolean(user.reportOptIn)}
        onChange={(e) => toggle(e.target.checked)}
        disabled={pending}
        className="mt-1 accent-[#5C7060]"
      />
      <span>
        <span className="block font-serif text-base text-[#3A423C]">Weekly reflection</span>
        Every Sunday morning Dr. Aria writes you a short letter about your week, which you read on the Reflections page. We
        email you only a notice that it&apos;s ready — never the letter itself.
        {error && <span role="alert" className="block text-[#A05050] mt-1">{error}</span>}
      </span>
    </label>
  );
}

function EmergencyContactForm({ source }: { source: ContactSource }) {
  const [contact, setContact] = useState<TrustedContact>({ name: '', phone: '', email: '' });
  const [consent, setConsent] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const { save, pending, message } = useSave(() => source.save(contact, consent));

  useEffect(() => {
    source.load()
      .then(({ contact, consent }) => {
        if (contact) setContact(contact);
        setConsent(consent);
        setLoaded(true);
      })
      .catch((err) => setLoadError(errorMessage(err, 'Your safety contact could not be loaded.')));
    // The source is chosen once per account mode; reloading on every render is not wanted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loadError) return <p role="alert" className="text-sm text-[#A05050]">{loadError}</p>;

  return (
    <div className="space-y-6">
      <input
        type="text"
        aria-label="Their name"
        placeholder="Their Name"
        value={contact.name}
        onChange={(e) => setContact({ ...contact, name: e.target.value })}
        disabled={!loaded}
        className="w-full bg-transparent border-b border-[#D5D0C5]/40 py-2 focus:outline-none focus:border-[#5C7060] font-serif text-lg text-[#3A423C]"
      />
      <input
        type="tel"
        aria-label="Their number"
        placeholder="Their Number"
        value={contact.phone}
        onChange={(e) => setContact({ ...contact, phone: e.target.value })}
        disabled={!loaded}
        className="w-full bg-transparent border-b border-[#D5D0C5]/40 py-2 focus:outline-none focus:border-[#5C7060] font-serif text-lg text-[#3A423C]"
      />
      <input
        type="email"
        aria-label="Their email"
        placeholder="Their Email (used only if you tap “Let them know”)"
        value={contact.email}
        onChange={(e) => setContact({ ...contact, email: e.target.value })}
        disabled={!loaded}
        className="w-full bg-transparent border-b border-[#D5D0C5]/40 py-2 focus:outline-none focus:border-[#5C7060] font-serif text-lg text-[#3A423C]"
      />
      <label className="flex items-start gap-3 text-xs text-[#6B7567] leading-relaxed cursor-pointer">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          disabled={!loaded}
          className="mt-0.5 accent-[#5C7060]"
        />
        <span>
          If you ever tell Dr. Aria you&apos;re in immediate danger, she will <strong>ask</strong> whether you&apos;d like her to let
          this person know. <strong>Nothing is ever sent unless you tap &ldquo;Let them know&rdquo; at that moment.</strong> The
          email only says you&apos;re going through a very hard time and would value their support, with free 24/7 helpline
          numbers. It never includes anything you said in chat. Dr. Aria is an AI: she can&apos;t call emergency services or check on
          you in person. I understand and want Aria to offer this.
        </span>
      </label>
      <SaveRow label="Save contact" onSave={save} pending={pending || !loaded} message={message} />
    </div>
  );
}
