"use client";

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ApiError, getMe, renewSession, type CurrentUser } from '@/lib/api';
import ConsentGate from './ConsentGate';

type CurrentUserContextValue = {
  user: CurrentUser;
  refreshUser: () => Promise<void>;
};

const CurrentUserContext = createContext<CurrentUserContextValue | null>(null);

export function useCurrentUser(): CurrentUserContextValue {
  const value = useContext(CurrentUserContext);
  if (!value) throw new Error('useCurrentUser must be used inside <AuthGuard>');
  return value;
}

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [consentRequired, setConsentRequired] = useState(false);
  const [unreachable, setUnreachable] = useState(false);

  const refreshUser = useCallback(async () => {
    const { user, consentRequired } = await getMe();
    setUser(user);
    setConsentRequired(consentRequired);
  }, []);

  useEffect(() => {
    renewSession()
      .then(refreshUser)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) router.replace('/login');
        else setUnreachable(true);
      });
  }, [refreshUser, router]);

  if (unreachable) {
    return (
      <p role="alert" className="m-auto px-6 text-center font-serif text-lg text-[#8A9386]">
        Aria can&apos;t be reached right now. Please try again in a moment.
      </p>
    );
  }

  if (!user) return null;

  return (
    <CurrentUserContext.Provider value={{ user, refreshUser }}>
      {/* The profile stays reachable so someone who doesn't agree can still erase their data. */}
      {consentRequired && !pathname.startsWith('/profile') ? <ConsentGate onAccepted={refreshUser} /> : children}
    </CurrentUserContext.Provider>
  );
}
