import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getPageSummary, listFlagged } from '../../../src/core/page-summary.js';
import { createFakePinRepo, createFakeJira, makeView } from './fakes.js';

const H = (c) => c.repeat(64);

/** A view in a given state. */
function view(id, key, state, extra = {}) {
  const v = makeView({ issueId: id, issueKey: key, pageId: extra.pageId ?? '98765', sections: [{ pinId: 's1', path: ['Checkout', 'Refunds'], occurrence: 1, hash: H('a') }] });
  v.state = state;
  v.changedInVersion = state === 'current' ? null : 4;
  v.lastCheckedVersion = 5;
  const s = v.sections[0];
  s.flagged = state !== 'current';
  s.acknowledged = state === 'acknowledged';
  return v;
}

const visibleAll = { 1: { key: 'SPEC-10', summary: 's10' }, 2: { key: 'SPEC-2', summary: 's2' }, 3: { key: 'SPEC-3', summary: 's3' }, 4: { key: 'SPEC-1', summary: 's1' }, 5: { key: 'OTHER-1', summary: 'o1' } };

test('getPageSummary: no pins gives zeros and jiraAvailable true, without asking Jira', async () => {
  const jira = createFakeJira();
  const r = await getPageSummary('98765', { pinRepo: createFakePinRepo([]), jira });
  assert.deepEqual(r, { pageId: '98765', pinned: 0, flagged: 0, acknowledged: 0, jiraAvailable: true, hidden: 0, truncated: false, issues: [] });
  assert.equal(jira.calls.length, 0);
});

test('getPageSummary: order is changed, acknowledged, current; then by key number', async () => {
  const views = [view('3', 'x', 'current'), view('1', 'x', 'changed'), view('4', 'x', 'acknowledged'), view('2', 'x', 'changed')];
  const r = await getPageSummary('98765', { pinRepo: createFakePinRepo(views), jira: createFakeJira({ visible: visibleAll }) });
  assert.deepEqual(r.issues.map((i) => i.issueKey), ['SPEC-2', 'SPEC-10', 'SPEC-1', 'SPEC-3']);
  assert.equal(r.pinned, 4);
  assert.equal(r.flagged, 2);
  assert.equal(r.acknowledged, 1);
});

test('getPageSummary: key and summary come from Jira, flaggedSections lists unacknowledged flagged sections', async () => {
  const views = [view('1', 'STALE-KEY', 'changed'), view('4', 'STALE-KEY', 'acknowledged')];
  const r = await getPageSummary('98765', { pinRepo: createFakePinRepo(views), jira: createFakeJira({ visible: visibleAll }) });
  const changed = r.issues.find((i) => i.issueId === '1');
  assert.equal(changed.issueKey, 'SPEC-10');
  assert.equal(changed.summary, 's10');
  assert.deepEqual(changed.flaggedSections, ['Checkout > Refunds']);
  assert.deepEqual(r.issues.find((i) => i.issueId === '4').flaggedSections, []);
  assert.equal(changed.lastCheckedVersion, 5);
});

test('getPageSummary: hidden issues are counted but still in the totals', async () => {
  const views = [view('1', 'a', 'changed'), view('2', 'b', 'changed')];
  const r = await getPageSummary('98765', { pinRepo: createFakePinRepo(views), jira: createFakeJira({ visible: { 2: visibleAll[2] } }) });
  assert.equal(r.hidden, 1);
  assert.equal(r.pinned, 2);
  assert.equal(r.flagged, 2);
  assert.equal(r.issues.length, 1);
});

test('getPageSummary: Jira unavailable keeps counts, no issues', async () => {
  const views = [view('1', 'a', 'changed'), view('2', 'b', 'current')];
  const r = await getPageSummary('98765', { pinRepo: createFakePinRepo(views), jira: createFakeJira({ available: false }) });
  assert.deepEqual([r.jiraAvailable, r.hidden, r.issues.length, r.pinned, r.flagged], [false, 0, 0, 2, 1]);
});

test('getPageSummary: only the asked page', async () => {
  const views = [view('1', 'a', 'changed'), view('2', 'b', 'changed', { pageId: '111' })];
  const r = await getPageSummary('98765', { pinRepo: createFakePinRepo(views), jira: createFakeJira({ visible: visibleAll }) });
  assert.deepEqual(r.issues.map((i) => i.issueId), ['1']);
});

test('listFlagged: keeps changed and acknowledged, changed first, no section label', async () => {
  const views = [view('3', 'x', 'current'), view('4', 'x', 'acknowledged'), view('1', 'x', 'changed'), view('5', 'x', 'changed', { pageId: '222' })];
  const r = await listFlagged({ pinRepo: createFakePinRepo(views), jira: createFakeJira({ visible: visibleAll }) });
  assert.deepEqual(r.items.map((i) => i.issueKey), ['OTHER-1', 'SPEC-10', 'SPEC-1']);
  assert.equal(r.total, 3);
  assert.equal(r.items[0].pageId, '222');
  assert.equal(r.items[0].changedInVersion, 4);
  const json = JSON.stringify(r);
  assert.ok(!json.includes('Refunds') && !json.includes('Checkout'));
  assert.ok(!('flaggedSections' in r.items[0]));
});

test('listFlagged: hidden, Jira unavailable, nothing flagged', async () => {
  const views = [view('1', 'a', 'changed'), view('2', 'b', 'changed')];
  let r = await listFlagged({ pinRepo: createFakePinRepo(views), jira: createFakeJira({ visible: { 1: visibleAll[1] } }) });
  assert.deepEqual([r.hidden, r.items.length, r.total], [1, 1, 2]);
  r = await listFlagged({ pinRepo: createFakePinRepo(views), jira: createFakeJira({ available: false }) });
  assert.deepEqual([r.jiraAvailable, r.items.length, r.total], [false, 0, 2]);
  const jira = createFakeJira();
  r = await listFlagged({ pinRepo: createFakePinRepo([view('3', 'c', 'current')]), jira });
  assert.deepEqual([r.total, r.items.length, jira.calls.length], [0, 0, 0]);
});
