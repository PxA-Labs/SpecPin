import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCheckRecord, buildErrorCheck, stateOf } from '../../../src/core/check-model.js';
import { makeView } from './fakes.js';

const H = (c) => c.repeat(64);
const NOW = '2026-12-16T10:00:00.000Z';

function twoSectionView() {
  return makeView({
    pinnedVersion: 3,
    sections: [
      { pinId: 's1', path: ['A'], occurrence: 1, hash: H('a') },
      { pinId: 's2', path: ['B', 'C'], occurrence: 1, hash: H('b') },
    ],
  });
}

const verdict = (pinId, v, newHash, newPath, newOccurrence) => ({ pinId, verdict: v, flag: v === 'changed' || v === 'removed', baselineHash: 'x', newPath, newOccurrence, newHash });

test('buildCheckRecord: copies pinnedAt, sets version, clears lastError', () => {
  const view = twoSectionView();
  const rec = buildCheckRecord(view, [verdict('s1', 'unchanged', H('a'), ['A'], 1), verdict('s2', 'unchanged', H('b'), ['B', 'C'], 1)], 4, NOW);
  assert.equal(rec.pinnedAt, view.pinnedAt);
  assert.equal(rec.lastCheckedVersion, 4);
  assert.equal(rec.checkedAt, NOW);
  assert.equal(rec.lastError, null);
  assert.equal(rec.schemaVersion, 1);
});

test('buildCheckRecord: sinceVersion stays when nothing changed, moves when it did', () => {
  const view = twoSectionView();
  const rec = buildCheckRecord(view, [verdict('s1', 'unchanged', H('a'), ['A'], 1), verdict('s2', 'changed', H('z'), ['B', 'C'], 1)], 4, NOW);
  assert.equal(rec.sections[0].sinceVersion, 3);
  assert.equal(rec.sections[1].sinceVersion, 4);
  assert.equal(rec.sections[1].currentHash, H('z'));
});

test('buildCheckRecord: a removed section keeps its path and occurrence, hash is null', () => {
  const rec = buildCheckRecord(twoSectionView(), [verdict('s1', 'unchanged', H('a'), ['A'], 1), verdict('s2', 'removed', null, null, null)], 4, NOW);
  assert.deepEqual(rec.sections[1].path, ['B', 'C']);
  assert.equal(rec.sections[1].occurrence, 1);
  assert.equal(rec.sections[1].currentHash, null);
  assert.equal(rec.sections[1].verdict, 'removed');
  assert.equal(rec.sections[1].sinceVersion, 4);
});

test('buildCheckRecord: a renamed section takes the new path', () => {
  const rec = buildCheckRecord(twoSectionView(), [verdict('s1', 'renamed', H('a'), ['A2'], 1), verdict('s2', 'unchanged', H('b'), ['B', 'C'], 1)], 4, NOW);
  assert.deepEqual(rec.sections[0].path, ['A2']);
  assert.equal(rec.sections[0].sinceVersion, 4);
});

test('buildCheckRecord: does not change its arguments', () => {
  const view = twoSectionView();
  const before = structuredClone(view);
  buildCheckRecord(view, [verdict('s1', 'changed', H('q'), ['A'], 1), verdict('s2', 'removed', null, null, null)], 4, NOW);
  assert.deepEqual(view, before);
});

test('buildErrorCheck: keeps observations and lastCheckedVersion, records the error', () => {
  const view = twoSectionView();
  const rec = buildErrorCheck(view, 'PAGE_NOT_READABLE', 5, NOW);
  assert.equal(rec.lastCheckedVersion, 3);
  assert.deepEqual(rec.lastError, { code: 'PAGE_NOT_READABLE', version: 5, at: NOW });
  assert.equal(rec.pinnedAt, view.pinnedAt);
  assert.equal(rec.sections[1].currentHash, H('b'));
  assert.equal(rec.sections[1].sinceVersion, 3);
});

test('stateOf: current, changed, acknowledged, and a new hash after acknowledgement', () => {
  const view = twoSectionView();
  const rec = (v2, h2) => buildCheckRecord(view, [verdict('s1', 'unchanged', H('a'), ['A'], 1), verdict('s2', v2, h2, v2 === 'removed' ? null : ['B', 'C'], 1)], 4, NOW);
  assert.equal(stateOf(view, rec('unchanged', H('b'))), 'current');
  assert.equal(stateOf(view, rec('changed', H('z'))), 'changed');
  const acked = structuredClone(view);
  acked.sections[1].acknowledgedHash = H('z');
  assert.equal(stateOf(acked, rec('changed', H('z'))), 'acknowledged');
  assert.equal(stateOf(acked, rec('changed', H('y'))), 'changed');
  acked.sections[1].acknowledgedHash = 'removed';
  assert.equal(stateOf(acked, rec('removed', null)), 'acknowledged');
});
