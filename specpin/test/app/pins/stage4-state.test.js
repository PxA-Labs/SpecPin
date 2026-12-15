// Stage 4 additions to the pin side: pinTrust, `sample` and `trust` in PanelState,
// validateSampleStep and the new error codes (stage-4.md 8, 14.1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pinTrust, getPanelState, createPin } from '../../../src/core/pin-service.js';
import { validateSampleStep } from '../../../src/core/validate.js';
import { ERROR_MESSAGES, AppError } from '../../../src/core/errors.js';
import { createSampleRepo } from '../../../src/core/sample-store.js';
import { createPinRepo } from '../../../src/core/pin-store.js';
import { SAMPLE_STEPS } from '../../../src/core/sample-doc.js';
import { createFakeKv, createFakeConfluence, createFakeJira, createFakeClock } from './fakes.js';

const code = (c) => ({ name: 'AppError', code: c });

test('pinTrust: each of the six rules, in order', () => {
  const view = { needsRepin: false, lastError: null, lastCheckedVersion: 3 };
  const page = { access: 'ok', currentVersion: 3 };
  assert.equal(pinTrust(view, page), 'verified');
  assert.equal(pinTrust(view, { ...page, currentVersion: 2 }), 'verified', 'older than the last check is fine');
  assert.equal(pinTrust(view, { ...page, currentVersion: 4 }), 'page-newer');
  assert.equal(pinTrust({ ...view, lastError: { code: 'X', version: 3 } }, { ...page, currentVersion: 4 }), 'check-failed');
  assert.equal(pinTrust({ ...view, needsRepin: true, lastError: { code: 'X' } }, { ...page, currentVersion: 4 }), 'rules-changed');
  assert.equal(pinTrust({ ...view, needsRepin: true }, { access: 'unknown', currentVersion: null }), 'page-unknown');
  assert.equal(pinTrust({ ...view, needsRepin: true }, { access: 'none', currentVersion: null }), 'page-gone');
  assert.equal(pinTrust(view, { access: 'unknown', currentVersion: null }), 'page-unknown');
});

const para = (t) => ({ type: 'paragraph', content: [{ type: 'text', text: t }] });
const h = (t) => ({ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: t }] });
const doc = { version: 1, type: 'doc', content: [h('Refunds'), para('Refunds within thirty days of delivery.')] };
const ctx = { accountId: 'acc-1', issueId: '10042', issueKey: 'SPEC-2' };

async function pinned({ withRepo = true } = {}) {
  const kv = createFakeKv();
  const confluence = createFakeConfluence({ pages: { 98765: { title: 'Secret Plan', url: 'https://x/p', versions: { 1: doc } } } });
  const sampleRepo = createSampleRepo(kv);
  const deps = { pinRepo: createPinRepo(kv), confluence, jira: createFakeJira(), clock: createFakeClock('2026-12-16T09:00:00.000Z') };
  if (withRepo) deps.sampleRepo = sampleRepo;
  await createPin(ctx, { pageId: '98765', pageVersion: 1, sectionIndexes: [0] }, deps);
  return { kv, confluence, sampleRepo, deps };
}

test('getPanelState: no pin gives sample null; a pin gives trust', async () => {
  const kv = createFakeKv();
  const deps = { pinRepo: createPinRepo(kv), confluence: createFakeConfluence(), jira: createFakeJira(), clock: createFakeClock(), sampleRepo: createSampleRepo(kv) };
  const empty = await getPanelState(ctx, deps);
  assert.equal(empty.sample, null);
  assert.equal(empty.pin, null);
  const s = await pinned();
  const panel = await getPanelState(ctx, s.deps);
  assert.equal(panel.pin.trust, 'verified');
  assert.equal(panel.sample, null);
});

test('getPanelState: trust follows the page (gone, newer)', async () => {
  const s = await pinned();
  s.confluence.addVersion('98765', 2, doc);
  assert.equal((await getPanelState(ctx, s.deps)).pin.trust, 'page-newer');
  s.confluence.setResult('98765', { ok: false, reason: 'not-found', status: 404, retryAfterSeconds: null });
  assert.equal((await getPanelState(ctx, s.deps)).pin.trust, 'page-gone');
  s.confluence.setResult('98765', { ok: false, reason: 'error', status: 500, retryAfterSeconds: null });
  assert.equal((await getPanelState(ctx, s.deps)).pin.trust, 'page-unknown');
});

test('getPanelState: sample is filled when the page has a record, without exposing it otherwise', async () => {
  const s = await pinned();
  await s.sampleRepo.save({ schemaVersion: 1, pageId: '98765', spaceId: '1', createdBy: 'acc-1', createdAt: '2026-12-16T09:00:00.000Z', variant: {}, lastWrittenVersion: 1 });
  const panel = await getPanelState(ctx, s.deps);
  assert.deepEqual(panel.sample, { steps: SAMPLE_STEPS, lastResult: null });
  assert.ok(!/[0-9a-f]{64}/.test(JSON.stringify(panel)));
  // A user who cannot see the page still learns only that it is a sample, never a title.
  s.confluence.setResult('98765', { ok: false, reason: 'not-found', status: 404, retryAfterSeconds: null });
  const hidden = await getPanelState(ctx, s.deps);
  assert.deepEqual(hidden.sample, { steps: SAMPLE_STEPS, lastResult: null });
  assert.ok(!JSON.stringify(hidden).includes('Secret Plan'));
});

test('getPanelState: no sampleRepo, or one that throws, gives sample null', async () => {
  const none = await pinned({ withRepo: false });
  assert.equal((await getPanelState(ctx, none.deps)).sample, null);
  const s = await pinned();
  s.deps.sampleRepo = { get: async () => { throw new Error('storage down'); } };
  assert.equal((await getPanelState(ctx, s.deps)).sample, null);
  const consent = Object.assign(new Error('consent'), { name: 'NEEDS_AUTHENTICATION_ERR' });
  s.deps.sampleRepo = { get: async () => { throw consent; } };
  await assert.rejects(getPanelState(ctx, s.deps), (e) => e === consent);
});

test('validateSampleStep: exact keys, a known step, a boolean', () => {
  for (const step of SAMPLE_STEPS) assert.deepEqual(validateSampleStep({ step, overwrite: false }), { step, overwrite: false });
  assert.deepEqual(validateSampleStep({ step: 'requirement', overwrite: true }), { step: 'requirement', overwrite: true });
  const bad = [
    undefined, null, [], 'x', {}, { step: 'formatting' }, { overwrite: true },
    { step: 'nope', overwrite: false }, { step: 1, overwrite: false }, { step: 'formatting', overwrite: 'yes' },
    { step: 'formatting', overwrite: 1 }, { step: 'formatting', overwrite: false, pageId: '5' },
  ];
  for (const b of bad) assert.throws(() => validateSampleStep(b), code('VALIDATION'));
  assert.throws(() => validateSampleStep({ step: 'x', overwrite: false }), { details: { field: 'step' } });
  assert.throws(() => validateSampleStep({ step: 'formatting', overwrite: 'y' }), { details: { field: 'overwrite' } });
});

test('errors: every new code has its message', () => {
  const codes = ['SAMPLE_PIN_EXISTS', 'SAMPLE_NO_CONFLUENCE', 'SAMPLE_NO_SPACE', 'SAMPLE_CREATE_FAILED', 'SAMPLE_NOT_SAMPLE', 'SAMPLE_EDITED', 'SAMPLE_CONFLICT', 'SAMPLE_EDIT_REFUSED'];
  for (const c of codes) {
    assert.ok(ERROR_MESSAGES[c].length > 20, c);
    assert.equal(new AppError(c).message, ERROR_MESSAGES[c]);
  }
  assert.equal(ERROR_MESSAGES.SAMPLE_NOT_SAMPLE, 'This issue is not pinned to a SpecPin sample page. SpecPin only edits sample pages that it created.');
});
