// Private-mode conversation memory, kept on the device. Mirrors the server's sizing
// (ai/memoryConfig.js): once more than 40 messages are unsummarised, the oldest 20 are
// summarised into a chapter; the most recent 8 chapters travel with each request.

export type PrivateMessage = { id: string; role: 'user' | 'aria'; content: string };

export type TrustedContact = { name: string; phone: string; email: string };

export type PrivateData = {
  version: 1;
  messages: PrivateMessage[];
  chapters: string[];
  summarizedUpTo: number;           // messages[0..summarizedUpTo) are covered by chapters
  contact: TrustedContact | null;
  contactConsent: boolean;
};

export const COMPRESS_THRESHOLD = 40;
export const COMPRESS_BATCH = 20;
export const WORKING_MEMORY_LIMIT = 60;
export const CHAPTER_LIMIT = 8;

export const emptyPrivateData = (): PrivateData => ({
  version: 1, messages: [], chapters: [], summarizedUpTo: 0, contact: null, contactConsent: false,
});

const toApiRole = (m: PrivateMessage) => ({ role: m.role === 'aria' ? 'assistant' : 'user', content: m.content });

/** The body fields for POST /chat: recent unsummarised turns ending with the new message, plus chapters. */
export function requestFor(data: PrivateData, newMessage: string) {
  return {
    conversationContext: [
      ...data.messages.slice(data.summarizedUpTo).map(toApiRole),
      { role: 'user', content: newMessage },
    ].slice(-WORKING_MEMORY_LIMIT),
    memory: data.chapters.slice(-CHAPTER_LIMIT),
    hasTrustedContact: Boolean(data.contact && data.contactConsent),
  };
}

/** The next block to summarise, or null while unsummarised messages are within the threshold. */
export function nextSummaryBlock(data: PrivateData) {
  if (data.messages.length - data.summarizedUpTo <= COMPRESS_THRESHOLD) return null;
  const block = data.messages.slice(data.summarizedUpTo, data.summarizedUpTo + COMPRESS_BATCH);
  return { messages: block.map(toApiRole), chapterNumber: data.chapters.length + 1, upTo: data.summarizedUpTo + block.length };
}

/** Records a chapter summary for a block returned by nextSummaryBlock. */
export const withChapter = (data: PrivateData, summary: string, upTo: number): PrivateData =>
  ({ ...data, chapters: [...data.chapters, summary], summarizedUpTo: upTo });
