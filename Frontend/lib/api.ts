export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function toApiError(res: Response, fallback = 'Request failed'): Promise<ApiError> {
  const body = await res.json().catch(() => null);
  return new ApiError(res.status, body?.message ?? fallback);
}

export function errorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  return err instanceof ApiError ? err.message : fallback;
}

export async function apiFetch<T>(path: string, init: RequestInit = {}, fetchImpl: typeof fetch = fetch): Promise<T> {
  const res = await fetchImpl(`${API_URL}${path}`, { ...init, credentials: 'include' });
  if (!res.ok) throw await toApiError(res);
  return res.json();
}

function withJson(method: string, body: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

export type EncryptionMode = 'A' | 'B';

export type CurrentUser = {
  _id: string;
  name: string;
  preferredName?: string;
  city?: string;
  encryptionMode: EncryptionMode;
  reportOptIn?: boolean;
};

export type EmergencyContact = {
  name: string | null;
  phone: string | null;
  email: string | null;
};

export type Observation = {
  emotionalState: number;
  themes: string[];
  createdAt: string;
};

export type PrivacyProfile = {
  profile: { recurringThemes: string[] } | null;
  recentObservations: Observation[];
};

export type HistoryMessage = {
  _id: string;
  role: 'user' | 'aria';
  content: string;
};

export type Helpline = {
  id: string;
  name: string;
  number: string;
  hours: string;
  kind: 'helpline' | 'emergency';
};

export type SafetyAlert = {
  level: number;
  display: 'chip' | 'banner';
  helplines: Helpline[];
  trustedContact: { name: string | null; phone: string | null; canEmail: boolean } | null;
  // Private mode: filled on the device from its own store, sent only with "Let them know".
  deviceContact?: { name: string; email: string };
};

export type SignupDetails = {
  name: string;
  preferredName: string;
  email: string;
  password: string;
  otp: string;
  dateOfBirth: string;
  consents: { healthData: boolean; terms: boolean };
  encryptionMode: EncryptionMode;
};

export async function renewSession(): Promise<void> {
  await apiFetch('/auth/refresh', { method: 'POST' }).catch(() => {});
}

export const requestOtp = (email: string) => apiFetch('/auth/generate-otp', withJson('POST', { email }));

export const signup = (details: SignupDetails) => apiFetch('/auth/signup', withJson('POST', details));

export const login = (email: string, password: string) =>
  apiFetch('/auth/login', withJson('POST', { email, password }));

export const logout = () => apiFetch('/auth/logout', { method: 'POST' });

export const forgotPassword =(email: string) => apiFetch('/auth/forgot-password', withJson('POST', { email }));

export const resetPassword = (token: string, newPassword: string, confirmPassword: string) =>
  apiFetch(`/auth/reset-password/${encodeURIComponent(token)}`, withJson('POST', { newPassword, confirmPassword }));

export const getMe = () => apiFetch<{ user: CurrentUser; consentRequired: boolean }>('/auth/me');

export const recordConsent = (consents: { healthData: boolean; terms: boolean }) =>
  apiFetch('/privacy/consent', withJson('POST', consents));

// Everything the server holds about the user, opened for them (DPDP right of access).
export const exportMyData = () => apiFetch<Record<string, unknown>>('/privacy/export');

export const getPrivacyContact = () => apiFetch<{ email: string | null }>('/privacy/contact');

export const updateProfile = (changes: { preferredName?: string; city?: string; reportOptIn?: boolean }) =>
  apiFetch<{ user: CurrentUser }>('/auth/profile', withJson('PUT', changes));

export const getEmergencyContact = () =>
  apiFetch<{ contact: EmergencyContact | null; consent: boolean }>('/privacy/emergency-contact');

export const updateEmergencyContact = (contact: { name?: string; phone?: string; email?: string; consent: boolean }) =>
  apiFetch('/privacy/emergency-contact', withJson('PUT', contact));

export const getHelplines = () => apiFetch<{ helplines: Helpline[] }>('/safety/helplines');

export const deleteAccount = () => apiFetch('/privacy/account', withJson('DELETE', { confirmDelete: true }));

export type ReportsResponse = {
  available: boolean;
  optedIn: boolean;
  reports: { id: string; weekOf: string; letter: string; createdAt: string }[];
};

export const getReports = () => apiFetch<ReportsResponse>('/privacy/reports');

export const getPrivacyProfile = () => apiFetch<PrivacyProfile>('/privacy/profile');

// Private mode sends the device-held contact with the tap; the server never stores it.
export const notifyTrustedContact = (deviceContact?: { name: string; email: string }) =>
  apiFetch<{ status: string; message: string }>(
    '/safety/notify-contact',
    withJson('POST', deviceContact ? { contact: deviceContact, consent: true } : {})
  );

export const switchToPrivate = () =>
  apiFetch<{ message: string }>('/privacy/switch-to-private', withJson('POST', { confirmSwitch: true }));

// Private mode: the server summarises device-held messages and stores nothing.
export const summarizeChapter = (messages: { role: string; content: string }[], chapterNumber: number) =>
  apiFetch<{ summary: string }>('/chat/summarize', withJson('POST', { messages, chapterNumber }));

export const getChatHistory = () => apiFetch<{ messages: HistoryMessage[] }>('/chat/history');
