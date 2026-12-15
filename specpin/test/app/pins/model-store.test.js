// Tests for errors.js, pin-model.js and pin-store.js (contract 17.1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NORMALISER_VERSION } from '../../../src/engine/index.js';
import { AppError, ERROR_MESSAGES, ok, fail, checkOutcomeToError } from '../../../src/core/errors.js';
import {
  mergeView, deriveState, buildPinRecord, buildAcknowledgedPin, toEngineInput, MAX_SECTIONS, REMOVED_SENTINEL,
} from '../../../src/core/pin-model.js';
import { createPinRepo, pinKey, checkKey, pageIndexKey, pageIndexPrefix } from '../../../src/core/pin-store.js';
import { createFakeKv } from './fakes.js';

const H1 = 'a'.repeat(64);
const H2 = 'b'.repeat(64);
const H3 = 'c'.repeat(64);
const T0 = '2026-12-16T09:30:00.000Z';
const T1 = '2026-12-16T10:30:00.000Z';

function newPin(over = {}) {
  return buildPinRecord({
    issueId: '10042', issueKey: 'SPEC-2', pageId: '98765', pageVersion: 7, accountId: 'acc-1', nowIso: T0,
    sections: [{ path: ['Checkout', 'Refunds'], occurrence: 1, hash: H1 }, { path: ['Intro'], occurrence: 1, hash: H2 }],
    ...over,
  });
}
function check(pin, sections, over = {}) {
  return {
    schemaVersion: 1, issueId: pin.issueId, pageId: pin.pageId, pinnedAt: pin.pinnedAt,
    lastCheckedVersion: 8, checkedAt: T1, sections, lastError: null, ...over,
  };
}
const obs = (pinId, verdict, currentHash, sinceVersion, path = ['Checkout', 'Refunds']) =>
  ({ pinId, path, occurrence: 1, verdict, currentHash, sinceVersion });

test('errors: every code has a message, and helpers shape results', () => {
  for (const code of Object.keys(ERROR_MESSAGES)) assert.ok(new AppError(code).message.length > 10);
  assert.deepEqual(ok(1), { ok: true, data: 1 });
  assert.equal(fail('NO_PIN').error.message, ERROR_MESSAGES.NO_PIN);
  assert.equal('details' in fail('NO_PIN'), false);
});

test('errors: checkOutcomeToError maps every outcome', () => {
  assert.equal(checkOutcomeToError({ outcome: 'checked' }), null);
  assert.equal(checkOutcomeToError({ outcome: 'up-to-date' }), null);
  const map = { 'no-pin': 'NO_PIN', 'page-not-accessible': 'PAGE_NOT_ACCESSIBLE', 'page-unreadable': 'PAGE_UNREADABLE',
    'rules-changed': 'RULES_CHANGED', 'rate-limited': 'RATE_LIMITED', failed: 'INTERNAL', 'surprise': 'INTERNAL' };
  for (const [outcome, code] of Object.entries(map)) assert.equal(checkOutcomeToError({ outcome }).code, code);
});

test('buildPinRecord: shape, pinIds, refuses 0 and 21 sections', () => {
  const pin = newPin();
  assert.deepEqual(pin.sections.map((s) => s.pinId), ['s1', 's2']);
  assert.equal(pin.normaliserVersion, NORMALISER_VERSION);
  assert.equal(pin.sections[0].pinnedOccurrence, 1);
  assert.equal(pin.acknowledgedAt, null);
  const mk = (n) => Array.from({ length: n }, (_, i) => ({ path: [`H${i}`], occurrence: 1, hash: H1 }));
  assert.throws(() => newPin({ sections: [] }), { code: 'VALIDATION' });
  assert.throws(() => newPin({ sections: mk(MAX_SECTIONS + 1) }), { code: 'VALIDATION' });
  assert.equal(newPin({ sections: mk(MAX_SECTIONS) }).sections.length, 20);
  assert.equal(newPin({ sections: [{ pinId: 'keep', path: ['A'], occurrence: 1, hash: H1 }] }).sections[0].pinId, 'keep');
});

test('buildPinRecord: 20 sections with long titles stay far under the size cap; huge titles are PIN_TOO_LARGE', () => {
  const long = (n) => Array.from({ length: 20 }, (_, i) => ({ path: ['x'.repeat(n), 'y'.repeat(n)], occurrence: 1, hash: H1, i }));
  const bytes = Buffer.byteLength(JSON.stringify(newPin({ sections: long(250) })));
  assert.ok(bytes < 32768, `got ${bytes}`);
  assert.throws(() => newPin({ sections: long(6000) }), { code: 'PIN_TOO_LARGE' });
});

test('deriveState: current, changed, acknowledged', () => {
  assert.equal(deriveState([{ flagged: false, acknowledged: false }]), 'current');
  assert.equal(deriveState([{ flagged: true, acknowledged: true }, { flagged: false, acknowledged: false }]), 'acknowledged');
  assert.equal(deriveState([{ flagged: true, acknowledged: true }, { flagged: true, acknowledged: false }]), 'changed');
  assert.equal(deriveState([]), 'current');
});

test('mergeView: no check gives a fresh view', () => {
  const v = mergeView(newPin(), undefined);
  assert.equal(v.state, 'current');
  assert.equal(v.lastCheckedVersion, 7);
  assert.equal(v.changedInVersion, null);
  assert.equal(v.checkedAt, null);
  assert.equal(v.sections[0].currentHash, H1);
  assert.equal(v.sections[0].sinceVersion, 7);
  assert.equal(v.needsRepin, false);
});

test('mergeView: a usable check supplies verdicts; a missing section entry stays fresh', () => {
  const pin = newPin();
  const v = mergeView(pin, check(pin, [obs('s1', 'changed', H3, 8)]));
  assert.equal(v.state, 'changed');
  assert.equal(v.changedInVersion, 8);
  assert.equal(v.lastCheckedVersion, 8);
  assert.equal(v.sections[0].flagged, true);
  assert.equal(v.sections[1].verdict, 'unchanged');
  assert.equal(v.sections[1].currentHash, H2);
});

test('mergeView: a check with another pinnedAt or pageId is ignored', () => {
  const pin = newPin();
  for (const over of [{ pinnedAt: T1 }, { pageId: '1' }]) {
    const v = mergeView(pin, check(pin, [obs('s1', 'changed', H3, 8)], over));
    assert.equal(v.state, 'current');
    assert.equal(v.lastCheckedVersion, 7);
  }
});

test('mergeView: acknowledged state and changedInVersion rules', () => {
  const pin = newPin();
  pin.sections[0].acknowledgedHash = H3;
  const c = check(pin, [obs('s1', 'changed', H3, 8), obs('s2', 'changed', H1, 10, ['Intro'])]);
  let v = mergeView(pin, c);
  assert.equal(v.state, 'changed'); // s2 not acknowledged
  assert.equal(v.changedInVersion, 10); // smallest among UNacknowledged flagged
  pin.sections[1].acknowledgedHash = H1;
  v = mergeView(pin, c);
  assert.equal(v.state, 'acknowledged');
  assert.equal(v.changedInVersion, 8); // smallest among all flagged
});

test('mergeView: acknowledged removal uses the sentinel; a new hash flags again', () => {
  const pin = newPin();
  pin.sections[0].acknowledgedHash = REMOVED_SENTINEL;
  assert.equal(mergeView(pin, check(pin, [obs('s1', 'removed', null, 8)])).state, 'acknowledged');
  // null acknowledgedHash means "never acknowledged", not "acknowledged removal"
  pin.sections[0].acknowledgedHash = null;
  assert.equal(mergeView(pin, check(pin, [obs('s1', 'removed', null, 8)])).state, 'changed');
  pin.sections[0].acknowledgedHash = H3;
  assert.equal(mergeView(pin, check(pin, [obs('s1', 'changed', H2, 9)])).state, 'changed');
  assert.equal(mergeView(pin, check(pin, [obs('s1', 'unchanged', H1, 9)])).state, 'current');
});

test('mergeView: needsRepin when the normaliser version differs; lastError passes through', () => {
  const pin = newPin();
  pin.normaliserVersion = NORMALISER_VERSION + 1;
  const err = { code: 'rate-limited', version: 9, at: T1 };
  const v = mergeView(pin, check(pin, [], { lastError: err }));
  assert.equal(v.needsRepin, true);
  assert.deepEqual(v.lastError, err);
});

test('buildAcknowledgedPin: flagged sections remember the hash seen; baseline kept; inputs not mutated', () => {
  const pin = newPin();
  const view = mergeView(pin, check(pin, [obs('s1', 'removed', null, 8)]));
  const frozen = structuredClone(view);
  const acked = buildAcknowledgedPin(view, 'acc-2', T1);
  assert.deepEqual(view, frozen);
  assert.equal(acked.sections[0].acknowledgedHash, REMOVED_SENTINEL);
  assert.equal(acked.sections[1].acknowledgedHash, null);
  assert.equal(acked.sections[0].hash, H1);
  assert.equal(acked.pinnedAt, pin.pinnedAt);
  assert.equal(acked.acknowledgedBy, 'acc-2');
  assert.equal('state' in acked, false);
});

test('toEngineInput: current path and occurrence with baseline hash', () => {
  const pin = newPin();
  const view = mergeView(pin, check(pin, [obs('s1', 'renamed', H1, 8, ['Checkout', 'Returns'])]));
  assert.deepEqual(toEngineInput(view)[0], { pinId: 's1', path: ['Checkout', 'Returns'], occurrence: 1, hash: H1 });
});

// ---- repository ------------------------------------------------------

test('keys: trailing colon keeps page 12 apart from 123', async () => {
  assert.equal(pinKey('1'), 'pin:1');
  assert.equal(checkKey('1'), 'check:1');
  assert.equal(pageIndexKey('9', '1'), 'page:9:1');
  const kv = createFakeKv();
  const repo = createPinRepo(kv);
  await repo.savePin(newPin({ issueId: '1', pageId: '12' }));
  await repo.savePin(newPin({ issueId: '2', pageId: '123' }));
  const { views } = await repo.listViewsForPage('12');
  assert.deepEqual(views.map((v) => v.issueId), ['1']);
  assert.equal(pageIndexPrefix('12'), 'page:12:');
});

test('savePin: exact keys, one transaction, removes old check and old page entry', async () => {
  const kv = createFakeKv();
  const repo = createPinRepo(kv);
  const pin = newPin();
  await repo.savePin(pin);
  assert.deepEqual(Object.keys(kv.dump()).sort(), ['page:98765:10042', 'pin:10042']);
  assert.deepEqual(kv.dump()['page:98765:10042'], { issueId: '10042' });
  await repo.saveCheck(check(pin, [obs('s1', 'changed', H3, 8)]));
  assert.ok(kv.dump()['check:10042']);
  const moved = newPin({ pageId: '555' });
  await repo.savePin(moved, { previousPageId: '98765' });
  assert.deepEqual(Object.keys(kv.dump()).sort(), ['page:555:10042', 'pin:10042']);
  assert.equal(kv.calls.filter((c) => c.method === 'transact').length, 2);
});

test('savePin: a failed transaction leaves nothing', async () => {
  const kv = createFakeKv();
  const repo = createPinRepo(kv);
  kv.failNext('transact');
  await assert.rejects(repo.savePin(newPin()));
  assert.deepEqual(kv.dump(), {});
});

test('deletePin removes all three keys; listViewsForPage counts a dangling entry', async () => {
  const kv = createFakeKv();
  const repo = createPinRepo(kv);
  const pin = newPin();
  await repo.savePin(pin);
  await repo.saveCheck(check(pin, []));
  await kv.set('page:98765:999', { issueId: '999' }); // index entry with no pin
  const res = await repo.listViewsForPage('98765');
  assert.equal(res.views.length, 1);
  assert.equal(res.dangling, 1);
  await repo.deletePin('10042', '98765');
  assert.deepEqual(Object.keys(kv.dump()), ['page:98765:999']);
  assert.equal(await repo.getView('10042'), null);
});

test('listViewsForPage: an entry whose pin points at another page is dangling', async () => {
  const kv = createFakeKv();
  const repo = createPinRepo(kv);
  await repo.savePin(newPin({ pageId: '555' }));
  await kv.set('page:98765:10042', { issueId: '10042' });
  const res = await repo.listViewsForPage('98765');
  assert.deepEqual([res.views.length, res.dangling], [0, 1]);
});

test('listAllViews merges pins and checks and reports truncation', async () => {
  const kv = createFakeKv();
  const repo = createPinRepo(kv);
  const a = newPin({ issueId: '1' });
  const b = newPin({ issueId: '2' });
  await repo.savePin(a);
  await repo.savePin(b);
  await repo.saveCheck(check(a, [obs('s1', 'changed', H3, 8)]));
  const all = await repo.listAllViews();
  assert.equal(all.views.find((v) => v.issueId === '1').state, 'changed');
  assert.equal(all.views.find((v) => v.issueId === '2').state, 'current');
  assert.equal(all.truncated, false);
  assert.equal((await repo.listAllViews({ maxItems: 1 })).truncated, true);
});

test('saveCheck: saved, stale (older), equal rewrites, gone', async () => {
  const kv = createFakeKv();
  const repo = createPinRepo(kv);
  const pin = newPin();
  assert.equal(await repo.saveCheck(check(pin, [])), 'gone'); // no pin yet
  await repo.savePin(pin);
  assert.equal(await repo.saveCheck(check(pin, [], { lastCheckedVersion: 9 })), 'saved');
  assert.equal(await repo.saveCheck(check(pin, [], { lastCheckedVersion: 8 })), 'stale');
  assert.equal(kv.dump()['check:10042'].lastCheckedVersion, 9);
  const err = { code: 'error', version: 9, at: T1 };
  assert.equal(await repo.saveCheck(check(pin, [], { lastCheckedVersion: 9, lastError: err })), 'saved');
  assert.equal(await repo.saveCheck(check(pin, [], { lastCheckedVersion: 9 })), 'saved'); // clears lastError
  assert.equal(kv.dump()['check:10042'].lastError, null);
});

test('saveCheck: a check with an older pinnedAt does not count as stale-newer for a new baseline', async () => {
  const kv = createFakeKv();
  const repo = createPinRepo(kv);
  const pin = newPin();
  await repo.savePin(pin);
  await repo.saveCheck(check(pin, [], { lastCheckedVersion: 50 }));
  // Re-pin deletes check:, so a lower version for the new baseline must save.
  const pin2 = newPin({ nowIso: T1 });
  await repo.savePin(pin2);
  assert.equal(await repo.saveCheck(check(pin2, [], { lastCheckedVersion: 8 })), 'saved');
});

test('race: a check built from the old view loses to a re-pin', async () => {
  const kv = createFakeKv();
  const repo = createPinRepo(kv);
  const oldPin = newPin();
  await repo.savePin(oldPin);
  const oldView = await repo.getView('10042'); // the handler reads this
  const rePinned = newPin({ nowIso: T1, pageVersion: 9 }); // the user re-pins meanwhile
  await repo.savePin(rePinned);
  const staleCheck = check(oldPin, [obs('s1', 'changed', H3, 8)]);
  assert.equal(oldView.pinnedAt, oldPin.pinnedAt);
  assert.equal(await repo.saveCheck(staleCheck), 'gone');
  const view = await repo.getView('10042');
  assert.equal(view.pinnedAt, T1);
  assert.equal(view.pinnedVersion, 9);
  assert.equal(view.state, 'current');
  assert.equal(kv.dump()['check:10042'], undefined);
});

test('race: a check after unpin is refused', async () => {
  const kv = createFakeKv();
  const repo = createPinRepo(kv);
  const pin = newPin();
  await repo.savePin(pin);
  await repo.deletePin('10042', '98765');
  assert.equal(await repo.saveCheck(check(pin, [])), 'gone');
  assert.deepEqual(kv.dump(), {});
});

test('saveAcknowledgement writes pin: only and leaves check: alone', async () => {
  const kv = createFakeKv();
  const repo = createPinRepo(kv);
  const pin = newPin();
  await repo.savePin(pin);
  await repo.saveCheck(check(pin, [obs('s1', 'changed', H3, 8)]));
  const before = kv.dump()['check:10042'];
  kv.calls.length = 0;
  const view = await repo.getView('10042');
  await repo.saveAcknowledgement(buildAcknowledgedPin(view, 'acc-2', T1));
  assert.deepEqual(kv.dump()['check:10042'], before);
  assert.ok(!kv.calls.some((c) => c.key === 'check:10042' && c.method !== 'get'));
  assert.equal((await repo.getView('10042')).state, 'acknowledged');
});

test('saveAcknowledgement also writes the page: index entry, and refuses when the pin is gone or re-pinned', async () => {
  const kv = createFakeKv();
  const repo = createPinRepo(kv);
  const pin = newPin();
  await repo.savePin(pin);
  const view = await repo.getView('10042');
  const acked = buildAcknowledgedPin(view, 'acc-2', T1);
  await repo.deletePin('10042', '98765');
  assert.equal(await repo.saveAcknowledgement(acked), 'gone');
  assert.deepEqual(kv.dump(), {});
  await repo.savePin(newPin({ nowIso: T1 })); // re-pinned: another pinnedAt
  assert.equal(await repo.saveAcknowledgement(acked), 'gone');
  assert.equal(kv.dump()['pin:10042'].acknowledgedAt, null);
  const fresh = await repo.getView('10042');
  assert.equal(await repo.saveAcknowledgement(buildAcknowledgedPin(fresh, 'acc-2', T1)), 'saved');
  assert.ok(kv.dump()['page:98765:10042']);
});
