// Guards the test fakes against drifting from the real code.
//
// Slice B's unit tests use `createFakePinRepo` (test/app/detect/fakes.js) instead of the real
// pin repository. If the fake stops behaving like the real one, those tests would pass while
// the app is wrong. This test feeds both the same inputs and compares what comes back.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPinRepo } from '../../src/core/pin-store.js';
import { buildPinRecord, buildAcknowledgedPin } from '../../src/core/pin-model.js';
import { buildCheckRecord } from '../../src/core/check-model.js';
import { createFakeKv } from '../app/pins/fakes.js';
import { createFakePinRepo } from '../app/detect/fakes.js';

const HASH_A = 'a'.repeat(64);
const HASH_B = 'b'.repeat(64);
const PINNED_AT = '2026-12-16T09:30:00.000Z';
const NOW = '2026-12-16T10:00:00.000Z';

const pinRecord = () => buildPinRecord({
  issueId: '10001', issueKey: 'SPEC-1', pageId: '98765', pageVersion: 1, accountId: 'acct', nowIso: PINNED_AT,
  sections: [{ path: ['Checkout', 'Refunds'], occurrence: 1, hash: HASH_A }],
});

const verdict = (v, newHash) => ({ pinId: 's1', verdict: v, newPath: ['Checkout', 'Refunds'], newOccurrence: 1, newHash });

/** A real repo holding one pin, and a fake repo seeded with the view the real one reports. */
async function pair() {
  const real = createPinRepo(createFakeKv());
  await real.savePin(pinRecord());
  const fake = createFakePinRepo([await real.getView('10001')]);
  return { real, fake };
}

test('fake and real repo agree after a check that flags a section', async () => {
  const { real, fake } = await pair();
  const check = buildCheckRecord(await real.getView('10001'), [verdict('changed', HASH_B)], 2, NOW);
  assert.equal(await real.saveCheck(check), 'saved');
  assert.equal(await fake.saveCheck(check), 'saved');
  assert.deepEqual(await fake.getView('10001'), await real.getView('10001'));
});

test('fake and real repo agree after a check that removes a section', async () => {
  const { real, fake } = await pair();
  const check = buildCheckRecord(await real.getView('10001'), [verdict('removed', null)], 2, NOW);
  await real.saveCheck(check);
  await fake.saveCheck(check);
  assert.deepEqual(await fake.getView('10001'), await real.getView('10001'));
});

test('fake and real repo agree on acknowledged, stale and gone', async () => {
  const { real, fake } = await pair();
  const flagged = buildCheckRecord(await real.getView('10001'), [verdict('changed', HASH_B)], 3, NOW);
  await real.saveCheck(flagged);
  await fake.saveCheck(flagged);

  // Acknowledge on the real side, then rebuild the fake from the real view.
  await real.saveAcknowledgement(buildAcknowledgedPin(await real.getView('10001'), 'acct', NOW));
  const view = await real.getView('10001');
  assert.equal(view.state, 'acknowledged');
  const fake2 = createFakePinRepo([view]);
  assert.deepEqual(await fake2.getView('10001'), view);

  // An older version is stale in both. A different baseline is gone in both.
  const older = buildCheckRecord(view, [verdict('unchanged', HASH_A)], 2, NOW);
  assert.equal(await real.saveCheck(older), 'stale');
  assert.equal(await fake2.saveCheck(older), 'stale');
  const foreign = { ...older, pinnedAt: '2020-01-01T00:00:00.000Z', lastCheckedVersion: 9 };
  assert.equal(await real.saveCheck(foreign), 'gone');
  assert.equal(await fake2.saveCheck(foreign), 'gone');
  // A newer check that restores the old text: the old acknowledgement no longer matches, nothing is flagged.
  const restored = buildCheckRecord(view, [verdict('unchanged', HASH_A)], 4, NOW);
  await real.saveCheck(restored);
  await fake2.saveCheck(restored);
  assert.deepEqual(await fake2.getView('10001'), await real.getView('10001'));
});

test('a fresh view built by the detect fake has the same fields as the real one', async () => {
  const { real, fake } = await pair();
  assert.deepEqual(await fake.getView('10001'), await real.getView('10001'));
  const realView = await real.getView('10001');
  assert.deepEqual(Object.keys(realView).sort(), Object.keys((await fake.listAllViews()).views[0]).sort());
});
