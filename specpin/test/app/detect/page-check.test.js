import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handlePageUpdated, checkIssueNow } from '../../../src/core/page-check.js';
import { createPinRepo } from '../../../src/core/pin-store.js';
import { buildPinRecord } from '../../../src/core/pin-model.js';
import { createFakeKv } from '../pins/fakes.js';
import { makeDeps, makeEvent, viewsFromCase, readCase, makeView, createFakeClock } from './fakes.js';

const CASE = '01-edit-sentence-in-pinned-section';

/** Deps for an acceptance case: three pins on page 98765, version 2 = the case's `after` document. */
function caseDeps(caseName = CASE, extra = {}) {
  const before = readCase(caseName, 'before.adf.json');
  const after = readCase(caseName, 'after.adf.json');
  return makeDeps({
    views: viewsFromCase(caseName),
    pages: { 98765: { title: 'T', url: 'https://x/wiki/p', versions: { 1: before, 2: after } } },
    ...extra,
  });
}

// ---------- early exits ----------

test('self-generated event is ignored with no storage or REST call', async () => {
  const deps = caseDeps();
  const s = await handlePageUpdated(makeEvent('98765', 2, { selfGenerated: true }), deps);
  assert.equal(s.outcome, 'ignored');
  assert.equal(s.reason, 'self');
  assert.equal(deps.pinRepo.calls.length, 0);
  assert.equal(deps.confluence.calls.length, 0);
});

for (const [name, event] of [
  ['no content', {}],
  ['non-digit page id', makeEvent('12/../3', 2)],
  ['zero page id', makeEvent('0', 2)],
  ['version 0', makeEvent('98765', 0)],
  ['fractional version', makeEvent('98765', 1.5)],
  ['string version', makeEvent('98765', '2')],
  ['null event', null],
]) {
  test(`bad event (${name}) is ignored as bad-event`, async () => {
    const deps = caseDeps();
    const s = await handlePageUpdated(event, deps);
    assert.equal(s.outcome, 'ignored');
    assert.equal(s.reason, 'bad-event');
    assert.equal(deps.confluence.calls.length, 0);
  });
}

test('numeric content.id is accepted (String() applied)', async () => {
  const deps = caseDeps();
  const s = await handlePageUpdated(makeEvent(98765, 2), deps);
  assert.equal(s.outcome, 'checked');
});

test('page with no pins: exactly one storage listing, zero Confluence calls, nothing logged', async () => {
  const deps = caseDeps();
  const s = await handlePageUpdated(makeEvent('55555', 2), deps);
  assert.equal(s.outcome, 'no-pins');
  assert.deepEqual(deps.pinRepo.calls, [{ method: 'listViewsForPage', pageId: '55555' }]);
  assert.equal(deps.confluence.calls.length, 0);
  assert.equal(deps.logLines.length, 0);
});

test('duplicate event and out-of-order event make zero Confluence calls', async () => {
  const deps = caseDeps();
  assert.equal((await handlePageUpdated(makeEvent('98765', 2), deps)).outcome, 'checked');
  assert.equal(deps.confluence.calls.length, 1);
  const dup = await handlePageUpdated(makeEvent('98765', 2), deps);
  assert.equal(dup.outcome, 'up-to-date');
  assert.equal(dup.skipped, 3);
  const old = await handlePageUpdated(makeEvent('98765', 1), deps);
  assert.equal(old.outcome, 'up-to-date');
  assert.equal(deps.confluence.calls.length, 1);
});

test('a pin with another normaliser version is skipped and not fetched for', async () => {
  const views = viewsFromCase(CASE);
  views.forEach((v) => { v.needsRepin = true; });
  const deps = caseDeps();
  deps.pinRepo.views = views;
  const s = await handlePageUpdated(makeEvent('98765', 2), deps);
  assert.equal(s.outcome, 'up-to-date');
  assert.equal(s.skipped, 3);
  assert.equal(deps.confluence.calls.length, 0);
});

// ---------- the happy path and the acceptance cases ----------

test('one fetch for three pins, for the latest page (the event is only a hint)', async () => {
  const deps = caseDeps();
  const s = await handlePageUpdated(makeEvent('98765', 2), deps);
  assert.deepEqual(deps.confluence.calls, [{ pageId: '98765', version: undefined, withBody: true }]);
  assert.equal(s.pins, 3);
  assert.equal(s.checked, 3);
  assert.equal(s.flagged, 1);
  assert.equal(s.outcome, 'checked');
});

/** Run a case through the handler and return { SPEC-n: saved check section }. */
async function runCase(caseName) {
  const deps = caseDeps(caseName);
  const summary = await handlePageUpdated(makeEvent('98765', 2), deps);
  const byKey = {};
  for (const check of deps.pinRepo.savedChecks) {
    const view = deps.pinRepo.views.find((v) => v.issueId === check.issueId);
    byKey[view.issueKey] = { check, section: check.sections[0], view };
  }
  return { summary, byKey, deps };
}

test('case 01: only SPEC-2 changes, with new hash and sinceVersion 2', async () => {
  const { summary, byKey } = await runCase('01-edit-sentence-in-pinned-section');
  assert.equal(summary.flagged, 1);
  assert.equal(byKey['SPEC-2'].section.verdict, 'changed');
  assert.notEqual(byKey['SPEC-2'].section.currentHash, null);
  assert.notEqual(byKey['SPEC-2'].section.currentHash, byKey['SPEC-2'].view.sections[0].hash);
  assert.equal(byKey['SPEC-2'].section.sinceVersion, 2);
  assert.equal(byKey['SPEC-1'].section.verdict, 'unchanged');
  assert.equal(byKey['SPEC-1'].section.sinceVersion, 1);
  assert.equal(byKey['SPEC-3'].section.verdict, 'unchanged');
  assert.equal(byKey['SPEC-2'].view.state, 'changed');
});

test('case 06: rename gives the new path and no flag', async () => {
  const { summary, byKey } = await runCase('06-rename-pinned-heading');
  assert.equal(summary.flagged, 0);
  assert.equal(byKey['SPEC-2'].section.verdict, 'renamed');
  assert.deepEqual(byKey['SPEC-2'].section.path, ['Checkout', 'Refunds and returns']);
  assert.equal(byKey['SPEC-2'].section.currentHash, byKey['SPEC-2'].view.sections[0].hash);
  assert.equal(byKey['SPEC-2'].section.sinceVersion, 2);
});

test('case 07: move gives the new path and no flag', async () => {
  const { summary, byKey } = await runCase('07-move-section-under-another-heading');
  assert.equal(summary.flagged, 0);
  assert.equal(byKey['SPEC-2'].section.verdict, 'moved');
  assert.deepEqual(byKey['SPEC-2'].section.path, ['Rollout plan', 'Refunds']);
});

test('case 08: removal keeps the old path, null hash, and flags', async () => {
  const { summary, byKey } = await runCase('08-delete-pinned-section');
  assert.equal(summary.flagged, 1);
  assert.equal(byKey['SPEC-2'].section.verdict, 'removed');
  assert.deepEqual(byKey['SPEC-2'].section.path, ['Checkout', 'Refunds']);
  assert.equal(byKey['SPEC-2'].section.currentHash, null);
  assert.equal(byKey['SPEC-2'].section.sinceVersion, 2);
});

test('revert: v2 changed, v3 restored. sinceVersion moves and verdict returns to unchanged', async () => {
  const deps = caseDeps();
  await handlePageUpdated(makeEvent('98765', 2), deps);
  deps.confluence.addVersion('98765', 3, readCase(CASE, 'before.adf.json'));
  const s3 = await handlePageUpdated(makeEvent('98765', 3), deps);
  assert.equal(s3.flagged, 0);
  const refunds = deps.pinRepo.views.find((v) => v.issueKey === 'SPEC-2');
  assert.equal(refunds.sections[0].verdict, 'unchanged');
  assert.equal(refunds.sections[0].sinceVersion, 3);
  assert.equal(refunds.lastCheckedVersion, 3);
  assert.equal(refunds.state, 'current');
});

// ---------- failures (11.4) ----------

test('page not-found: every due view gets PAGE_NOT_READABLE, outcome page-unreadable, no retry', async () => {
  const deps = caseDeps();
  deps.confluence.setResult('98765', { ok: false, reason: 'not-found', status: 404, retryAfterSeconds: null });
  const s = await handlePageUpdated(makeEvent('98765', 2), deps);
  assert.equal(s.outcome, 'page-unreadable');
  assert.equal(deps.pinRepo.savedChecks.length, 3);
  for (const c of deps.pinRepo.savedChecks) {
    assert.equal(c.lastError.code, 'PAGE_NOT_READABLE');
    assert.equal(c.lastError.version, 2);
    assert.equal(c.lastCheckedVersion, 1);
  }
});

test('page bad-body: PAGE_BODY_INVALID', async () => {
  const deps = caseDeps();
  deps.confluence.setResult('98765', { ok: false, reason: 'bad-body', status: 200, retryAfterSeconds: null });
  const s = await handlePageUpdated(makeEvent('98765', 2), deps);
  assert.equal(s.outcome, 'page-unreadable');
  assert.equal(deps.pinRepo.savedChecks[0].lastError.code, 'PAGE_BODY_INVALID');
});

test('rate-limited: writes nothing, retry with Retry-After; default 60; capped at 900', async () => {
  const deps = caseDeps();
  deps.confluence.setResult('98765', { ok: false, reason: 'rate-limited', status: 429, retryAfterSeconds: 17 });
  let s = await handlePageUpdated(makeEvent('98765', 2), deps);
  assert.deepEqual([s.outcome, s.reason, s.retryAfterSeconds], ['retry', 'confluence', 17]);
  deps.confluence.setResult('98765', { ok: false, reason: 'error', status: 500, retryAfterSeconds: null });
  s = await handlePageUpdated(makeEvent('98765', 2), deps);
  assert.equal(s.retryAfterSeconds, 60);
  deps.confluence.setResult('98765', { ok: false, reason: 'rate-limited', status: 429, retryAfterSeconds: 99999 });
  s = await handlePageUpdated(makeEvent('98765', 2), deps);
  assert.equal(s.retryAfterSeconds, 900);
  assert.equal(deps.pinRepo.savedChecks.length, 0);
});

test('retryCount >= 4: PAGE_FETCH_FAILED saved, no further retry', async () => {
  const deps = caseDeps();
  deps.confluence.setResult('98765', { ok: false, reason: 'error', status: 500, retryAfterSeconds: null });
  const s3 = await handlePageUpdated(makeEvent('98765', 2, { retryContext: { retryCount: 3 } }), deps);
  assert.equal(s3.outcome, 'retry');
  const s4 = await handlePageUpdated(makeEvent('98765', 2, { retryContext: { retryCount: 4 } }), deps);
  assert.equal(s4.outcome, 'page-unreadable');
  assert.equal(deps.pinRepo.savedChecks.length, 3);
  assert.equal(deps.pinRepo.savedChecks[0].lastError.code, 'PAGE_FETCH_FAILED');
});

test('engine throw for one pin does not stop the others', async () => {
  const deps = caseDeps();
  // With no baseline hash and no beforeDoc the engine throws for this pin only.
  deps.pinRepo.views[0].sections[0].hash = undefined;
  const s = await handlePageUpdated(makeEvent('98765', 2), deps);
  assert.equal(s.failed, 1);
  assert.equal(s.checked, 2);
  assert.equal(s.outcome, 'checked');
  const errorCheck = deps.pinRepo.savedChecks.find((c) => c.lastError);
  assert.equal(errorCheck.lastError.code, 'ENGINE_ERROR');
  assert.equal(errorCheck.issueId, deps.pinRepo.views[0].issueId);
});

test('storage failure: retry, and the second run redoes only the failed pin', async () => {
  const deps = caseDeps();
  deps.pinRepo.failNextSave(); // the first save fails
  const first = await handlePageUpdated(makeEvent('98765', 2), deps);
  assert.deepEqual([first.outcome, first.reason, first.retryAfterSeconds], ['retry', 'storage', 60]);
  assert.equal(first.checked, 2);
  assert.equal(first.failed, 1);
  const second = await handlePageUpdated(makeEvent('98765', 2), deps);
  assert.equal(second.outcome, 'checked');
  assert.equal(second.checked, 1);
  assert.equal(second.skipped, 2);
  assert.equal(deps.pinRepo.views.every((v) => v.lastCheckedVersion === 2), true);
});

test('time budget: under 4000 ms left stops the loop with retry in 5 s', async () => {
  const left = [10000, 3999];
  const deps = caseDeps(CASE, { remainingMs: () => left.shift() ?? 0 });
  const s = await handlePageUpdated(makeEvent('98765', 2), deps);
  assert.deepEqual([s.outcome, s.reason, s.retryAfterSeconds], ['retry', 'time-budget', 5]);
  assert.equal(s.checked, 1);
  assert.equal(deps.pinRepo.views.filter((v) => v.lastCheckedVersion === 1).length, 2); // still due
});

test('a check that arrives for a re-pinned baseline is dropped as gone (counted skipped)', async () => {
  const deps = caseDeps();
  const originalSave = deps.pinRepo.saveCheck;
  deps.pinRepo.saveCheck = async (check) => {
    deps.pinRepo.views.forEach((v) => { v.pinnedAt = '2026-12-17T00:00:00.000Z'; }); // user re-pins mid-run
    return originalSave(check);
  };
  const s = await handlePageUpdated(makeEvent('98765', 2), deps);
  assert.equal(s.checked, 0);
  assert.equal(s.skipped, 3);
});

test('an unexpected error is returned as retry/internal-error and never thrown; no page text is logged', async () => {
  const deps = caseDeps();
  deps.pinRepo.listViewsForPage = async () => { throw new TypeError('boom with page text: Refunds'); };
  const s = await handlePageUpdated(makeEvent('98765', 2), deps);
  assert.deepEqual([s.outcome, s.reason, s.retryAfterSeconds], ['retry', 'internal-error', 60]);
  assert.match(deps.logLines[0], /^\[specpin\] page-check-error \{"name":"TypeError"\}$/);
  assert.ok(!deps.logLines.join('\n').includes('Refunds'));
});

// ---------- transient failures must never be a silent miss ----------

/** An error shaped like the Forge proxy error: a name with an underscore. */
const proxyError = () => Object.assign(new Error('proxy says: Refunds'), { name: 'PROXY_ERR' });

test('listing throws (KVS 429): retry, and the error name keeps its underscore in the log', async () => {
  const deps = caseDeps();
  deps.pinRepo.listViewsForPage = async () => { throw proxyError(); };
  const s = await handlePageUpdated(makeEvent('98765', 2), deps);
  assert.deepEqual([s.outcome, s.reason], ['retry', 'internal-error']);
  assert.match(deps.logLines[0], /"name":"PROXY_ERR"/);
});

test('one pin read throws inside the real repo listing: retry', async () => {
  const kv = createFakeKv();
  const repo = createPinRepo(kv);
  const [view] = viewsFromCase(CASE);
  await repo.savePin(buildPinRecord({
    issueId: view.issueId, issueKey: view.issueKey, pageId: '98765', pageVersion: 1, accountId: 'a',
    nowIso: '2026-12-16T09:00:00.000Z', sections: [{ path: view.sections[0].path, occurrence: 1, hash: view.sections[0].hash }],
  }));
  const deps = caseDeps();
  deps.pinRepo = repo;
  let reads = 0;
  const realGet = kv.get;
  kv.get = async (key) => { if (key.startsWith('pin:') && (reads += 1) === 1) throw proxyError(); return realGet(key); };
  const s = await handlePageUpdated(makeEvent('98765', 2), deps);
  assert.deepEqual([s.outcome, s.reason], ['retry', 'internal-error']);
});

test('getPage throws: retry, nothing saved', async () => {
  const deps = caseDeps();
  deps.confluence.getPage = async () => { throw proxyError(); };
  const s = await handlePageUpdated(makeEvent('98765', 2), deps);
  assert.deepEqual([s.outcome, s.reason, s.retryAfterSeconds], ['retry', 'internal-error', 60]);
  assert.equal(deps.pinRepo.savedChecks.length, 0);
});

test('getPage throws and the platform has no retries left: PAGE_FETCH_FAILED is saved for the due views', async () => {
  const deps = caseDeps();
  deps.confluence.getPage = async () => { throw proxyError(); };
  const s = await handlePageUpdated(makeEvent('98765', 2, { retryContext: { retryCount: 4 } }), deps);
  assert.deepEqual([s.outcome, s.reason], ['page-unreadable', 'PAGE_FETCH_FAILED']);
  assert.equal(deps.pinRepo.savedChecks.length, 3);
  assert.equal(deps.pinRepo.savedChecks[0].lastError.code, 'PAGE_FETCH_FAILED');
});

test('listing throws on the last retry: the listing is tried once more to leave the warning', async () => {
  const deps = caseDeps();
  const list = deps.pinRepo.listViewsForPage;
  let n = 0;
  deps.pinRepo.listViewsForPage = async (id) => { if ((n += 1) === 1) throw proxyError(); return list(id); };
  const s = await handlePageUpdated(makeEvent('98765', 2, { retryContext: { retryCount: 4 } }), deps);
  assert.equal(s.outcome, 'page-unreadable');
  assert.equal(deps.pinRepo.savedChecks.length, 3);
});

test('saving the error check fails (page not readable): retry, so the warning is not lost', async () => {
  const deps = caseDeps();
  deps.confluence.setResult('98765', { ok: false, reason: 'not-found', status: 404, retryAfterSeconds: null });
  deps.pinRepo.failNextSave();
  const s = await handlePageUpdated(makeEvent('98765', 2), deps);
  assert.deepEqual([s.outcome, s.reason, s.retryAfterSeconds], ['retry', 'storage', 60]);
  assert.equal(s.failed, 1);
});

test('saving the ENGINE_ERROR check fails: retry', async () => {
  const deps = caseDeps();
  deps.pinRepo.views[0].sections[0].hash = undefined; // makes the engine throw for this pin
  const save = deps.pinRepo.saveCheck;
  deps.pinRepo.saveCheck = async (check) => { if (check.lastError) throw new Error('kv down'); return save(check); };
  const s = await handlePageUpdated(makeEvent('98765', 2), deps);
  assert.deepEqual([s.outcome, s.reason], ['retry', 'storage']);
});

// ---------- concurrency: the event is a hint, the latest page is the truth ----------

test('a late event for v2 still finds the change in v3 (v3 event lost)', async () => {
  const deps = caseDeps();
  deps.confluence.addVersion('98765', 3, readCase(CASE, 'after.adf.json'));
  const s = await handlePageUpdated(makeEvent('98765', 2), deps);
  assert.equal(s.version, 3);
  assert.equal(deps.pinRepo.views.every((v) => v.lastCheckedVersion === 3), true);
  assert.equal(deps.pinRepo.views.filter((v) => v.state === 'changed').length, 1);
});

test('page older than the event: checks what it can, then asks for a retry, never up-to-date', async () => {
  const deps = caseDeps();
  // Event says v3 exists, Confluence only serves v2.
  const s = await handlePageUpdated(makeEvent('98765', 3), deps);
  assert.deepEqual([s.outcome, s.reason, s.retryAfterSeconds], ['retry', 'page-behind-event', 30]);
  assert.equal(s.checked, 3);
  assert.equal(deps.pinRepo.views.every((v) => v.lastCheckedVersion === 2 && v.lastError === null), true);
});

test('page older than the event and pins already at the page version: still a retry', async () => {
  const deps = caseDeps();
  for (const v of deps.pinRepo.views) v.lastCheckedVersion = 2;
  const s = await handlePageUpdated(makeEvent('98765', 3), deps);
  assert.deepEqual([s.outcome, s.reason], ['retry', 'page-behind-event']);
});

test('page older than the event on the last retry: PAGE_FETCH_FAILED saved without losing the v2 check', async () => {
  const deps = caseDeps();
  const s = await handlePageUpdated(makeEvent('98765', 3, { retryContext: { retryCount: 4 } }), deps);
  assert.deepEqual([s.outcome, s.reason], ['page-unreadable', 'PAGE_FETCH_FAILED']);
  for (const v of deps.pinRepo.views) {
    assert.equal(v.lastCheckedVersion, 2);
    assert.deepEqual([v.lastError.code, v.lastError.version], ['PAGE_FETCH_FAILED', 3]);
  }
  assert.equal(deps.pinRepo.views.filter((v) => v.state === 'changed').length, 1);
});

test('events for v2 and v3 at once: the older handler cannot leave an older answer behind', async () => {
  const deps = caseDeps();
  deps.confluence.addVersion('98765', 3, readCase(CASE, 'after.adf.json'));
  // Handler A (event v2) pauses just before its first write. Handler B (event v3) runs to the end.
  const save = deps.pinRepo.saveCheck;
  let release;
  const gate = new Promise((r) => { release = r; });
  let paused = null;
  const atGate = new Promise((r) => { paused = r; });
  let first = true;
  deps.pinRepo.saveCheck = async (check) => {
    if (first) { first = false; paused(); await gate; }
    return save(check);
  };
  const a = handlePageUpdated(makeEvent('98765', 2), deps);
  await atGate;
  await handlePageUpdated(makeEvent('98765', 3), deps);
  release();
  await a;
  assert.equal(deps.pinRepo.views.every((v) => v.lastCheckedVersion === 3), true);
  assert.equal(deps.pinRepo.views.filter((v) => v.state === 'changed').length, 1);
});

test('a throwing logger does not break the check', async () => {
  const deps = caseDeps(CASE, { log: () => { throw new Error('log down'); } });
  const s = await handlePageUpdated(makeEvent('98765', 2), deps);
  assert.equal(s.outcome, 'checked');
});

// ---------- logging ----------

test('summary line has the documented shape', async () => {
  const deps = caseDeps();
  await handlePageUpdated(makeEvent('98765', 2), deps);
  assert.equal(deps.logLines.length, 1);
  assert.equal(
    deps.logLines[0],
    '[specpin] page-check {"outcome":"checked","pageId":"98765","version":2,"pins":3,"checked":3,"flagged":1,"skipped":0,"failed":0,"trigger":"edit_page"}'
  );
});

test('devDiagnostics logs the inventory line only when true', async () => {
  const off = caseDeps();
  await handlePageUpdated(makeEvent('98765', 2), off);
  assert.ok(!off.logLines.some((l) => l.includes('adf-inventory')));
  const on = caseDeps(CASE, { devDiagnostics: true });
  await handlePageUpdated(makeEvent('98765', 2), on);
  assert.equal(on.logLines.filter((l) => l.startsWith('[specpin] adf-inventory ')).length, 1);
});

test('log safety: no line across all cases contains a heading, title or sentence from a page', async () => {
  const forbidden = ['Refunds', 'Payment methods', 'Checkout', 'Requirements', 'Checkout specification', 'within 14 days', 'SPEC-'];
  for (const name of ['01-edit-sentence-in-pinned-section', '06-rename-pinned-heading', '07-move-section-under-another-heading', '08-delete-pinned-section']) {
    const deps = caseDeps(name, { devDiagnostics: true });
    await handlePageUpdated(makeEvent('98765', 2, { updateTrigger: 'Refunds and returns edit' }), deps);
    deps.confluence.setResult('98765', { ok: false, reason: 'not-found', status: 404, retryAfterSeconds: null });
    deps.pinRepo.views.forEach((v) => { v.lastCheckedVersion = 1; });
    await handlePageUpdated(makeEvent('98765', 3), deps);
    for (const line of deps.logLines) {
      for (const word of forbidden) assert.ok(!line.includes(word), `${name}: line leaks "${word}": ${line.slice(0, 120)}`);
    }
  }
});

// ---------- checkIssueNow ----------

test('checkIssueNow: no pin', async () => {
  const deps = caseDeps();
  assert.deepEqual(await checkIssueNow('999', deps), { outcome: 'no-pin', version: null });
});

test('checkIssueNow: rules-changed when needsRepin', async () => {
  const deps = caseDeps();
  deps.pinRepo.views[0].needsRepin = true;
  assert.equal((await checkIssueNow(deps.pinRepo.views[0].issueId, deps)).outcome, 'rules-changed');
  assert.equal(deps.confluence.calls.length, 0);
});

test('checkIssueNow: checks the current version (no version asked) and saves', async () => {
  const deps = caseDeps();
  const id = deps.pinRepo.views[1].issueId; // SPEC-2, Refunds
  const r = await checkIssueNow(id, deps);
  assert.deepEqual(r, { outcome: 'checked', version: 2 });
  assert.deepEqual(deps.confluence.calls, [{ pageId: '98765', version: undefined, withBody: true }]);
  assert.equal(deps.pinRepo.views[1].state, 'changed');
});

test('checkIssueNow: up-to-date, unless an earlier error must be cleared', async () => {
  const deps = caseDeps();
  const id = deps.pinRepo.views[1].issueId;
  await checkIssueNow(id, deps);
  assert.equal((await checkIssueNow(id, deps)).outcome, 'up-to-date');
  deps.pinRepo.views[1].lastError = { code: 'PAGE_NOT_READABLE', version: 2, at: 'x' };
  assert.equal((await checkIssueNow(id, deps)).outcome, 'checked');
  assert.equal(deps.pinRepo.views[1].lastError, null);
});

test('checkIssueNow: maps Confluence failures; writes no error check', async () => {
  const deps = caseDeps();
  const id = deps.pinRepo.views[0].issueId;
  const cases = [['not-found', 'page-not-accessible'], ['bad-body', 'page-unreadable'], ['rate-limited', 'rate-limited'], ['error', 'rate-limited']];
  for (const [reason, outcome] of cases) {
    deps.confluence.setResult('98765', { ok: false, reason, status: 500, retryAfterSeconds: null });
    assert.equal((await checkIssueNow(id, deps)).outcome, outcome);
  }
  assert.equal(deps.pinRepo.savedChecks.length, 0);
});

test('checkIssueNow: engine throw is page-unreadable, storage throw is failed', async () => {
  const deps = caseDeps();
  const id = deps.pinRepo.views[0].issueId;
  deps.pinRepo.views[0].sections[0].hash = undefined;
  assert.equal((await checkIssueNow(id, deps)).outcome, 'page-unreadable');
  deps.pinRepo.views[0].sections[0].hash = 'a'.repeat(64);
  deps.pinRepo.failNextSave();
  assert.equal((await checkIssueNow(id, deps)).outcome, 'failed');
});

test('checkIssueNow: lets a thrown Confluence error (consent) pass through', async () => {
  const deps = caseDeps();
  deps.confluence.getPage = async () => { throw Object.assign(new Error('consent'), { name: 'NEEDS_AUTHENTICATION_ERR' }); };
  await assert.rejects(() => checkIssueNow(deps.pinRepo.views[0].issueId, deps), { name: 'NEEDS_AUTHENTICATION_ERR' });
});

test('clock is read for checkedAt', async () => {
  const deps = caseDeps();
  deps.clock = createFakeClock('2027-01-02T03:04:05.000Z');
  await handlePageUpdated(makeEvent('98765', 2), deps);
  assert.equal(deps.pinRepo.savedChecks[0].checkedAt, '2027-01-02T03:04:05.000Z');
});
