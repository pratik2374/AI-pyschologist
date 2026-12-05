"use client";

import { useEffect, useState } from 'react';
import { getPrivacyContact } from '@/lib/api';

// The grievance contact is configured on the server (PRIVACY_CONTACT_EMAIL), so the
// notice never ships a stale address. Until it loads, or if it is unset, fall back.
export default function PrivacyContact() {
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    getPrivacyContact().then(({ email }) => setEmail(email)).catch(() => {});
  }, []);

  return email
    ? <a href={`mailto:${email}`}>{email}</a>
    : <>a reply to any email we have sent you</>;
}
