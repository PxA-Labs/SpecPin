// Integration test: the whole SpecPin loop on fakes, with the REAL pin service, pin
// repository, detection code and engine. Only the four seams are fake: storage,
// Confluence, Jira and the clock.
//
// The story, on the acceptance fixture page (cases/01 before.adf.json):
//   1. Pin three issues to three sections.
//   2. Page v2 arrives: a formatting-only edit (case 02).       Expect: no flag.
//   3. Page v3 arrives: a real edit of Refunds (case 01).        Expect: only SPEC-2 flagged.
//   4. Acknowledge SPEC-2.                                       Expect: 'acknowledged'.
//   5. Re-pin SPEC-2 (clock advanced).                           Expect: 'current', new baseline.
// Fixtures are read, never edited.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPinRepo } from '../../src/core/pin-store.js';
import { getPanelState, listSections, createPin, acknowledgePin, repin, unpin } from '../../src/core/pin-service.js';
import { handlePageUpdated, checkIssueNow } from '../../src/core/page-check.js';
import { getPageSummary, listFlagged } from '../../src/core/page-summary.js';
import { AppError } from '../../src/core/errors.js';
import { createFakeKv, createFakeConfluence, createFakeJira, createFakeClock } from '../app/pins/fakes.js';

const CASES = join(dirname(fileURLToPath(import.meta.url)), '..', 'acceptance', 'cases');
const readAdf = (caseName, file) => JSON.parse(readFileSync(join(CASES, caseName, file), 'utf8'));

const BEFORE = readAdf('01-edit-sentence-in-pinned-section', 'before.adf.json');
const REAL_EDIT = readAdf('01-edit-sentence-in-pinned-section', 'after.adf.json');
const FORMAT_ONLY = readAdf('02-bold-italic-colour-only', 'after.adf.json');

const PAGE_ID = '98765';
const PAGE_URL = 'https://example.atlassian.net/wiki/spaces/S/pages/98765';
/** The three pins of the fixture: issue id, key and the section it watches (labels from cases/01 pins.json). */
const ISSUES = [
  { issueId: '10001', issueKey: 'SPEC-1', label: 'Checkout > Payment methods' },
  { issueId: '10002', issueKey: 'SPEC-2', label: 'Checkout > Refunds' },
  { issueId: '10003', issueKey: 'SPEC-3', label: 'Requirements' },
];

/** A page-updated event as Confluence sends it: ids and numbers, no page body. */
function updateEvent(pageId, version, extra = {}) {
  return {
    eventType: 'avi:confluence:updated:page', selfGenerated: false, updateTrigger: 'edit_page',
    content: { id: pageId, version: { number: version } }, ...extra,
  };
}

function setup() {
  const kv = createFakeKv();
  const confluence = createFakeConfluence({
    pages: { [PAGE_ID]: { title: 'Checkout specification', url: PAGE_URL, versions: { 1: BEFORE } } },
  });
  const visible = Object.fromEntries(ISSUES.map((i) => [i.issueId, { key: i.issueKey, summary: `Summary of ${i.issueKey}` }]));
  const jira = createFakeJira({ canEdit: true, visible });
  const clock = createFakeClock('2026-12-16T09:00:00.000Z');
  const pinRepo = createPinRepo(kv);
  const lines = [];
  const log = (line) => lines.push(line);
  const ctxFor = ({ issueId, issueKey }) => ({ accountId: 'acct-alice', issueId, issueKey });
  const panelDeps = { pinRepo, confluence, jira, clock };
  // The trigger runs as the app; the fake Confluence stands in for both clients.
  const trigger = (event) => handlePageUpdated(event, { pinRepo, confluence, clock, log });
  return { kv, confluence, jira, clock, pinRepo, lines, ctxFor, panelDeps, trigger };
}

/** Pin one issue to the section with this label on the current page. */
async function pinIssue(env, issue) {
  const ctx = env.ctxFor(issue);
  const list = await listSections(ctx, { pageRef: PAGE_ID }, env.panelDeps);
  const section = list.sections.find((s) => s.label === issue.label);
  assert.ok(section, `section "${issue.label}" is on the fixture page`);
  return createPin(ctx, { pageId: PAGE_ID, pageVersion: list.page.version, sectionIndexes: [section.index] }, env.panelDeps);
}

async function panel(env, issue) {
  return getPanelState(env.ctxFor(issue), env.panelDeps);
}

async function states(env) {
  const out = {};
  for (const issue of ISSUES) out[issue.issueKey] = (await panel(env, issue)).pin.state;
  return out;
}

test('the whole loop: pin, formatting edit, real edit, acknowledge, re-pin', async () => {
  const env = setup();

  // 1. Pin three issues.
  for (const issue of ISSUES) {
    const state = await pinIssue(env, issue);
    assert.equal(state.pin.state, 'current');
    assert.equal(state.pin.pinnedVersion, 1);
    assert.equal(state.pin.sections.length, 1);
    assert.equal(state.pin.sections[0].label, issue.label);
  }
  assert.deepEqual(Object.keys(env.kv.dump()).filter((k) => k.startsWith('page:')).sort(), [
    'page:98765:10001', 'page:98765:10002', 'page:98765:10003',
  ]);

  // 2. Version 2: formatting only. The three pins are checked, none is flagged.
  env.confluence.addVersion(PAGE_ID, 2, FORMAT_ONLY);
  const fetchesBefore = env.confluence.calls.length;
  const s2 = await env.trigger(updateEvent(PAGE_ID, 2));
  assert.equal(s2.outcome, 'checked');
  assert.deepEqual({ pins: s2.pins, checked: s2.checked, flagged: s2.flagged, failed: s2.failed }, { pins: 3, checked: 3, flagged: 0, failed: 0 });
  assert.equal(env.confluence.calls.length - fetchesBefore, 1, 'one page fetch for three pins');
  assert.deepEqual(await states(env), { 'SPEC-1': 'current', 'SPEC-2': 'current', 'SPEC-3': 'current' });
  const afterFormat = await panel(env, ISSUES[1]);
  assert.equal(afterFormat.pin.lastCheckedVersion, 2, 'the check is recorded even though nothing is flagged');

  // 3. Version 3: a real edit in Refunds. Only SPEC-2 is flagged.
  env.confluence.addVersion(PAGE_ID, 3, REAL_EDIT);
  const s3 = await env.trigger(updateEvent(PAGE_ID, 3));
  assert.deepEqual({ outcome: s3.outcome, checked: s3.checked, flagged: s3.flagged }, { outcome: 'checked', checked: 3, flagged: 1 });
  assert.deepEqual(await states(env), { 'SPEC-1': 'current', 'SPEC-2': 'changed', 'SPEC-3': 'current' });
  const changed = await panel(env, ISSUES[1]);
  assert.equal(changed.pin.changedInVersion, 3);
  assert.equal(changed.pin.lastCheckedVersion, 3);
  assert.equal(changed.pin.sections[0].verdict, 'changed');
  assert.equal(changed.pin.sections[0].flagged, true);

  // The two read models agree with the panel.
  const summary = await getPageSummary(PAGE_ID, { pinRepo: env.pinRepo, jira: env.jira });
  assert.deepEqual({ pinned: summary.pinned, flagged: summary.flagged, hidden: summary.hidden }, { pinned: 3, flagged: 1, hidden: 0 });
  assert.equal(summary.issues[0].issueKey, 'SPEC-2');
  assert.deepEqual(summary.issues[0].flaggedSections, ['Checkout > Refunds']);
  const flaggedList = await listFlagged({ pinRepo: env.pinRepo, jira: env.jira });
  assert.deepEqual(flaggedList.items.map((i) => [i.issueKey, i.state, i.changedInVersion]), [['SPEC-2', 'changed', 3]]);

  // 4. Acknowledge. A stale view is refused first, then the right version is accepted.
  await assert.rejects(
    acknowledgePin(env.ctxFor(ISSUES[1]), { seenVersion: 2 }, env.panelDeps),
    (e) => e instanceof AppError && e.code === 'STALE_VIEW'
  );
  const acknowledged = await acknowledgePin(env.ctxFor(ISSUES[1]), { seenVersion: 3 }, env.panelDeps);
  assert.equal(acknowledged.pin.state, 'acknowledged');
  assert.equal(acknowledged.pin.pinnedVersion, 1, 'acknowledging does not move the baseline');
  assert.equal(acknowledged.pin.acknowledgedBy, 'acct-alice');
  assert.equal(acknowledged.pin.sections[0].acknowledged, true);
  // A repeated event for version 3 must not raise the flag again, and must cost no REST call.
  const callsBeforeDuplicate = env.confluence.calls.length;
  const dup = await env.trigger(updateEvent(PAGE_ID, 3));
  assert.equal(dup.outcome, 'up-to-date');
  assert.equal(env.confluence.calls.length, callsBeforeDuplicate);
  assert.equal((await panel(env, ISSUES[1])).pin.state, 'acknowledged');

  // 5. Re-pin: the clock moves on, because pinnedAt identifies a baseline.
  env.clock.advance(60_000);
  const oldPinnedAt = (await env.pinRepo.getView('10002')).pinnedAt;
  const repinned = await repin(env.ctxFor(ISSUES[1]), env.panelDeps);
  assert.equal(repinned.pin.state, 'current');
  assert.equal(repinned.pin.pinnedVersion, 3, 'the new baseline is the page as it is now');
  assert.equal(repinned.pin.acknowledgedAt, null);
  assert.notEqual(repinned.pin.pinnedAt, oldPinnedAt);
  assert.equal((await env.pinRepo.getView('10002')).sections[0].pinId, 's1', 'pinId is kept across a re-pin');

  // A check computed against the OLD baseline must not touch the new one (the race of contract 5.3).
  const lateCheck = {
    schemaVersion: 1, issueId: '10002', pageId: PAGE_ID, pinnedAt: oldPinnedAt, lastCheckedVersion: 9,
    checkedAt: '2026-12-16T09:00:00.000Z', lastError: null,
    sections: [{ pinId: 's1', path: ['Checkout', 'Refunds'], occurrence: 1, verdict: 'changed', currentHash: 'a'.repeat(64), sinceVersion: 9 }],
  };
  assert.equal(await env.pinRepo.saveCheck(lateCheck), 'gone');
  assert.equal((await panel(env, ISSUES[1])).pin.state, 'current');

  // Check now agrees with the trigger: nothing new to look at.
  const now = await checkIssueNow('10002', { pinRepo: env.pinRepo, confluence: env.confluence, clock: env.clock, log: () => {} });
  assert.deepEqual(now, { outcome: 'up-to-date', version: 3 });
  assert.deepEqual(await states(env), { 'SPEC-1': 'current', 'SPEC-2': 'current', 'SPEC-3': 'current' });
});

test('events that must cost nothing: a page with no pins, and our own edit', async () => {
  const env = setup();
  await pinIssue(env, ISSUES[0]);
  const confluenceCalls = env.confluence.calls.length;
  const storageCalls = env.kv.calls.length;

  const other = await env.trigger(updateEvent('555', 2));
  assert.equal(other.outcome, 'no-pins');
  assert.equal(env.confluence.calls.length, confluenceCalls, 'no REST call for a page nobody pinned');
  assert.equal(env.kv.calls.filter((c) => c.method === 'listByPrefix').length, 1);

  const self = await env.trigger(updateEvent(PAGE_ID, 2, { selfGenerated: true }));
  assert.deepEqual([self.outcome, self.reason], ['ignored', 'self']);
  assert.equal(env.confluence.calls.length, confluenceCalls);
  assert.ok(env.kv.calls.length > storageCalls); // sanity: the fake store was in use
});

test('Check now finds a change when the event never arrived', async () => {
  const env = setup();
  await pinIssue(env, ISSUES[1]);
  env.confluence.addVersion(PAGE_ID, 2, REAL_EDIT); // no event delivered
  const result = await checkIssueNow('10002', { pinRepo: env.pinRepo, confluence: env.confluence, clock: env.clock, log: () => {} });
  assert.deepEqual(result, { outcome: 'checked', version: 2 });
  assert.equal((await panel(env, ISSUES[1])).pin.state, 'changed');
});

test('the panel never carries a hash, and titles are hidden without page access', async () => {
  const env = setup();
  await pinIssue(env, ISSUES[1]);
  env.confluence.addVersion(PAGE_ID, 2, REAL_EDIT);
  await env.trigger(updateEvent(PAGE_ID, 2));

  const visible = await panel(env, ISSUES[1]);
  assert.doesNotMatch(JSON.stringify(visible), /[0-9a-f]{64}/, 'no 64-hex hash in a PanelState');
  assert.equal(visible.page.access, 'ok');
  assert.equal(visible.pin.sections[0].label, 'Checkout > Refunds');

  env.confluence.setResult(PAGE_ID, { ok: false, reason: 'not-found', status: 404, retryAfterSeconds: null });
  const hidden = await panel(env, ISSUES[1]);
  assert.equal(hidden.page.access, 'none');
  assert.equal(hidden.pin.state, 'changed', 'the flag stays visible');
  assert.equal(hidden.pin.sections[0].label, 'Section 1');
  assert.doesNotMatch(JSON.stringify(hidden), /Refunds|Checkout/);
});

test('logs carry ids and counts only, never a heading or a title', async () => {
  const env = setup();
  for (const issue of ISSUES) await pinIssue(env, issue);
  env.confluence.addVersion(PAGE_ID, 2, REAL_EDIT);
  await env.trigger(updateEvent(PAGE_ID, 2));
  assert.ok(env.lines.length > 0);
  for (const line of env.lines) {
    assert.match(line, /^\[specpin\] /);
    assert.doesNotMatch(line, /Refunds|Checkout|Requirements|Payment methods|SPEC-/);
  }
});

test('unpin removes every key, and a late check then finds no pin', async () => {
  const env = setup();
  await pinIssue(env, ISSUES[0]);
  env.confluence.addVersion(PAGE_ID, 2, REAL_EDIT);
  await env.trigger(updateEvent(PAGE_ID, 2));
  const view = await env.pinRepo.getView('10001');
  const state = await unpin(env.ctxFor(ISSUES[0]), env.panelDeps);
  assert.equal(state.pin, null);
  assert.deepEqual(env.kv.dump(), {});
  const late = { ...view, lastCheckedVersion: 5 };
  assert.equal(await env.pinRepo.saveCheck({
    schemaVersion: 1, issueId: late.issueId, pageId: late.pageId, pinnedAt: late.pinnedAt, lastCheckedVersion: 5,
    checkedAt: late.pinnedAt, sections: [], lastError: null,
  }), 'gone');
  assert.deepEqual(env.kv.dump(), {}, 'no orphan check is written');
});
