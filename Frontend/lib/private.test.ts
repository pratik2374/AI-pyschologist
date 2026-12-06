import test from 'node:test';
import assert from 'node:assert/strict';
import { decryptBackup, encryptBackup, newDeviceKey, openJson, sealJson } from './privateCrypto.ts';
import {
  COMPRESS_BATCH, COMPRESS_THRESHOLD, CHAPTER_LIMIT, emptyPrivateData, nextSummaryBlock, requestFor, withChapter,
  type PrivateData,
} from './privateMemory.ts';

const withMessages = (n: number): PrivateData => ({
  ...emptyPrivateData(),
  messages: Array.from({ length: n }, (_, i) => ({ id: String(i), role: i % 2 ? 'aria' : 'user', content: `m${i}` })),
});

test('device sealing round-trips and uses a fresh IV each time', async () => {
  const key = await newDeviceKey();
  const a = await sealJson(key, { hello: 'world' });
  const b = await sealJson(key, { hello: 'world' });
  assert.notEqual(a.iv, b.iv);
  assert.deepEqual(await openJson(key, a), { hello: 'world' });
});

test('the device key cannot be exported', async () => {
  const key = await newDeviceKey();
  assert.equal(key.extractable, false);
  await assert.rejects(crypto.subtle.exportKey('raw', key));
});

test('backups open only with the right password', async () => {
  const backup = await encryptBackup({ messages: ['x'] }, 'correct horse', 1000);
  assert.deepEqual(await decryptBackup(backup, 'correct horse'), { messages: ['x'] });
  await assert.rejects(decryptBackup(backup, 'wrong'), /Wrong password/);
  await assert.rejects(decryptBackup('{"format":"other"}', 'x'), /not a Dr. Aria private backup/);
});

test('requests carry unsummarised turns ending with the new message, plus recent chapters', () => {
  const data = withChapter(withMessages(30), 'chapter', 20);
  const request = requestFor({ ...data, chapters: Array(CHAPTER_LIMIT + 2).fill('c') }, 'new');
  assert.equal(request.conversationContext.length, 11);
  assert.deepEqual(request.conversationContext.at(-1), { role: 'user', content: 'new' });
  assert.equal(request.conversationContext[0].content, 'm20');
  assert.equal(request.memory.length, CHAPTER_LIMIT);
  assert.equal(request.hasTrustedContact, false);
});

test('summaries start once unsummarised messages exceed the threshold', () => {
  assert.equal(nextSummaryBlock(withMessages(COMPRESS_THRESHOLD)), null);
  const block = nextSummaryBlock(withMessages(COMPRESS_THRESHOLD + 1))!;
  assert.equal(block.messages.length, COMPRESS_BATCH);
  assert.equal(block.chapterNumber, 1);
  assert.equal(block.upTo, COMPRESS_BATCH);
  assert.equal(block.messages[1].role, 'assistant');
});

test('the trusted contact is offered only with consent', () => {
  const contact = { name: 'Asha', phone: '1', email: 'a@example.com' };
  assert.equal(requestFor({ ...emptyPrivateData(), contact, contactConsent: false }, 'x').hasTrustedContact, false);
  assert.equal(requestFor({ ...emptyPrivateData(), contact, contactConsent: true }, 'x').hasTrustedContact, true);
});
