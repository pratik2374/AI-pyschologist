import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apiFetch, ApiError, errorMessage } from './api.ts';

function fakeFetch(respond: () => Response) {
  const calls: { url: string; init: RequestInit }[] = [];
  const impl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return respond();
  }) as typeof fetch;
  return { impl, calls };
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

test('returns the parsed body on 200 and always sends credentials', async () => {
  const { impl, calls } = fakeFetch(() => json(200, { success: true, user: { name: 'A' } }));

  const data = await apiFetch('/auth/me', {}, impl);

  assert.deepEqual(data, { success: true, user: { name: 'A' } });
  assert.equal(calls[0].url, 'http://localhost:4000/api/v1/auth/me');
  assert.equal(calls[0].init.credentials, 'include');
});

test('rejects with the server message on 400', async () => {
  const { impl } = fakeFetch(() => json(400, { success: false, message: 'x' }));

  await assert.rejects(apiFetch('/auth/profile', {}, impl), (err: unknown) => {
    assert.ok(err instanceof ApiError);
    assert.equal(err.status, 400);
    assert.equal(err.message, 'x');
    return true;
  });
});

test('rejects on 401 after exactly one call', async () => {
  const { impl, calls } = fakeFetch(() => json(401, { success: false, message: 'Authentication required' }));

  await assert.rejects(apiFetch('/auth/me', {}, impl), { status: 401 });
  assert.equal(calls.length, 1);
});

test('falls back to a generic message when the error body is not JSON', async () => {
  const { impl } = fakeFetch(() => new Response('<html>oops</html>', { status: 500 }));

  await assert.rejects(apiFetch('/privacy/profile', {}, impl), { status: 500, message: 'Request failed' });
});

test('errorMessage uses the server message only for ApiError', () => {
  assert.equal(errorMessage(new ApiError(429, 'Too many attempts.')), 'Too many attempts.');
  assert.equal(errorMessage(new TypeError('Failed to fetch'), 'Offline'), 'Offline');
});
