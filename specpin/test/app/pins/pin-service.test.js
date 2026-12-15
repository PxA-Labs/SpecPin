// Tests for pin-service.js on fakes (contract 17.1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPinRepo } from '../../../src/core/pin-store.js';
import { getPanelState, listSections, createPin, acknowledgePin, repin, unpin } from '../../../src/core/pin-service.js';
import { createFakeKv, createFakeConfluence, createFakeJira, createFakeClock } from './fakes.js';

const para = (t) => ({ type: 'paragraph', content: [{ type: 'text', text: t }] });
const h = (level, t) => ({ type: 'heading', attrs: { level }, content: [{ type: 'text', text: t }] });
const doc = (...content) => ({ version: 1, type: 'doc', content });

const REFUND = 'Refunds are accepted within thirty days of delivery.';
const REFUND2 = 'Refunds are accepted within fourteen days of delivery.';
const SHIP = 'Shipping takes five working days within the country.';
const v1 = doc(h(1, 'Checkout'), para('Intro text for checkout flow here.'), h(2, 'Refunds'), para(REFUND), h(2, 'Shipping'), para(SHIP));

const ctx = { accountId: 'acc-1', issueId: '10042', issueKey: 'SPEC-2' };

function setup({ canEdit = true } = {}) {
  const kv = createFakeKv();
  const confluence = createFakeConfluence({ pages: { 98765: { title: 'Secret Plan', url: 'https://x/wiki/p', versions: { 1: v1 } } } });
  const jira = createFakeJira({ canEdit });
  const clock = createFakeClock('2026-12-16T09:00:00.000Z');
  const pinRepo = createPinRepo(kv);
  return { kv, confluence, jira, clock, pinRepo, deps: { pinRepo, confluence, jira, clock } };
}

async function indexOf(deps, label) {
  const list = await listSections(ctx, { pageRef: '98765' }, deps);
  return list.sections.find((s) => s.label === label).index;
}

async function pinRefunds(s) {
  const index = await indexOf(s.deps, 'Checkout > Refunds');
  return createPin(ctx, { pageId: '98765', pageVersion: 1, sectionIndexes: [index] }, s.deps);
}

test('listSections: labels, no hashes, bad refs and page errors', async () => {
  const s = setup();
  const list = await listSections(ctx, { pageRef: 'https://x.atlassian.net/wiki/spaces/K/pages/98765/T' }, s.deps);
  assert.equal(list.page.title, 'Secret Plan');
  assert.ok(list.sections.some((x) => x.label === 'Checkout > Refunds'));
  assert.equal(list.truncated, false);
  assert.ok(!/[0-9a-f]{64}/.test(JSON.stringify(list)));
  await assert.rejects(listSections(ctx, { pageRef: 'words' }, s.deps), { code: 'PAGE_REF_INVALID', details: { reason: 'unrecognised' } });
  await assert.rejects(listSections(ctx, { pageRef: '1' }, s.deps), { code: 'PAGE_NOT_ACCESSIBLE' });
  s.confluence.setResult('98765', { ok: false, reason: 'bad-body', status: 200, retryAfterSeconds: null });
  await assert.rejects(listSections(ctx, { pageRef: '98765' }, s.deps), { code: 'PAGE_UNREADABLE' });
  s.confluence.setResult('98765', { ok: false, reason: 'rate-limited', status: 429, retryAfterSeconds: 5 });
  await assert.rejects(listSections(ctx, { pageRef: '98765' }, s.deps), { code: 'RATE_LIMITED' });
  s.confluence.setResult('98765', { ok: false, reason: 'error', status: 500, retryAfterSeconds: null });
  await assert.rejects(listSections(ctx, { pageRef: '98765' }, s.deps), { code: 'UPSTREAM' });
});

test('listSections: a page that makes sectionise throw is PAGE_UNREADABLE', async () => {
  const s = setup();
  s.confluence.setResult('98765', { ok: true, page: { id: '98765', title: 't', version: 1, url: null, doc: null } });
  await assert.rejects(listSections(ctx, { pageRef: '98765' }, s.deps), { code: 'PAGE_UNREADABLE' });
});

test('getPanelState: no pin', async () => {
  const s = setup();
  const state = await getPanelState(ctx, s.deps);
  assert.equal(state.pin, null);
  assert.equal(state.page, null);
  assert.equal(state.canEdit, true);
  assert.equal(state.limits.maxSections, 20);
});

test('createPin: writes keys, returns current state with titles, no hash anywhere', async () => {
  const s = setup();
  const state = await pinRefunds(s);
  assert.deepEqual(Object.keys(s.kv.dump()).sort(), ['page:98765:10042', 'pin:10042']);
  assert.equal(state.pin.state, 'current');
  assert.equal(state.page.access, 'ok');
  assert.equal(state.page.title, 'Secret Plan');
  assert.equal(state.pin.sections[0].label, 'Checkout > Refunds');
  assert.equal(state.pin.titlesRedacted, false);
  assert.equal(state.pin.pinnedBy, 'acc-1');
  assert.ok(!/[0-9a-f]{64}/.test(JSON.stringify(state)));
});

test('createPin: FORBIDDEN, PAGE_CHANGED, bad index; nothing written', async () => {
  const s = setup({ canEdit: false });
  await assert.rejects(createPin(ctx, { pageId: '98765', pageVersion: 1, sectionIndexes: [0] }, s.deps), { code: 'FORBIDDEN' });
  s.jira.canEdit = true;
  s.confluence.addVersion('98765', 2, v1);
  await assert.rejects(createPin(ctx, { pageId: '98765', pageVersion: 1, sectionIndexes: [0] }, s.deps), { code: 'PAGE_CHANGED' });
  await assert.rejects(createPin(ctx, { pageId: '98765', pageVersion: 2, sectionIndexes: [999] }, s.deps), { code: 'VALIDATION', details: { field: 'sectionIndexes' } });
  await assert.rejects(createPin(ctx, { pageId: '5', pageVersion: 1, sectionIndexes: [0] }, s.deps), { code: 'PAGE_NOT_ACCESSIBLE' });
  assert.deepEqual(s.kv.dump(), {});
});

test('createPin on a second page replaces the pin and drops the old index entry', async () => {
  const s = setup();
  await pinRefunds(s);
  s.confluence = createFakeConfluence({ pages: { 98765: { title: 'A', versions: { 1: v1 } }, 222: { title: 'B', versions: { 4: v1 } } } });
  s.deps.confluence = s.confluence;
  await createPin(ctx, { pageId: '222', pageVersion: 4, sectionIndexes: [0] }, s.deps);
  assert.deepEqual(Object.keys(s.kv.dump()).sort(), ['page:222:10042', 'pin:10042']);
});

test('createPin: headings too long for storage give PIN_TOO_LARGE', async () => {
  const s = setup();
  const headings = Array.from({ length: 20 }, (_, i) => [h(1, `${i}${'x'.repeat(6000)}`), h(2, 'y'.repeat(6000)), para(`body ${i}`)]).flat();
  s.confluence.addVersion('98765', 2, doc(...headings));
  const indexes = Array.from({ length: 20 }, (_, i) => i * 2 + 2);
  await assert.rejects(createPin(ctx, { pageId: '98765', pageVersion: 2, sectionIndexes: indexes }, s.deps), { code: 'PIN_TOO_LARGE' });
});

test('acknowledge: STALE_VIEW, then success; baseline unchanged; edits flag again', async () => {
  const s = setup();
  await pinRefunds(s);
  // Simulate a check that found a change in version 2.
  const view = await s.pinRepo.getView('10042');
  const check = { schemaVersion: 1, issueId: '10042', pageId: '98765', pinnedAt: view.pinnedAt, lastCheckedVersion: 2, checkedAt: 'x',
    sections: [{ pinId: 's1', path: ['Checkout', 'Refunds'], occurrence: 1, verdict: 'changed', currentHash: 'd'.repeat(64), sinceVersion: 2 }], lastError: null };
  await s.pinRepo.saveCheck(check);
  s.confluence.addVersion('98765', 2, v1);
  assert.equal((await getPanelState(ctx, s.deps)).pin.state, 'changed');
  await assert.rejects(acknowledgePin(ctx, { seenVersion: 1 }, s.deps), { code: 'STALE_VIEW' });
  s.clock.advance(1000);
  const state = await acknowledgePin(ctx, { seenVersion: 2 }, s.deps);
  assert.equal(state.pin.state, 'acknowledged');
  assert.equal(state.pin.acknowledgedBy, 'acc-1');
  const stored = s.kv.dump()['pin:10042'];
  assert.equal(stored.pinnedVersion, 1);
  assert.equal(stored.sections[0].acknowledgedHash, 'd'.repeat(64));
  assert.ok(s.kv.dump()['check:10042']); // check untouched
  // A newer different hash flags again.
  await s.pinRepo.saveCheck({ ...check, lastCheckedVersion: 3, sections: [{ ...check.sections[0], currentHash: 'e'.repeat(64), sinceVersion: 3 }] });
  assert.equal((await getPanelState(ctx, s.deps)).pin.state, 'changed');
});

test('acknowledge: nothing to acknowledge is a no-op; FORBIDDEN; NO_PIN; page not accessible', async () => {
  const s = setup();
  await assert.rejects(acknowledgePin(ctx, { seenVersion: 1 }, s.deps), { code: 'NO_PIN' });
  await pinRefunds(s);
  const before = s.kv.dump();
  const state = await acknowledgePin(ctx, { seenVersion: 99 }, s.deps); // state is current: seenVersion not consulted
  assert.equal(state.pin.state, 'current');
  assert.deepEqual(s.kv.dump(), before);
  s.jira.canEdit = false;
  await assert.rejects(acknowledgePin(ctx, { seenVersion: 1 }, s.deps), { code: 'FORBIDDEN' });
  s.jira.canEdit = true;
  s.confluence.setResult('98765', { ok: false, reason: 'not-found', status: 404, retryAfterSeconds: null });
  await assert.rejects(acknowledgePin(ctx, { seenVersion: 1 }, s.deps), { code: 'PAGE_NOT_ACCESSIBLE' });
});

test('repin: after a rename lands on the renamed section with a new baseline; clock must advance', async () => {
  const s = setup();
  await pinRefunds(s);
  const oldAt = s.kv.dump()['pin:10042'].pinnedAt;
  const renamed = doc(h(1, 'Checkout'), para('Intro text for checkout flow here.'), h(2, 'Returns'), para(REFUND), h(2, 'Shipping'), para(SHIP));
  s.confluence.addVersion('98765', 2, renamed);
  s.clock.advance(60000);
  const state = await repin(ctx, s.deps);
  const stored = s.kv.dump()['pin:10042'];
  assert.deepEqual(stored.sections[0].pinnedPath, ['Checkout', 'Returns']);
  assert.equal(stored.pinnedVersion, 2);
  assert.notEqual(stored.pinnedAt, oldAt);
  assert.equal(state.pin.state, 'current');
  assert.equal(state.pin.sections[0].note, null);
  assert.equal(s.kv.dump()['check:10042'], undefined);
});

test('repin: SECTION_GONE lists labels; FORBIDDEN; NO_PIN', async () => {
  const s = setup();
  await assert.rejects(repin(ctx, s.deps), { code: 'NO_PIN' });
  await pinRefunds(s);
  s.confluence.addVersion('98765', 2, doc(h(1, 'Checkout'), para('Something else entirely about checkout.')));
  await assert.rejects(repin(ctx, s.deps), (e) => e.code === 'SECTION_GONE' && e.details.missing[0] === 'Checkout > Refunds');
  s.jira.canEdit = false;
  await assert.rejects(repin(ctx, s.deps), { code: 'FORBIDDEN' });
});

test('unpin: deletes all keys; already unpinned is success; FORBIDDEN', async () => {
  const s = setup();
  assert.equal((await unpin(ctx, s.deps)).pin, null);
  await pinRefunds(s);
  s.jira.canEdit = false;
  await assert.rejects(unpin(ctx, s.deps), { code: 'FORBIDDEN' });
  s.jira.canEdit = true;
  s.confluence.setResult('98765', { ok: false, reason: 'not-found', status: 404, retryAfterSeconds: null }); // no page access needed
  const state = await unpin(ctx, s.deps);
  assert.equal(state.pin, null);
  assert.deepEqual(s.kv.dump(), {});
});

for (const reason of ['not-found', 'error', 'rate-limited']) {
  test(`getPanelState redacts titles when Confluence answers ${reason}`, async () => {
    const s = setup();
    await pinRefunds(s);
    // Add a rename note so the redaction of "to" is exercised.
    const view = await s.pinRepo.getView('10042');
    await s.pinRepo.saveCheck({ schemaVersion: 1, issueId: '10042', pageId: '98765', pinnedAt: view.pinnedAt, lastCheckedVersion: 2, checkedAt: 'x', lastError: null,
      sections: [{ pinId: 's1', path: ['Checkout', 'Secret Returns'], occurrence: 1, verdict: 'renamed', currentHash: view.sections[0].hash, sinceVersion: 2 }] });
    s.confluence.setResult('98765', { ok: false, reason, status: 500, retryAfterSeconds: null });
    const state = await getPanelState(ctx, s.deps);
    const json = JSON.stringify(state);
    for (const secret of ['Refunds', 'Secret Returns', 'Secret Plan', 'Checkout']) assert.ok(!json.includes(secret), secret);
    assert.equal(state.pin.sections[0].label, 'Section 1');
    assert.deepEqual(state.pin.sections[0].note, { kind: 'renamed', to: null });
    assert.equal(state.page.access, reason === 'not-found' ? 'none' : 'unknown');
    assert.equal(state.pin.titlesRedacted, true);
    assert.equal(state.page.title, null);
  });
}

test('getPanelState: a thrown Confluence error degrades to unknown, but the consent error passes through', async () => {
  const s = setup();
  await pinRefunds(s);
  s.confluence.getPage = async () => { throw new Error('boom'); };
  assert.equal((await getPanelState(ctx, s.deps)).page.access, 'unknown');
  s.confluence.getPage = async () => { const e = new Error('consent'); e.name = 'NEEDS_AUTHENTICATION_ERR'; throw e; };
  await assert.rejects(getPanelState(ctx, s.deps), { name: 'NEEDS_AUTHENTICATION_ERR' });
});

test('getPanelState: moved and renamed notes with titles when access is ok', async () => {
  const s = setup();
  await pinRefunds(s);
  const view = await s.pinRepo.getView('10042');
  const mk = (path, verdict) => ({ schemaVersion: 1, issueId: '10042', pageId: '98765', pinnedAt: view.pinnedAt, lastCheckedVersion: 2, checkedAt: 'x', lastError: null,
    sections: [{ pinId: 's1', path, occurrence: 1, verdict, currentHash: view.sections[0].hash, sinceVersion: 2 }] });
  await s.pinRepo.saveCheck(mk(['Checkout', 'Returns'], 'renamed'));
  assert.deepEqual((await getPanelState(ctx, s.deps)).pin.sections[0].note, { kind: 'renamed', to: 'Returns' });
  await s.pinRepo.saveCheck(mk(['Billing', 'Refunds'], 'moved'));
  assert.deepEqual((await getPanelState(ctx, s.deps)).pin.sections[0].note, { kind: 'moved', to: 'Billing > Refunds' });
});

// ---- acknowledge racing with a removal or a move (reviewer finding) ----

/** Pin, then record a change in v2, as the acknowledge tests above do. */
async function pinnedWithChange(s) {
  await pinRefunds(s);
  const view = await s.pinRepo.getView('10042');
  await s.pinRepo.saveCheck({ schemaVersion: 1, issueId: '10042', pageId: '98765', pinnedAt: view.pinnedAt, lastCheckedVersion: 2, checkedAt: 'x',
    sections: [{ pinId: 's1', path: ['Checkout', 'Refunds'], occurrence: 1, verdict: 'changed', currentHash: 'd'.repeat(64), sinceVersion: 2 }], lastError: null });
}

test('acknowledge that overlaps a removal does not bring the pin back', async () => {
  const s = setup();
  await pinnedWithChange(s);
  // User B removes the pin while user A's acknowledge is inside its page-access check.
  const getPage = s.confluence.getPage;
  s.confluence.getPage = async (id, o) => {
    const r = await getPage(id, o);
    if (o && o.withBody === false) await unpin(ctx, s.deps);
    return r;
  };
  await assert.rejects(acknowledgePin(ctx, { seenVersion: 2 }, s.deps), { code: 'STALE_VIEW' });
  assert.deepEqual(Object.keys(s.kv.dump()), []);
});

test('acknowledge that overlaps a re-pin does not overwrite the new baseline', async () => {
  const s = setup();
  await pinnedWithChange(s);
  const getPage = s.confluence.getPage;
  s.confluence.getPage = async (id, o) => {
    const r = await getPage(id, o);
    if (o && o.withBody === false) {
      s.confluence.getPage = getPage;
      s.clock.advance(1000);
      await repin(ctx, s.deps);
    }
    return r;
  };
  await assert.rejects(acknowledgePin(ctx, { seenVersion: 2 }, s.deps), { code: 'STALE_VIEW' });
  assert.equal(s.kv.dump()['pin:10042'].acknowledgedAt, null);
});
