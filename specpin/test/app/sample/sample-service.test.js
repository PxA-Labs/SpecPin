// createSample and applySampleStep on in-memory fakes (stage-4.md 7, 14.1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPin } from '../../../src/core/pin-service.js';
import { createSample, applySampleStep } from '../../../src/core/sample-service.js';
import { buildSampleDoc, INITIAL_VARIANT, SAMPLE_TITLE, sampleTitleWithTime } from '../../../src/core/sample-doc.js';
import { setup, ACCOUNT } from './fakes.js';

const step = (name, overwrite = false) => ({ step: name, overwrite });
const prefixes = (kv) => [...new Set(Object.keys(kv.dump()).map((k) => k.split(':')[0]))].sort();

async function created(options) {
  const s = setup(options);
  const panel = await createSample(s.ctx, s.deps);
  return { ...s, panel };
}

// ---- createSample ----------------------------------------------------------

test('createSample: happy path creates a page, pins two sections, stores sample, pin and page keys', async () => {
  const { kv, site, panel } = await created();
  assert.deepEqual(prefixes(kv), ['page', 'pin', 'sample']);
  assert.deepEqual(panel.sample.lastResult, { action: 'created', pageVersion: 1, checkedDirectly: false, check: null, flagged: 0, changed: 0, earlier: 0, pinned: 2 });
  assert.equal(panel.pin.sections.length, 2);
  assert.deepEqual(panel.pin.sections.map((x) => x.label), ['Refunds', 'Delivery']);
  assert.ok(panel.pin.sections.every((x) => x.verdict === 'unchanged'));
  assert.equal(panel.pin.trust, 'verified');
  assert.equal(panel.page.title, SAMPLE_TITLE);
  assert.equal(site.callsOf('createPage').length, 1);
  assert.equal(site.callsOf('createPage')[0].spaceId, '100', 'own personal space first');
  assert.equal(site.callsOf('updatePage').length, 0);
  const record = kv.dump()['sample:9001'];
  assert.deepEqual(record, {
    schemaVersion: 1, pageId: '9001', spaceId: '100', createdBy: ACCOUNT, createdAt: '2026-12-16T09:30:00.000Z',
    variant: INITIAL_VARIANT, lastWrittenVersion: 1,
  });
  assert.ok(!/[0-9a-f]{64}/.test(JSON.stringify(panel)));
});

test('createSample: a viewer creates nothing', async () => {
  const s = setup({ canEdit: false });
  await assert.rejects(createSample(s.ctx, s.deps), { code: 'FORBIDDEN' });
  assert.equal(s.site.calls.length, 0);
  assert.deepEqual(s.kv.dump(), {});
});

test('createSample: an issue that already has a pin is refused before any write', async () => {
  const s = await created();
  const before = s.site.calls.length;
  await assert.rejects(createSample(s.ctx, s.deps), { code: 'SAMPLE_PIN_EXISTS' });
  assert.equal(s.site.calls.length, before);
});

test('createSample: the second click reuses the page and creates nothing', async () => {
  const s = await created();
  await s.deps.pinRepo.deletePin(s.ctx.issueId, '9001'); // unpin: page and record stay
  const again = await createSample(s.ctx, s.deps);
  assert.equal(again.sample.lastResult.action, 'reused');
  assert.equal(s.site.callsOf('createPage').length, 1);
  assert.equal(s.site.callsOf('updatePage').length, 0);
  assert.equal(again.page.id, '9001');
});

test('createSample: one user, one page, on another issue too', async () => {
  const s = await created();
  const other = { ...s.ctx, issueId: '10043', issueKey: 'SPEC-3' };
  const panel = await createSample(other, s.deps);
  assert.equal(panel.sample.lastResult.action, 'reused');
  assert.equal(s.site.callsOf('createPage').length, 1);
});

test('createSample: a trashed sample page is let go and a new one made', async () => {
  const s = await created();
  await s.deps.pinRepo.deletePin(s.ctx.issueId, '9001');
  s.site.trashPage('9001');
  const panel = await createSample(s.ctx, s.deps);
  assert.equal(panel.sample.lastResult.action, 'created');
  assert.equal(panel.page.id, '9002');
  assert.equal(s.kv.dump()['sample:9001'], undefined);
  assert.ok(s.kv.dump()['sample:9002']);
  assert.equal(s.site.callsOf('updatePage').length, 0);
});

test('createSample: a page whose headings were removed is let go, and never edited', async () => {
  const s = await created();
  await s.deps.pinRepo.deletePin(s.ctx.issueId, '9001');
  s.site.editByHand('9001', { version: 1, type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Something else.' }] }] });
  const panel = await createSample(s.ctx, s.deps);
  assert.equal(panel.sample.lastResult.action, 'created');
  assert.equal(s.kv.dump()['sample:9001'], undefined);
  assert.equal(s.site.callsOf('updatePage').length, 0);
});

test('createSample: reading the old page fails with rate limit or error, so nothing is created', async () => {
  for (const [result, code] of [
    [{ ok: false, reason: 'rate-limited', status: 429, retryAfterSeconds: null }, 'RATE_LIMITED'],
    [{ ok: false, reason: 'error', status: 500, retryAfterSeconds: null }, 'UPSTREAM'],
  ]) {
    const s = await created();
    await s.deps.pinRepo.deletePin(s.ctx.issueId, '9001');
    s.deps.confluence = { getPage: async () => result };
    await assert.rejects(createSample(s.ctx, s.deps), { code });
    assert.equal(s.site.callsOf('createPage').length, 1);
    assert.ok(s.kv.dump()['sample:9001'], 'the record stays');
  }
});

test('createSample: first space denied, second works', async () => {
  const s = setup();
  s.site.denySpace('100');
  const panel = await createSample(s.ctx, s.deps);
  assert.deepEqual(s.site.callsOf('createPage').map((c) => c.spaceId), ['100', '200']);
  assert.equal(s.kv.dump()['sample:9001'].spaceId, '200');
  assert.equal(panel.sample.lastResult.action, 'created');
});

test('createSample: no space, or every space refused', async () => {
  const none = setup({ spaces: [{ id: '5', type: 'personal', ownerId: 'someone-else' }] });
  await assert.rejects(createSample(none.ctx, none.deps), { code: 'SAMPLE_NO_SPACE' });
  assert.equal(none.site.callsOf('createPage').length, 0);
  const denied = setup();
  denied.site.denySpace('100');
  denied.site.denySpace('200');
  await assert.rejects(createSample(denied.ctx, denied.deps), { code: 'SAMPLE_NO_SPACE' });
  assert.deepEqual(denied.kv.dump(), {});
});

test('createSample: a title clash retries with the time in the title', async () => {
  const s = setup({ pages: { 1: { title: SAMPLE_TITLE, spaceId: '100', versions: { 1: buildSampleDoc(INITIAL_VARIANT) } } } });
  const panel = await createSample(s.ctx, s.deps);
  const titles = s.site.callsOf('createPage').map((c) => c.title);
  assert.deepEqual(titles, [SAMPLE_TITLE, sampleTitleWithTime('2026-12-16T09:30:00.000Z')]);
  assert.equal(panel.sample.lastResult.action, 'created');
});

test('createSample: still invalid after the retry is SAMPLE_CREATE_FAILED', async () => {
  const s = setup({ pages: { 1: { title: SAMPLE_TITLE, spaceId: '100', versions: { 1: buildSampleDoc(INITIAL_VARIANT) } },
    2: { title: sampleTitleWithTime('2026-12-16T09:30:00.000Z'), spaceId: '100', versions: { 1: buildSampleDoc(INITIAL_VARIANT) } } } });
  await assert.rejects(createSample(s.ctx, s.deps), { code: 'SAMPLE_CREATE_FAILED' });
  assert.deepEqual(s.kv.dump(), {});
});

test('createSample: listSpaces failures', async () => {
  const thrown = setup();
  thrown.deps.writer = { ...thrown.site, listSpaces: async () => { throw new Error('network'); } };
  await assert.rejects(createSample(thrown.ctx, thrown.deps), { code: 'SAMPLE_NO_CONFLUENCE' });

  const consent = setup();
  const err = Object.assign(new Error('consent'), { name: 'NEEDS_AUTHENTICATION_ERR' });
  consent.deps.writer = { ...consent.site, listSpaces: async () => { throw err; } };
  await assert.rejects(createSample(consent.ctx, consent.deps), (e) => e === err);

  const bad = setup();
  bad.site.setWriteResult('listSpaces', { ok: false, reason: 'error', status: 500 });
  await assert.rejects(createSample(bad.ctx, bad.deps), { code: 'SAMPLE_NO_CONFLUENCE' });
  const busy = setup();
  busy.site.setWriteResult('listSpaces', { ok: false, reason: 'rate-limited', status: 429 });
  await assert.rejects(createSample(busy.ctx, busy.deps), { code: 'RATE_LIMITED' });
});

test('createSample: createPage results other than ok and not-allowed', async () => {
  for (const [reason, code] of [['rate-limited', 'RATE_LIMITED'], ['conflict', 'SAMPLE_CREATE_FAILED'], ['error', 'SAMPLE_CREATE_FAILED']]) {
    const s = setup();
    s.site.setWriteResult('createPage', { ok: false, reason, status: 500 });
    await assert.rejects(createSample(s.ctx, s.deps), { code });
    assert.equal(s.site.callsOf('createPage').length, 1);
    assert.deepEqual(s.kv.dump(), {});
  }
});

test('createSample: a stale read after create is retried, with wait', async () => {
  const s = setup();
  let misses = 2;
  const real = s.site.getPage;
  s.deps.confluence = { getPage: async (id, o) => (misses-- > 0 ? { ok: false, reason: 'not-found', status: 404, retryAfterSeconds: null } : real(id, o)) };
  const panel = await createSample(s.ctx, s.deps);
  assert.equal(panel.sample.lastResult.action, 'created');
  assert.deepEqual(s.waits, [700, 700]);
});

test('createSample: a page that never shows up keeps the record and fails with the page error', async () => {
  const s = setup();
  s.deps.confluence = { getPage: async () => ({ ok: false, reason: 'not-found', status: 404, retryAfterSeconds: null }) };
  await assert.rejects(createSample(s.ctx, s.deps), { code: 'PAGE_NOT_ACCESSIBLE' });
  assert.deepEqual(s.waits, [700, 700]);
  assert.ok(s.kv.dump()['sample:9001'], 'the record is saved before the read-back');
});

test('createSample: the record is saved before the read-back, and a failing register write stops the flow', async () => {
  const s = setup();
  s.kv.failNext('set');
  await assert.rejects(createSample(s.ctx, s.deps));
  assert.equal(s.site.callsOf('getPage').length, 0);
});

// ---- applySampleStep -------------------------------------------------------

test('applySampleStep: a pin on a page with no record is SAMPLE_NOT_SAMPLE and the site saw no call', async () => {
  const s = setup({ pages: { 77: { title: 'Real spec', spaceId: '200', versions: { 1: buildSampleDoc(INITIAL_VARIANT) } } } });
  await createPin(s.ctx, { pageId: '77', pageVersion: 1, sectionIndexes: [2] }, s.deps);
  s.site.calls.length = 0;
  for (const name of ['formatting', 'other-section', 'requirement']) {
    await assert.rejects(applySampleStep(s.ctx, step(name, true), s.deps), { code: 'SAMPLE_NOT_SAMPLE' });
  }
  assert.deepEqual(s.site.calls, []);
});

test('applySampleStep: no pin, and a viewer', async () => {
  const s = setup();
  await assert.rejects(applySampleStep(s.ctx, step('formatting'), s.deps), { code: 'NO_PIN' });
  const c = await created();
  c.deps.jira = { canEditIssue: async () => false };
  c.site.calls.length = 0;
  await assert.rejects(applySampleStep(c.ctx, step('formatting'), c.deps), { code: 'FORBIDDEN' });
  assert.deepEqual(c.site.calls, []);
});

test('applySampleStep: formatting edit gives a new version, a direct check and no flag', async () => {
  const s = await created();
  const panel = await applySampleStep(s.ctx, step('formatting'), s.deps);
  assert.deepEqual(panel.sample.lastResult, { action: 'formatting', pageVersion: 2, checkedDirectly: true, check: 'checked', flagged: 0, changed: 0, earlier: 0, pinned: 2 });
  assert.ok(panel.pin.sections.every((x) => x.verdict === 'unchanged'));
  assert.equal(panel.pin.lastCheckedVersion, 2);
  assert.equal(panel.pin.trust, 'verified');
  assert.equal(panel.pin.state, 'current');
  const update = s.site.callsOf('updatePage')[0];
  assert.deepEqual([update.pageId, update.version, update.message], ['9001', 2, 'SpecPin sample: formatting-only edit']);
  assert.equal(s.kv.dump()['sample:9001'].lastWrittenVersion, 2);
  assert.equal(s.kv.dump()['sample:9001'].variant.formatting, true);
});

test('applySampleStep: requirement edit flags Refunds only', async () => {
  const s = await created();
  const panel = await applySampleStep(s.ctx, step('requirement'), s.deps);
  assert.deepEqual(panel.sample.lastResult, { action: 'requirement', pageVersion: 2, checkedDirectly: true, check: 'checked', flagged: 1, changed: 1, earlier: 0, pinned: 2 });
  const verdicts = Object.fromEntries(panel.pin.sections.map((x) => [x.label, x.verdict]));
  assert.deepEqual(verdicts, { Refunds: 'changed', Delivery: 'unchanged' });
  assert.equal(panel.pin.state, 'changed');
});

test('applySampleStep: an edit to a section that is not pinned flags nothing', async () => {
  const s = await created();
  const panel = await applySampleStep(s.ctx, step('other-section'), s.deps);
  assert.equal(panel.sample.lastResult.flagged, 0);
  assert.equal(panel.pin.state, 'current');
});

test('applySampleStep: a step after a requirement change reports this edit, not the issue total', async () => {
  const s = await created();
  await applySampleStep(s.ctx, step('requirement'), s.deps);
  const panel = await applySampleStep(s.ctx, step('other-section'), s.deps);
  const r = panel.sample.lastResult;
  assert.equal(r.flagged, 1); // the issue is still flagged from before
  assert.equal(r.changed, 0); // but this edit changed no pinned section
  assert.equal(r.earlier, 1);
  const f = await applySampleStep(s.ctx, step('formatting'), s.deps);
  assert.deepEqual([f.sample.lastResult.changed, f.sample.lastResult.earlier], [0, 1]);
});

test('applySampleStep: the whole judge path, then the pinned value returns on the fifth click', async () => {
  const s = await created();
  const flags = [];
  for (let i = 0; i < 5; i += 1) {
    const panel = await applySampleStep(s.ctx, step('requirement'), s.deps);
    flags.push(panel.sample.lastResult.flagged);
  }
  assert.deepEqual(flags, [1, 1, 1, 1, 0]);
});

test('applySampleStep: a hand edit gives SAMPLE_EDITED, and overwrite goes through', async () => {
  const s = await created();
  s.site.editByHand('9001', buildSampleDoc({ ...INITIAL_VARIANT, otherSection: true }));
  await assert.rejects(applySampleStep(s.ctx, step('formatting'), s.deps), { code: 'SAMPLE_EDITED' });
  assert.equal(s.site.callsOf('updatePage').length, 0);
  const panel = await applySampleStep(s.ctx, step('formatting', true), s.deps);
  assert.equal(panel.sample.lastResult.pageVersion, 3);
  assert.equal(s.site.callsOf('updatePage')[0].version, 3);
});

test('applySampleStep: update failures map to their codes, and nothing is saved', async () => {
  const table = [['conflict', 'SAMPLE_CONFLICT'], ['not-allowed', 'SAMPLE_EDIT_REFUSED'], ['invalid', 'SAMPLE_EDIT_REFUSED'], ['rate-limited', 'RATE_LIMITED'], ['error', 'UPSTREAM']];
  for (const [reason, code] of table) {
    const s = await created();
    s.site.setWriteResult('updatePage', { ok: false, reason, status: 500 });
    await assert.rejects(applySampleStep(s.ctx, step('requirement'), s.deps), { code });
    assert.equal(s.kv.dump()['sample:9001'].lastWrittenVersion, 1);
    assert.equal(s.kv.dump()['sample:9001'].variant.requirement, 0);
  }
});

test('applySampleStep: a real conflict (page edited between read and write)', async () => {
  const s = await created();
  const realGet = s.site.getPage;
  s.deps.confluence = { getPage: async (id, o) => { const r = await realGet(id, o); s.site.editByHand('9001', buildSampleDoc(INITIAL_VARIANT)); s.deps.confluence = s.site; return r; } };
  await assert.rejects(applySampleStep(s.ctx, step('formatting'), s.deps), { code: 'SAMPLE_CONFLICT' });
});

test('applySampleStep: a stale read after the edit is retried, then page-behind', async () => {
  const s = await created();
  // The first read (the version check before the edit) is current. Every later read is stale.
  const first = s.site.getPage;
  let n = 0;
  s.deps.confluence = { getPage: async (id, o) => { n += 1; if (n > 1) s.site.serveStaleOnce(id); return first(id, o); } };
  const panel = await applySampleStep(s.ctx, step('requirement'), s.deps);
  assert.equal(panel.sample.lastResult.check, 'page-behind');
  assert.equal(panel.sample.lastResult.checkedDirectly, true);
  assert.deepEqual(s.waits, [700, 700]);
  assert.equal(s.site.callsOf('updatePage').length, 1);
});

test('applySampleStep: one stale read, then the page catches up', async () => {
  const s = await created();
  const first = s.site.getPage;
  let n = 0;
  s.deps.confluence = { getPage: async (id, o) => { n += 1; if (n === 2) s.site.serveStaleOnce(id); return first(id, o); } };
  const panel = await applySampleStep(s.ctx, step('requirement'), s.deps);
  assert.equal(panel.sample.lastResult.check, 'checked');
  assert.equal(panel.sample.lastResult.flagged, 1);
  assert.deepEqual(s.waits, [700]);
});

test('applySampleStep: a failing check is not an error', async () => {
  const s = await created();
  const first = s.site.getPage;
  let n = 0;
  s.deps.confluence = { getPage: async (id, o) => { n += 1; return n === 2 ? { ok: false, reason: 'rate-limited', status: 429, retryAfterSeconds: null } : first(id, o); } };
  const panel = await applySampleStep(s.ctx, step('requirement'), s.deps);
  assert.equal(panel.sample.lastResult.check, 'failed');
  assert.equal(panel.sample.lastResult.pageVersion, 2);
  assert.deepEqual(s.waits, []);
});

test('applySampleStep: a check that throws is "failed"; the consent error still passes', async () => {
  const s = await created();
  const first = s.site.getPage;
  let n = 0;
  s.deps.confluence = { getPage: async (id, o) => { n += 1; if (n === 2) throw new Error('boom'); return first(id, o); } };
  assert.equal((await applySampleStep(s.ctx, step('requirement'), s.deps)).sample.lastResult.check, 'failed');

  const t = await created();
  const err = Object.assign(new Error('consent'), { name: 'NEEDS_AUTHENTICATION_ERR' });
  const f = t.site.getPage;
  let m = 0;
  t.deps.confluence = { getPage: async (id, o) => { m += 1; if (m === 2) throw err; return f(id, o); } };
  await assert.rejects(applySampleStep(t.ctx, step('requirement'), t.deps), (e) => e === err);
});

test('applySampleStep: a failing register save still returns the result and logs the id only', async () => {
  const s = await created();
  s.kv.failNext('set');
  const panel = await applySampleStep(s.ctx, step('requirement'), s.deps);
  assert.equal(panel.sample.lastResult.flagged, 1);
  assert.ok(s.logLines.includes('[specpin] sample-register-error {"pageId":"9001"}'));
});

test('applySampleStep: a trashed sample page gives PAGE_NOT_ACCESSIBLE and no updatePage call', async () => {
  const s = await created();
  s.site.trashPage('9001');
  await assert.rejects(applySampleStep(s.ctx, step('formatting', true), s.deps), { code: 'PAGE_NOT_ACCESSIBLE' });
  assert.equal(s.site.callsOf('updatePage').length, 0);
  assert.equal((await s.site.getPage('9001')).ok, false, 'the page stays trashed');
});

test('applySampleStep: other read failures send no update', async () => {
  for (const [reason, code] of [['rate-limited', 'RATE_LIMITED'], ['bad-body', 'PAGE_UNREADABLE'], ['error', 'UPSTREAM']]) {
    const s = await created();
    s.deps.confluence = { getPage: async () => ({ ok: false, reason, status: 500, retryAfterSeconds: null }) };
    await assert.rejects(applySampleStep(s.ctx, step('formatting'), s.deps), { code });
    assert.equal(s.site.callsOf('updatePage').length, 0);
  }
});

test('applySampleStep: an unknown step sends no update', async () => {
  const s = await created();
  await assert.rejects(applySampleStep(s.ctx, step('delete-everything'), s.deps), { code: 'VALIDATION' });
  assert.equal(s.site.callsOf('updatePage').length, 0);
});

// ---- the rule and log safety ----------------------------------------------

test('the app never deletes: the writer has no delete method, and updatePage is only ever called on a record page', async () => {
  const s = await created();
  await applySampleStep(s.ctx, step('formatting'), s.deps);
  assert.deepEqual(Object.keys(s.deps.writer).filter((k) => /delete|remove|trash/i.test(k) && k !== 'trashPage'), []);
  for (const call of s.site.callsOf('updatePage')) assert.ok(s.kv.dump()[`sample:${call.pageId}`]);
});

test('log safety: no log line holds a heading, a title or a sentence of the sample page', async () => {
  const s = await created();
  await applySampleStep(s.ctx, step('requirement'), s.deps);
  s.kv.failNext('set');
  await applySampleStep(s.ctx, step('formatting'), s.deps);
  assert.ok(s.logLines.length > 0);
  const texts = ['Refunds', 'Delivery', 'Gift cards', 'Overview', 'Checkout', 'sample page', 'refund', 'SpecPin sample'];
  for (const line of s.logLines) {
    assert.ok(line.startsWith('[specpin] '), line);
    for (const t of texts) assert.ok(!line.includes(t), `${t} in ${line}`);
  }
});
