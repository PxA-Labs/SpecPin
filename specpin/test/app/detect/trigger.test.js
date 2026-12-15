// H4: the trigger body never throws. Tested through runTrigger with fake parts: no Forge call is made.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runTrigger } from '../../../src/adapters/trigger.js';

// The installed InvocationError does not pass `instanceof` (it returns a plain object with `_retry: true`),
// so a retry request is recognised by that marker.
const isRetry = (value) => value?._retry === true && value.retryOptions?.retryReason === 'FUNCTION_RETRY_REQUEST';

const event = (retryCount) => (retryCount === undefined ? {} : { retryContext: { retryCount } });
const ok = (summary) => ({ buildDeps: () => ({}), handle: async () => summary });

test('set-up that throws asks for another try', async () => {
  const lines = [];
  const parts = { buildDeps: () => { throw Object.assign(new Error('secret page title'), { name: 'SetupBroke' }); }, handle: async () => ({}), log: (l) => lines.push(l) };
  assert.ok(isRetry(await runTrigger(event(), parts)));
  assert.equal(lines.length, 1);
  assert.ok(lines[0].startsWith('[specpin]'));
  assert.ok(lines[0].includes('SetupBroke'));
  assert.ok(!lines[0].includes('secret'));
});

test('set-up that throws on the last platform try gives undefined', async () => {
  const parts = { buildDeps: () => { throw new Error('x'); }, handle: async () => ({}), log: () => {} };
  assert.equal(await runTrigger(event(4), parts), undefined);
});

test('a handler that throws is also contained', async () => {
  const parts = { buildDeps: () => ({}), handle: async () => { throw new Error('x'); }, log: () => {} };
  assert.ok(isRetry(await runTrigger(event(0), parts)));
});

test('a retry summary gives an InvocationError, a checked summary gives undefined', async () => {
  assert.ok(isRetry(await runTrigger(event(), ok({ outcome: 'retry', retryAfterSeconds: 30, pageId: '1' }))));
  assert.equal(await runTrigger(event(), ok({ outcome: 'checked' })), undefined);
});

test('an odd error name is logged as Error', async () => {
  const lines = [];
  const parts = { buildDeps: () => { throw Object.assign(new Error('x'), { name: 'has spaces & text' }); }, handle: async () => ({}), log: (l) => lines.push(l) };
  await runTrigger(event(), parts);
  assert.ok(lines[0].includes('"Error"'));
});
