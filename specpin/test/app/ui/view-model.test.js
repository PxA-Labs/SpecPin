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
  PIN_INTRO,
  AGENT,
  visibleActions,
  pageAccessText,
  canOfferSample,
  sampleStepText,
  sampleResultText,
  sampleGuide,
} from '../../../src/frontend/shared/view-model.js';

const SITE = 'https://example.atlassian.net';

// ---------- verdictLozenge: the table in 16.1 ----------

test('16.1 verdictLozenge: unchanged is a green, quiet lozenge', () => {
  assert.deepEqual(verdictLozenge({ verdict: 'unchanged', flagged: false, acknowledged: false }, 'verified'), {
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
  const current = stateBanner({ state: 'current', trust: 'verified' }, { access: 'ok' }, true);
  assert.equal(current.appearance, 'success');
  assert.equal(current.title, 'Pinned sections are unchanged');

  const changed = stateBanner({ state: 'changed' }, { access: 'ok' }, true);
  assert.equal(changed.appearance, 'error');
  assert.equal(changed.title, 'A pinned section changed');

  const acknowledged = stateBanner({ state: 'acknowledged' }, { access: 'ok' }, true);
  assert.equal(acknowledged.appearance, 'information');
  assert.equal(acknowledged.title, 'Change acknowledged');

  for (const banner of [current, changed, acknowledged]) {
    assert.equal(typeof banner.text, 'string');
    assert.ok(banner.text.length > 0);
  }
});

test('16.1 stateBanner: an unknown state still gives a usable banner', () => {
  const banner = stateBanner({ state: 'weird' }, { access: 'ok' }, true);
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


// ---------- stage 4, 11.1: trust, actions, sample texts ----------

const TRUSTS = ['verified', 'page-gone', 'page-unknown', 'rules-changed', 'check-failed', 'page-newer'];
const OK = { access: 'ok' };

const panelOf = (over = {}) => ({
  canEdit: true,
  page: { access: 'ok', url: 'https://x/wiki/p' },
  sample: null,
  pin: { state: 'current', trust: 'verified' },
  ...over,
});

test('11.1 stateBanner: the eleven rows', () => {
  const rows = [
    [{ state: 'changed' }, OK, true, 'error', 'A pinned section changed', /Acknowledge or Re-pin/],
    [{ state: 'changed' }, OK, false, 'error', 'A pinned section changed', /Someone who can edit/],
    [{ state: 'changed' }, { access: 'none' }, true, 'error', 'A pinned section changed', /cannot view the page/],
    [{ state: 'changed' }, { access: 'unknown' }, true, 'error', 'A pinned section changed', /Reload/],
    [{ state: 'acknowledged' }, OK, true, 'information', 'Change acknowledged', /again/],
    [{ state: 'current', trust: 'verified' }, OK, true, 'success', 'Pinned sections are unchanged', /meaning/],
    [{ state: 'current', trust: 'page-gone' }, { access: 'none' }, true, 'warning', 'SpecPin cannot confirm this pin', /trash/],
    [{ state: 'current', trust: 'page-unknown' }, { access: 'unknown' }, true, 'warning', 'SpecPin cannot confirm this pin', /could not reach Confluence/],
    [{ state: 'current', trust: 'rules-changed' }, OK, true, 'warning', 'This pin is no longer checked', /Re-pin/],
    [{ state: 'current', trust: 'check-failed' }, OK, true, 'warning', 'Pinned sections may have changed', /did not finish/],
    [{ state: 'current', trust: 'page-newer' }, OK, true, 'warning', 'Pinned sections may have changed', /newer/],
  ];
  for (const [pin, page, canEdit, appearance, title, text] of rows) {
    const banner = stateBanner(pin, page, canEdit);
    assert.equal(banner.appearance, appearance, JSON.stringify(pin));
    assert.equal(banner.title, title);
    assert.match(banner.text, text);
  }
  // A missing trust counts as not verified.
  assert.equal(stateBanner({ state: 'current' }, OK, true).appearance, 'warning');
});

test('11.1 verdictLozenge: green only with verified trust', () => {
  const section = { verdict: 'unchanged', flagged: false, acknowledged: false };
  assert.equal(verdictLozenge(section, 'verified').appearance, 'success');
  for (const trust of TRUSTS.filter((t) => t !== 'verified').concat([undefined])) {
    assert.deepEqual(verdictLozenge(section, trust), { text: 'Unchanged at last check', appearance: 'default', isBold: false });
  }
  // A real flag is still shown, whatever the trust.
  assert.equal(verdictLozenge({ verdict: 'changed', flagged: true, acknowledged: false }, 'page-gone').text, 'Changed');
});

test('11.1 cross-check: no trust other than verified gives success anywhere', () => {
  const sections = ['unchanged', 'renamed', 'moved', 'surprise'].map((verdict) => ({ verdict, flagged: false, acknowledged: false }));
  for (const trust of TRUSTS.filter((t) => t !== 'verified')) {
    for (const access of ['ok', 'none', 'unknown']) {
      for (const canEdit of [true, false]) {
        assert.notEqual(stateBanner({ state: 'current', trust }, { access }, canEdit).appearance, 'success', `${trust}/${access}`);
        assert.notEqual(stateBanner({ state: 'acknowledged', trust }, { access }, canEdit).appearance, 'success');
      }
    }
    for (const section of sections) assert.notEqual(verdictLozenge(section, trust).appearance, 'success');
  }
});

// A button name is written with a capital: "Acknowledge", "Re-pin". Plain "re-pin" in a sentence about
// someone else is not a button.
test('11.1 cross-check: when the banner names a button, visibleActions shows it', () => {
  for (const state of ['current', 'changed', 'acknowledged']) {
    for (const trust of TRUSTS) {
      for (const access of ['ok', 'none', 'unknown']) {
        for (const canEdit of [true, false]) {
          // The server derives trust from access, so only these pairs can happen.
          if ((trust === 'page-gone') !== (access === 'none') || (trust === 'page-unknown') !== (access === 'unknown')) continue;
          const panel = panelOf({ canEdit, page: { access }, pin: { state, trust } });
          const { text } = stateBanner(panel.pin, panel.page, canEdit);
          const actions = visibleActions(panel);
          if (/Acknowledge/.test(text)) assert.equal(actions.acknowledge, true, text);
          if (/Re-pin/.test(text)) assert.equal(actions.repin, true, `${state}/${trust}/${access}/${canEdit}`);
          if (/Reload/.test(text)) assert.equal(actions.reload, true, text);
        }
      }
    }
  }
});

test('11.1 visibleActions: the table', () => {
  const all = visibleActions(panelOf({ pin: { state: 'changed' } }));
  assert.deepEqual(all, { acknowledge: true, repin: true, checkNow: true, changePage: true, remove: true, reload: false });
  assert.equal(visibleActions(panelOf({ pin: { state: 'current' } })).acknowledge, false);
  assert.deepEqual(visibleActions(panelOf({ canEdit: false, pin: { state: 'changed' } })), {
    acknowledge: false, repin: false, checkNow: true, changePage: false, remove: false, reload: false,
  });
  assert.deepEqual(visibleActions(panelOf({ page: { access: 'none' }, pin: { state: 'changed' } })), {
    acknowledge: false, repin: false, checkNow: false, changePage: true, remove: true, reload: false,
  });
  assert.equal(visibleActions(panelOf({ page: { access: 'unknown' } })).reload, true);
});

test('11.1 pageAccessText, canOfferSample, PIN_INTRO, AGENT', () => {
  assert.equal(pageAccessText({ access: 'ok' }), null);
  assert.match(pageAccessText({ access: 'none' }), /not found, or you cannot view it/);
  assert.match(pageAccessText({ access: 'unknown' }), /could not reach Confluence/);
  assert.equal(canOfferSample({ canEdit: true, pin: null }), true);
  assert.equal(canOfferSample({ canEdit: false, pin: null }), false);
  assert.equal(canOfferSample({ canEdit: true, pin: {} }), false);
  assert.equal(PIN_INTRO.length, 2);
  assert.deepEqual(AGENT, { key: 'specpin-agent', name: 'SpecPin', prompt: 'Has the spec for this issue changed?' });
});

test('11.1 sampleStepText: three steps, null for an unknown id', () => {
  assert.equal(sampleStepText('formatting').label, 'Make a formatting-only edit');
  assert.equal(sampleStepText('other-section').label, 'Edit a section that is not pinned');
  assert.match(sampleStepText('requirement').expect, /flag on Refunds only/);
  assert.equal(sampleStepText('nope'), null);
  assert.equal(sampleStepText('toString'), null);
});

test('11.1 sampleResultText: the six rows', () => {
  const base = { pageVersion: 4, pinned: 2, flagged: 0 };
  assert.equal(sampleResultText(null), null);
  const created = sampleResultText({ ...base, action: 'created', check: null });
  assert.equal(created.appearance, 'information');
  assert.match(created.text, /^Sample page created\..*"Refunds" and "Delivery".* version 4\.$/);
  assert.match(sampleResultText({ ...base, action: 'reused', check: null }).text, /^Your sample page was used again\./);
  const quiet = sampleResultText({ ...base, action: 'formatting', check: 'checked' });
  assert.equal(quiet.appearance, 'success');
  assert.match(quiet.text, /without waiting for the page event/);
  assert.match(quiet.text, /not flagged/);
  const loud = sampleResultText({ ...base, action: 'requirement', check: 'checked', flagged: 1, changed: 1 });
  assert.equal(loud.appearance, 'warning');
  assert.match(loud.text, /without waiting for the page event/);
  assert.match(loud.text, /1 of 2 pinned sections changed in this edit, so the issue is flagged/);
  assert.match(sampleResultText({ ...base, action: 'formatting', check: 'page-behind' }).text, /has not served it yet/);
  const failed = sampleResultText({ ...base, action: 'formatting', check: 'failed' });
  assert.equal(failed.appearance, 'warning');
  assert.match(failed.text, /could not check it/);
});

test('11.1 sampleResultText: describes this edit, not the issue total', () => {
  const base = { pageVersion: 4, pinned: 2, check: 'checked', action: 'other-section' };
  // After a requirement change, an edit outside the pins changed nothing, yet one flag remains.
  const later = sampleResultText({ ...base, flagged: 1, changed: 0, earlier: 1 });
  assert.match(later.text, /This edit changed no pinned section\./);
  assert.match(later.text, /One pinned section is still marked changed from an earlier edit\./);
  assert.doesNotMatch(later.text, /so the issue is flagged/);
  // After Acknowledge: nothing is unacknowledged, but the old change is still marked.
  const acked = sampleResultText({ ...base, flagged: 0, changed: 0, earlier: 1 });
  assert.equal(acked.appearance, 'success');
  assert.match(acked.text, /This edit changed no pinned section\..*earlier edit/);
  assert.doesNotMatch(acked.text, /not flagged/);
});

test('11.1 sampleGuide: steps, canRun and blockedText', () => {
  assert.equal(sampleGuide(panelOf()), null);
  const sample = { steps: ['formatting', 'other-section', 'requirement', 'bogus'], lastResult: null };
  const ok = sampleGuide(panelOf({ sample }));
  assert.equal(ok.canRun, true);
  assert.equal(ok.blockedText, null);
  assert.deepEqual(ok.steps.map((s) => s.id), ['formatting', 'other-section', 'requirement']);
  assert.ok(ok.steps.every((s) => s.label && s.expect));
  const viewer = sampleGuide(panelOf({ sample, canEdit: false }));
  assert.equal(viewer.canRun, false);
  assert.match(viewer.blockedText, /edit permission/);
  const gone = sampleGuide(panelOf({ sample, page: { access: 'none' } }));
  assert.equal(gone.canRun, false);
  assert.match(gone.blockedText, /cannot read the sample page/);
});
