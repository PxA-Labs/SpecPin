// Unit tests for src/frontend/shared/view-model.js (stage-3 contract 16.1 and 17.3).
// The UI Kit screens cannot be unit-tested, so every decision they make lives in
// view-model.js and is checked here.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  verdictLozenge,
  stateBanner,
  noteText,
  stalenessText,
  lastErrorText,
  toggleIndex,
  isOtherSite,
  issueUrl,
  errorText,
  issueStateLozenge,
  summaryHeading,
  flaggedSectionsText,
  pluralise,
} from '../../../src/frontend/shared/view-model.js';

const SITE = 'https://example.atlassian.net';

// ---------- verdictLozenge: the table in 16.1 ----------

test('16.1 verdictLozenge: unchanged is a green, quiet lozenge', () => {
  assert.deepEqual(verdictLozenge({ verdict: 'unchanged', flagged: false, acknowledged: false }), {
    text: 'Unchanged',
    appearance: 'success',
    isBold: false,
  });
});

test('16.1 verdictLozenge: renamed and moved use the "moved" appearance, not bold', () => {
  assert.deepEqual(verdictLozenge({ verdict: 'renamed', flagged: false, acknowledged: false }), {
    text: 'Renamed',
    appearance: 'moved',
    isBold: false,
  });
  assert.deepEqual(verdictLozenge({ verdict: 'moved', flagged: false, acknowledged: false }), {
    text: 'Moved',
    appearance: 'moved',
    isBold: false,
  });
});

test('16.1 verdictLozenge: an unacknowledged change or removal is red and bold', () => {
  assert.deepEqual(verdictLozenge({ verdict: 'changed', flagged: true, acknowledged: false }), {
    text: 'Changed',
    appearance: 'removed',
    isBold: true,
  });
  assert.deepEqual(verdictLozenge({ verdict: 'removed', flagged: true, acknowledged: false }), {
    text: 'Removed',
    appearance: 'removed',
    isBold: true,
  });
});

test('16.1 verdictLozenge: an acknowledged change or removal goes grey and says so', () => {
  assert.deepEqual(verdictLozenge({ verdict: 'changed', flagged: true, acknowledged: true }), {
    text: 'Changed (acknowledged)',
    appearance: 'default',
    isBold: false,
  });
  assert.deepEqual(verdictLozenge({ verdict: 'removed', flagged: true, acknowledged: true }), {
    text: 'Removed (acknowledged)',
    appearance: 'default',
    isBold: false,
  });
});

test('16.1 verdictLozenge: an unknown verdict degrades to a neutral lozenge', () => {
  const result = verdictLozenge({ verdict: 'surprise', flagged: false, acknowledged: false });
  assert.equal(result.appearance, 'default');
  assert.equal(result.isBold, false);
  assert.equal(typeof result.text, 'string');
});

// ---------- stateBanner ----------

test('16.1 stateBanner: one row per pin state', () => {
  const current = stateBanner({ state: 'current' });
  assert.equal(current.appearance, 'success');
  assert.equal(current.title, 'Pinned sections are unchanged');

  const changed = stateBanner({ state: 'changed' });
  assert.equal(changed.appearance, 'error');
  assert.equal(changed.title, 'A pinned section changed');

  const acknowledged = stateBanner({ state: 'acknowledged' });
  assert.equal(acknowledged.appearance, 'information');
  assert.equal(acknowledged.title, 'Change acknowledged');

  for (const banner of [current, changed, acknowledged]) {
    assert.equal(typeof banner.text, 'string');
    assert.ok(banner.text.length > 0);
  }
});

test('16.1 stateBanner: an unknown state still gives a usable banner', () => {
  const banner = stateBanner({ state: 'weird' });
  assert.equal(banner.appearance, 'information');
  assert.ok(banner.title.length > 0);
});

// ---------- noteText ----------

test('16.1 noteText: null note gives null', () => {
  assert.equal(noteText(null), null);
  assert.equal(noteText(undefined), null);
});

test('16.1 noteText: renamed and moved with a name', () => {
  assert.equal(noteText({ kind: 'renamed', to: 'New title' }), 'Section renamed to New title');
  assert.equal(noteText({ kind: 'moved', to: 'A > B' }), 'Section moved to A > B');
});

test('16.1 noteText: without a name (titles hidden) it carries no title', () => {
  assert.equal(noteText({ kind: 'renamed', to: null }), 'Section renamed');
  assert.equal(noteText({ kind: 'moved', to: null }), 'Section moved');
});

// ---------- stalenessText ----------

test('16.2 stalenessText: shown only when the page is ahead of the last check', () => {
  const text = stalenessText({ currentVersion: 5 }, { lastCheckedVersion: 3 });
  assert.equal(
    text,
    'The page is at version 5. SpecPin last checked version 3. Page events can take up to 3 minutes.'
  );
});

test('16.2 stalenessText: null when equal, behind, unknown or missing', () => {
  assert.equal(stalenessText({ currentVersion: 3 }, { lastCheckedVersion: 3 }), null);
  assert.equal(stalenessText({ currentVersion: 2 }, { lastCheckedVersion: 3 }), null);
  assert.equal(stalenessText({ currentVersion: null }, { lastCheckedVersion: 3 }), null);
  assert.equal(stalenessText(null, { lastCheckedVersion: 3 }), null);
  assert.equal(stalenessText({ currentVersion: 4 }, null), null);
});

// ---------- lastErrorText ----------

test('16.2 lastErrorText: names the version and carries no page text', () => {
  const text = lastErrorText({ code: 'PAGE_NOT_ACCESSIBLE', version: 7 });
  assert.match(text, /version 7/);
  assert.match(text, /may be out of date/);
});

test('16.2 lastErrorText: null when there is no error', () => {
  assert.equal(lastErrorText(null), null);
  assert.equal(lastErrorText(undefined), null);
});

// ---------- toggleIndex ----------

test('16.2 toggleIndex: adds an index and keeps the list sorted', () => {
  assert.deepEqual(toggleIndex([4, 1], 2, 20), { selected: [1, 2, 4], limitReached: false });
});

test('16.2 toggleIndex: removes an index that is already selected', () => {
  assert.deepEqual(toggleIndex([1, 2, 4], 2, 20), { selected: [1, 4], limitReached: false });
});

test('16.2 toggleIndex: at the limit, adding is refused and limitReached is true', () => {
  assert.deepEqual(toggleIndex([0, 1], 5, 2), { selected: [0, 1], limitReached: true });
});

test('16.2 toggleIndex: filling the list exactly reports the limit as reached', () => {
  assert.deepEqual(toggleIndex([0], 1, 2), { selected: [0, 1], limitReached: true });
});

test('16.2 toggleIndex: removing at the limit is always allowed', () => {
  assert.deepEqual(toggleIndex([0, 1], 1, 2), { selected: [0], limitReached: false });
});

test('16.2 toggleIndex: never changes its argument', () => {
  const input = [3];
  toggleIndex(input, 1, 20);
  assert.deepEqual(input, [3]);
});

// ---------- isOtherSite ----------

test('16.2 isOtherSite: a bare id is never another site', () => {
  assert.equal(isOtherSite('12345', SITE), false);
});

test('16.2 isOtherSite: same host is fine, another host is flagged', () => {
  assert.equal(isOtherSite(`${SITE}/wiki/spaces/X/pages/12345/T`, SITE), false);
  assert.equal(isOtherSite('https://other.atlassian.net/wiki/spaces/X/pages/12345/T', SITE), true);
});

test('16.2 isOtherSite: surrounding spaces and host case are ignored', () => {
  assert.equal(isOtherSite(`  HTTPS://EXAMPLE.ATLASSIAN.NET/wiki/x  `, SITE), false);
});

test('16.2 isOtherSite: plain words and empty input are not a URL, so not flagged', () => {
  assert.equal(isOtherSite('hello world', SITE), false);
  assert.equal(isOtherSite('', SITE), false);
});

test('16.2 isOtherSite: siteUrl is undefined while the context loads, so no error yet', () => {
  assert.equal(isOtherSite('https://other.atlassian.net/wiki/x', undefined), false);
});

test('16.2 isOtherSite: non-http schemes are left to the server to reject', () => {
  assert.equal(isOtherSite('ftp://other.example/x', SITE), false);
});

// ---------- issueUrl ----------

test('16.3 issueUrl: siteUrl/browse/KEY', () => {
  assert.equal(issueUrl(SITE, 'ABC-12'), 'https://example.atlassian.net/browse/ABC-12');
});

test('16.3 issueUrl: a trailing slash on siteUrl does not double up', () => {
  assert.equal(issueUrl(`${SITE}/`, 'ABC-12'), 'https://example.atlassian.net/browse/ABC-12');
});

test('16.3 issueUrl: without a siteUrl it falls back to a relative path', () => {
  assert.equal(issueUrl(undefined, 'ABC-12'), '/browse/ABC-12');
});

// ---------- errorText ----------

test('16.1 errorText: the message when there is one, a default sentence otherwise', () => {
  assert.equal(errorText({ code: 'X', message: 'Nope.' }), 'Nope.');
  assert.equal(errorText({ code: 'X' }), 'Something went wrong. Try again.');
  assert.equal(errorText(null), 'Something went wrong. Try again.');
  assert.equal(errorText({ code: 'X', message: '   ' }), 'Something went wrong. Try again.');
});

// ---------- helpers for the byline and the overview ----------

test('16.3 issueStateLozenge: one row per state', () => {
  assert.deepEqual(issueStateLozenge('changed'), { text: 'Changed', appearance: 'removed', isBold: true });
  assert.deepEqual(issueStateLozenge('acknowledged'), {
    text: 'Acknowledged',
    appearance: 'default',
    isBold: false,
  });
  assert.deepEqual(issueStateLozenge('current'), { text: 'Unchanged', appearance: 'success', isBold: false });
});

test('16.3 pluralise: singular for one, plural otherwise', () => {
  assert.equal(pluralise(1, 'issue'), '1 issue');
  assert.equal(pluralise(0, 'issue'), '0 issues');
  assert.equal(pluralise(3, 'issue'), '3 issues');
});

test('16.3 summaryHeading: "n issues pinned, m flagged"', () => {
  assert.equal(summaryHeading({ pinned: 3, flagged: 1 }), '3 issues pinned, 1 flagged');
  assert.equal(summaryHeading({ pinned: 1, flagged: 0 }), '1 issue pinned, 0 flagged');
});

test('16.3 flaggedSectionsText: joins labels with a comma', () => {
  assert.equal(flaggedSectionsText(['A', 'B > C']), 'Changed: A, B > C');
  assert.equal(flaggedSectionsText([]), null);
  assert.equal(flaggedSectionsText(undefined), null);
});

test('16.1 stateBanner: never green when the page cannot be read, a check failed, or the page is newer', () => {
  const ok = { access: 'ok', currentVersion: 2 };
  assert.equal(stateBanner({ state: 'current', lastCheckedVersion: 2 }, ok).appearance, 'success');
  const gone = stateBanner({ state: 'current', lastCheckedVersion: 2 }, { access: 'none', currentVersion: null });
  assert.equal(gone.appearance, 'warning');
  assert.match(gone.text, /deleted or restricted/);
  assert.equal(stateBanner({ state: 'current', lastCheckedVersion: 2 }, { access: 'unknown', currentVersion: null }).appearance, 'warning');
  assert.equal(stateBanner({ state: 'current', lastCheckedVersion: 2, lastError: { code: 'X', version: 3 } }, ok).appearance, 'warning');
  assert.equal(stateBanner({ state: 'current', lastCheckedVersion: 2 }, { access: 'ok', currentVersion: 3 }).appearance, 'warning');
  // A real flag stays red even when the page is unreadable.
  assert.equal(stateBanner({ state: 'changed', lastCheckedVersion: 2 }, { access: 'none' }).appearance, 'error');
});
