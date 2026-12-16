// Tests for agent-facts.js (stage-4.md 14.2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readAgentRequest, toAgentFacts, getAgentFacts, agentFailure } from '../../../src/core/agent-facts.js';
import { getPanelState, createPin, listSections } from '../../../src/core/pin-service.js';
import { createPinRepo } from '../../../src/core/pin-store.js';
import { createFakeKv, createFakeConfluence, createFakeJira, makePanel } from './fakes.js';

test('readAgentRequest: a good input wins', () => {
  assert.deepEqual(readAgentRequest({ issueKey: ' SPEC-2 ', context: { jira: { issueKey: 'OTHER-1' } } }), { issueRef: 'SPEC-2' });
});

test('readAgentRequest: a bad input falls back to the context; numbers are converted', () => {
  for (const bad of ['', 'not a key', 'SPEC-', '1-2', 'A'.repeat(300) + '-1', 42, null, {}, ['SPEC-1']]) {
    assert.deepEqual(readAgentRequest({ issueKey: bad, context: { jira: { issueKey: 'SPEC-9' } } }), { issueRef: 'SPEC-9' }, String(bad));
  }
  assert.deepEqual(readAgentRequest({ context: { jira: { issueId: 10042 } } }), { issueRef: '10042' });
  assert.deepEqual(readAgentRequest({ context: { jira: { issueKey: 'bad key', issueId: '10042' } } }), { issueRef: '10042' });
  assert.deepEqual(readAgentRequest({ context: { jira: { issueKey: 'SPEC-1', issueId: 5 } } }), { issueRef: 'SPEC-1' });
});

test('readAgentRequest: nothing usable, and odd payloads', () => {
  for (const p of [undefined, null, 'text', 7, {}, { context: null }, { context: { jira: { issueId: '0' } } }, { context: { jira: { issueId: '12abc' } } }, { context: { jira: { issueId: {} } } }]) {
    assert.deepEqual(readAgentRequest(p), { issueRef: null });
  }
});

test('toAgentFacts: not pinned', () => {
  const facts = toAgentFacts(makePanel({ pinned: false }));
  assert.equal(facts.status, 'not-pinned');
  assert.equal(facts.summary, 'SPEC-2 is not pinned to a Confluence page in SpecPin.');
  assert.deepEqual([facts.page, facts.pin, facts.cautions], [null, null, []]);
});

test('toAgentFacts: unchanged, changed, acknowledged', () => {
  const ok = toAgentFacts(makePanel());
  assert.equal(ok.pin.overall, 'unchanged');
  assert.equal(ok.pin.resultIsCurrent, true);
  assert.equal(ok.summary, 'SPEC-2 is pinned to Checkout spec. SpecPin checked version 3 and found no change in the 2 pinned sections.');
  assert.deepEqual(ok.cautions, []);
  assert.equal(ok.page.url, 'https://x.atlassian.net/wiki/spaces/K/pages/98765');

  const changed = toAgentFacts(makePanel({ state: 'changed' }));
  assert.equal(changed.pin.overall, 'changed');
  assert.equal(changed.summary, 'SPEC-2 is pinned to Checkout spec. SpecPin found that 1 of 2 pinned sections changed, first in version 2. Nobody has acknowledged it.');

  const ack = toAgentFacts(makePanel({ state: 'acknowledged' }));
  assert.equal(ack.pin.overall, 'acknowledged');
  assert.equal(ack.summary, 'SPEC-2 is pinned to Checkout spec. 1 of 2 pinned sections changed, and someone has acknowledged the change.');
  assert.equal(ack.pin.sections[0].acknowledged, true);
});

test('toAgentFacts: every trust gives its caution; only verified may say unchanged', () => {
  const expectations = {
    verified: [],
    'page-gone': ['The page was not found, or this user cannot view it. It may have been deleted or restricted. The results are from the last check, and section names are hidden.'],
    'page-unknown': ['SpecPin could not reach Confluence just now. The results are from the last check, and section names are hidden.'],
    'rules-changed': ["SpecPin's comparison rules were updated after this pin was made. The pin is not checked until someone re-pins it."],
    'check-failed': ["SpecPin's last check of this page did not finish. The results may be out of date."],
    'page-newer': ['The page is at version 5, and SpecPin last checked version 3. The results may be out of date. Check now in the SpecPin panel updates them.'],
  };
  for (const [trust, cautions] of Object.entries(expectations)) {
    const access = trust === 'page-gone' ? 'none' : trust === 'page-unknown' ? 'unknown' : 'ok';
    const facts = toAgentFacts(makePanel({ trust, access, page: trust === 'page-newer' ? { currentVersion: 5 } : {} }));
    assert.deepEqual(facts.cautions, cautions, trust);
    assert.equal(facts.pin.overall, trust === 'verified' ? 'unchanged' : 'not-confirmed', trust);
    assert.equal(facts.pin.resultIsCurrent, trust === 'verified', trust);
  }
});

test('toAgentFacts: a missing or unknown trust counts as not verified', () => {
  for (const trust of [undefined, null, 'surprise', 'VERIFIED', true]) {
    const facts = toAgentFacts(makePanel({ pin: { trust } }));
    assert.equal(facts.pin.overall, 'not-confirmed');
    assert.equal(facts.pin.resultIsCurrent, false);
    assert.equal(facts.cautions.length, 1);
    assert.match(facts.cautions[0], /could not reach Confluence/);
    assert.match(facts.summary, /cannot confirm the current state/);
  }
});

test('toAgentFacts: a changed pin stays changed even when the trust is poor', () => {
  const facts = toAgentFacts(makePanel({ state: 'changed', trust: 'page-newer' }));
  assert.equal(facts.pin.overall, 'changed');
  assert.equal(facts.pin.resultIsCurrent, false);
});

test('toAgentFacts: privacy. No title, url, version or real section name without page access', () => {
  for (const access of ['none', 'unknown']) {
    const facts = toAgentFacts(makePanel({ access, trust: access === 'none' ? 'page-gone' : 'page-unknown' }));
    assert.deepEqual(facts.page, { id: '98765', userCanView: false, title: null, url: null, currentVersion: null });
    assert.equal(facts.pin.sectionNamesHidden, true);
    assert.deepEqual(facts.pin.sections.map((s) => s.name), ['Section 1', 'Section 2']);
    assert.match(facts.summary, /Confluence page 98765/);
    const text = JSON.stringify(facts);
    assert.ok(!/Checkout|Refunds|Shipping|atlassian\.net/.test(text), text);
  }
});

test('toAgentFacts: notes', () => {
  const mk = (note) => ({ pinId: 'p', label: 'L', pinnedLabel: 'L', verdict: 'renamed', flagged: false, acknowledged: false, sinceVersion: 2, note });
  const facts = toAgentFacts(makePanel({
    sections: [mk({ kind: 'renamed', to: 'Returns' }), mk({ kind: 'moved', to: 'A > B' }), mk({ kind: 'renamed', to: null }), mk({ kind: 'moved', to: null }), mk(null), mk({ kind: 'weird', to: 'x' })],
  }));
  assert.deepEqual(facts.pin.sections.map((s) => s.note), ['Renamed to Returns', 'Moved to A > B', 'Renamed', 'Moved', null, null]);
});

test('toAgentFacts: no hash, no account id, no time stamp in the JSON', () => {
  for (const panel of [makePanel(), makePanel({ state: 'acknowledged' }), makePanel({ access: 'none', trust: 'page-gone' })]) {
    const text = JSON.stringify(toAgentFacts(panel));
    assert.ok(!/[0-9a-f]{64}/.test(text), 'hash');
    assert.ok(!/acc-secret/.test(text), 'account id');
    assert.ok(!/\d{4}-\d{2}-\d{2}T/.test(text), 'time stamp');
    assert.ok(!/pinnedAt|checkedAt|pinnedBy|acknowledgedBy|pinId/.test(text), 'field names');
  }
});

test('agentFailure: each status has plain text and no facts', () => {
  for (const status of ['need-issue', 'issue-not-visible', 'unavailable']) {
    const f = agentFailure(status);
    assert.equal(f.status, status);
    assert.ok(f.summary.length > 10);
    assert.deepEqual([f.cautions, f.issueKey, f.page, f.pin], [[], null, null, null]);
  }
});

test('getAgentFacts: need-issue, not visible, jira unavailable, panel throws', async () => {
  const jira = createFakeJira({ visible: { 'SPEC-2': { id: '10042', key: 'SPEC-2', summary: 's' } } });
  const getPanelState = async () => makePanel();
  assert.equal((await getAgentFacts({ issueRef: null }, { jira, getPanelState })).status, 'need-issue');
  assert.equal((await getAgentFacts(undefined, { jira, getPanelState })).status, 'need-issue');
  assert.equal(jira.calls.length, 0);
  assert.equal((await getAgentFacts({ issueRef: 'NOPE-1' }, { jira, getPanelState })).status, 'issue-not-visible');
  const down = createFakeJira({ available: false });
  assert.equal((await getAgentFacts({ issueRef: 'SPEC-2' }, { jira: down, getPanelState })).status, 'unavailable');
  const boom = await getAgentFacts({ issueRef: 'SPEC-2' }, { jira, getPanelState: async () => { throw new Error('page text: secret'); } });
  assert.equal(boom.status, 'unavailable');
  assert.ok(!JSON.stringify(boom).includes('secret'));
  const jiraThrows = { getVisibleIssues: async () => { throw Object.assign(new Error('x'), { name: 'NEEDS_AUTHENTICATION_ERR' }); } };
  assert.equal((await getAgentFacts({ issueRef: 'SPEC-2' }, { jira: jiraThrows, getPanelState })).status, 'unavailable');
  assert.equal((await getAgentFacts({ issueRef: 'SPEC-2' }, { jira: { getVisibleIssues: async () => null }, getPanelState })).status, 'unavailable');
});

test('getAgentFacts: the issue id passed on is the one Jira returned, not the input', async () => {
  const jira = createFakeJira({ visible: { 'SPEC-2': { id: '10042', key: 'SPEC-2', summary: 's' } } });
  let seen;
  const facts = await getAgentFacts({ issueRef: 'SPEC-2' }, { jira, getPanelState: async (i) => { seen = i; return makePanel(); } });
  assert.deepEqual(seen, { issueId: '10042', issueKey: 'SPEC-2' });
  assert.equal(facts.status, 'pinned');
});

// ---- over the real getPanelState -----------------------------------------------------

const para = (t) => ({ type: 'paragraph', content: [{ type: 'text', text: t }] });
const h = (level, t) => ({ type: 'heading', attrs: { level }, content: [{ type: 'text', text: t }] });
const v1 = { version: 1, type: 'doc', content: [h(1, 'Checkout'), para('Intro text for checkout flow here.'), h(2, 'Refunds'), para('Refunds are accepted within thirty days of delivery.')] };

test('read-only and private: real getPanelState, fake store', async () => {
  const kv = createFakeKv();
  const confluence = createFakeConfluence({ pages: { 98765: { title: 'Secret Plan', url: 'https://x/wiki/p', versions: { 1: v1 } } } });
  const jira = createFakeJira({ visible: { 'SPEC-2': { id: '10042', key: 'SPEC-2', summary: 's' } } });
  const pinDeps = { pinRepo: createPinRepo(kv), confluence, jira, clock: { now: () => new Date('2026-12-16T09:00:00.000Z') } };
  const ctx = { accountId: 'acc-1', issueId: '10042', issueKey: 'SPEC-2' };
  const list = await listSections(ctx, { pageRef: '98765' }, pinDeps);
  const index = list.sections.find((s) => s.label === 'Checkout > Refunds').index;
  await createPin(ctx, { pageId: '98765', pageVersion: 1, sectionIndexes: [index] }, pinDeps);

  const before = kv.calls.length;
  const deps = { jira, getPanelState: (issue) => getPanelState({ accountId: '', ...issue }, pinDeps) };
  const facts = await getAgentFacts({ issueRef: 'SPEC-2' }, deps);
  assert.equal(facts.status, 'pinned');
  assert.equal(facts.page.title, 'Secret Plan');
  assert.deepEqual(facts.pin.sections.map((s) => s.name), ['Checkout > Refunds']);
  assert.deepEqual(kv.calls.slice(before).filter((c) => ['set', 'delete', 'transact'].includes(c.method)), []);
  assert.ok(!/[0-9a-f]{64}|acc-1|\d{4}-\d{2}-\d{2}T/.test(JSON.stringify(facts)));

  // The user cannot view the page: no title, no heading.
  confluence.setResult('98765', { ok: false, reason: 'not-found', status: 404, retryAfterSeconds: null });
  const hidden = await getAgentFacts({ issueRef: 'SPEC-2' }, deps);
  assert.equal(hidden.status, 'pinned');
  assert.equal(hidden.page.userCanView, false);
  assert.deepEqual(hidden.pin.sections.map((s) => s.name), ['Section 1']);
  assert.ok(!/Secret Plan|Refunds|Checkout/.test(JSON.stringify(hidden)));
  assert.deepEqual(kv.calls.slice(before).filter((c) => ['set', 'delete', 'transact'].includes(c.method)), []);

  // Confluence throws: the page is unknown, names stay hidden, nothing is written.
  confluence.setThrow(new Error('boom'));
  const unknown = await getAgentFacts({ issueRef: 'SPEC-2' }, deps);
  assert.equal(unknown.pin.sectionNamesHidden, true);
  assert.equal(unknown.pin.overall, 'not-confirmed');
  assert.equal(kv.writes().length > 0, true); // the pin was written earlier, by createPin
  assert.deepEqual(kv.calls.slice(before).filter((c) => ['set', 'delete', 'transact'].includes(c.method)), []);
});

test('summary: a later change after an earlier acknowledgement counts only the open one', async () => {
  const { toAgentFacts } = await import('../../../src/core/agent-facts.js');
  const panel = {
    issue: { key: 'SPEC-2' },
    page: { id: '1', access: 'ok', title: 'Checkout spec', url: 'https://x/p/1', currentVersion: 5 },
    pin: {
      state: 'changed', trust: 'verified', pinnedVersion: 1, lastCheckedVersion: 5, changedInVersion: 3, needsRepin: false,
      sections: [
        { label: 'Refunds', verdict: 'changed', acknowledged: true, sinceVersion: 3, note: null },
        { label: 'Delivery', verdict: 'changed', acknowledged: false, sinceVersion: 5, note: null },
      ],
    },
  };
  const facts = toAgentFacts(panel);
  assert.match(facts.summary, /2 of 2 pinned sections changed, first in version 3\. 1 of them is not acknowledged yet\./);
  assert.deepEqual(facts.pin.sections.map((s) => [s.name, s.result, s.acknowledged]), [['Refunds', 'changed', true], ['Delivery', 'changed', false]]);
});
