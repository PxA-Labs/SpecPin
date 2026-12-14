// Unit tests for comparePage and sectionKey (contract 3.3, 6.2, 7.x, 8.7).
// Each test name starts with the contract section it checks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comparePage, sectionKey, MIN_MOVE_MATCH_LENGTH, hashSection, sectionise } from '../../src/engine/index.js';

// ---- tiny ADF builders -------------------------------------------------
const para = (t) => ({ type: 'paragraph', content: [{ type: 'text', text: t }] });
const h = (level, t) => ({ type: 'heading', attrs: { level }, content: [{ type: 'text', text: t }] });
const doc = (...content) => ({ version: 1, type: 'doc', content });
const pin = (path, occurrence = 1, extra = {}) => ({ pinId: 'p', path, occurrence, ...extra });
const one = (before, after, p) => comparePage(before, after, [p])[0];

const LONG = 'Refunds are accepted within thirty days of delivery.';
const LONG2 = 'Refunds are accepted within fourteen days of delivery.';

test('sectionKey formats labels (3.3)', () => {
  assert.equal(sectionKey([], 1), '(Introduction)');
  assert.equal(sectionKey(['Checkout', 'Refunds'], 1), 'Checkout > Refunds');
  assert.equal(sectionKey(['Edge cases', 'Example'], 2), 'Edge cases > Example (2)');
  assert.equal(sectionKey(['A']), 'A');
});

test('6.2 step 2: same path, same hash is unchanged and carries new fields', () => {
  const d = doc(h(1, 'A'), para(LONG));
  const r = one(d, d, pin(['A']));
  assert.equal(r.verdict, 'unchanged');
  assert.equal(r.flag, false);
  assert.deepEqual(r.newPath, ['A']);
  assert.equal(r.newOccurrence, 1);
  assert.equal(r.newHash, r.baselineHash);
});

test('6.2 step 3: same path, different hash is changed and flags', () => {
  const r = one(doc(h(1, 'A'), para(LONG)), doc(h(1, 'A'), para(LONG2)), pin(['A']));
  assert.equal(r.verdict, 'changed');
  assert.equal(r.flag, true);
  assert.notEqual(r.newHash, r.baselineHash);
});

test('6.2 path before hash: an edited pinned section is not "moved" to an identical twin', () => {
  const before = doc(h(1, 'A'), para(LONG), h(1, 'B'), para(LONG));
  const after = doc(h(1, 'A'), para(LONG2), h(1, 'B'), para(LONG));
  assert.equal(one(before, after, pin(['A'])).verdict, 'changed');
});

test('6.2 step 5: removed when path and hash are both gone, and result has nulls', () => {
  const r = one(doc(h(1, 'A'), para(LONG)), doc(h(1, 'B'), para('Something else entirely different.')), pin(['A']));
  assert.equal(r.verdict, 'removed');
  assert.equal(r.flag, true);
  assert.equal(r.newPath, null);
  assert.equal(r.newOccurrence, null);
  assert.equal(r.newHash, null);
});

test('6.2 step 4: renamed when body survives under the same parent', () => {
  const before = doc(h(1, 'P'), h(2, 'Old'), para(LONG));
  const after = doc(h(1, 'P'), h(2, 'New'), para(LONG));
  const r = one(before, after, pin(['P', 'Old']));
  assert.equal(r.verdict, 'renamed');
  assert.equal(r.flag, false);
  assert.deepEqual(r.newPath, ['P', 'New']);
});

test('6.2 step 4: moved when body survives under a different parent', () => {
  const before = doc(h(1, 'P'), h(2, 'S'), para(LONG), h(1, 'Q'));
  const after = doc(h(1, 'P'), h(1, 'Q'), h(2, 'S'), para(LONG));
  const r = one(before, after, pin(['P', 'S']));
  assert.equal(r.verdict, 'moved');
  assert.deepEqual(r.newPath, ['Q', 'S']);
});

test('8.7.1 reorder sub-sections: child pin unchanged, parent pin changed', () => {
  const before = doc(h(1, 'C'), h(2, 'Pay'), para('Pay by card or transfer.'), h(2, 'Ref'), para(LONG));
  const after = doc(h(1, 'C'), h(2, 'Ref'), para(LONG), h(2, 'Pay'), para('Pay by card or transfer.'));
  assert.equal(one(before, after, pin(['C', 'Ref'])).verdict, 'unchanged');
  assert.equal(one(before, after, pin(['C'])).verdict, 'changed');
});

test('8.7.2 rename plus edit is removed (known wrong message, 7.1)', () => {
  const before = doc(h(1, 'C'), h(2, 'Refunds'), para(LONG));
  const after = doc(h(1, 'C'), h(2, 'Refunds and returns'), para(LONG2));
  const r = one(before, after, pin(['C', 'Refunds']));
  assert.equal(r.verdict, 'removed');
  assert.equal(r.flag, true);
});

test('8.7.3 heading level change that changes the path is moved', () => {
  const before = doc(h(1, 'C'), h(2, 'Refunds'), para(LONG));
  const after = doc(h(1, 'C'), h(1, 'Refunds'), para(LONG));
  const r = one(before, after, pin(['C', 'Refunds']));
  assert.equal(r.verdict, 'moved');
  assert.deepEqual(r.newPath, ['Refunds']);
});

test('8.7.3 sub-heading level change inside a pinned parent leaves the parent unchanged (5.4)', () => {
  const before = doc(h(1, 'C'), h(2, 'Sub'), para(LONG));
  const after = doc(h(1, 'C'), h(3, 'Sub'), para(LONG));
  assert.equal(one(before, after, pin(['C'])).verdict, 'unchanged');
});

test('8.7.4 introduction pin: changed by an intro edit, unchanged by edits elsewhere', () => {
  const before = doc(para('Intro text here.'), h(1, 'A'), para(LONG));
  const editIntro = doc(para('Intro text edited.'), h(1, 'A'), para(LONG));
  const editElsewhere = doc(para('Intro text here.'), h(1, 'A'), para(LONG2));
  assert.equal(one(before, editIntro, pin([])).verdict, 'changed');
  assert.equal(one(before, editElsewhere, pin([])).verdict, 'unchanged');
});

test('8.7.4 a page with no headings is one introduction', () => {
  const before = doc(para('Only text on this page.'));
  const after = doc(para('Only text on this page, now longer.'));
  assert.equal(one(before, before, pin([])).verdict, 'unchanged');
  assert.equal(one(before, after, pin([])).verdict, 'changed');
});

test('6.2 an introduction pin is never renamed, even if its text reappears under a heading', () => {
  const intro = 'Introduction words that are long enough to match.';
  const before = doc(para(intro), h(1, 'A'), para(LONG));
  const after = doc(para('Brand new intro.'), h(1, 'A'), para(intro));
  // The introduction always exists, so step 3 applies: changed.
  assert.equal(one(before, after, pin([])).verdict, 'changed');
});

test('8.7.5 revert to the pinned text clears the verdict', () => {
  const v1 = doc(h(1, 'A'), para(LONG));
  const v2 = doc(h(1, 'A'), para(LONG2));
  const hash = hashSection(sectionise(v1)[1]);
  assert.equal(one(null, v2, pin(['A'], 1, { hash })).verdict, 'changed');
  assert.equal(one(null, v1, pin(['A'], 1, { hash })).verdict, 'unchanged');
});

test('8.7.6 silent miss: deleted long section with identical text elsewhere is moved, no flag (7.14)', () => {
  assert.ok(LONG.length >= MIN_MOVE_MATCH_LENGTH);
  const before = doc(h(1, 'A'), para(LONG), h(1, 'B'), para(LONG));
  const after = doc(h(1, 'B'), para(LONG));
  const r = one(before, after, pin(['A']));
  // Both are top-level, so they share a parent: the contract allows 'renamed' or 'moved'.
  assert.ok(['renamed', 'moved'].includes(r.verdict), r.verdict);
  assert.equal(r.flag, false);
});

test('8.7.6 short text below the floor: deleted section is removed and flags (7.14)', () => {
  const before = doc(h(1, 'A'), para('TBD'), h(1, 'B'), para('TBD'));
  const after = doc(h(1, 'B'), para('TBD'));
  const r = one(before, after, pin(['A']));
  assert.equal(r.verdict, 'removed');
  assert.equal(r.flag, true);
});

test('7.14 an empty pinned section that is deleted is removed, not matched to another empty one', () => {
  const before = doc(h(1, 'A'), h(1, 'B'));
  const after = doc(h(1, 'B'));
  assert.equal(one(before, after, pin(['A'])).verdict, 'removed');
});

test('7.14 the floor is exactly MIN_MOVE_MATCH_LENGTH characters (boundary)', () => {
  const exact = 'x'.repeat(MIN_MOVE_MATCH_LENGTH);
  const shorter = 'x'.repeat(MIN_MOVE_MATCH_LENGTH - 1);
  const mk = (t) => [doc(h(1, 'A'), para(t), h(1, 'B'), para(t)), doc(h(1, 'B'), para(t))];
  assert.equal(one(...mk(exact), pin(['A'])).flag, false);
  assert.equal(one(...mk(shorter), pin(['A'])).verdict, 'removed');
});

test('7.3 duplicate headings are told apart by occurrence', () => {
  const before = doc(h(1, 'E'), h(2, 'Ex'), para('First example text, thirty days.'), h(2, 'Ex'), para('Second example text, 31 days.'));
  const after = doc(h(1, 'E'), h(2, 'Ex'), para('First example text, thirty days.'), h(2, 'Ex'), para('Second example text, 45 days.'));
  assert.equal(one(before, after, pin(['E', 'Ex'], 1)).verdict, 'unchanged');
  const r = one(before, after, pin(['E', 'Ex'], 2));
  assert.equal(r.verdict, 'changed');
  assert.equal(r.newOccurrence, 2);
});

test('7.3 an inserted duplicate shifts occurrences; the hash still finds the pinned one (unchanged)', () => {
  const before = doc(h(1, 'Ex'), para('Pinned example body, long enough.'));
  const after = doc(h(1, 'Ex'), para('A new first example body.'), h(1, 'Ex'), para('Pinned example body, long enough.'));
  const r = one(before, after, pin(['Ex'], 1));
  assert.equal(r.verdict, 'unchanged');
  assert.equal(r.newOccurrence, 2);
});

test('6.2 step 2: with several equal hashes, the one with the pinned occurrence wins', () => {
  const d = doc(h(1, 'Ex'), para(LONG), h(1, 'Ex'), para(LONG));
  assert.equal(one(d, d, pin(['Ex'], 2)).newOccurrence, 2);
  assert.equal(one(d, d, pin(['Ex'], 1)).newOccurrence, 1);
});

test('7.3 pinned duplicate deleted and a later one takes its number: changed', () => {
  const before = doc(h(1, 'Ex'), para('First body text goes here.'), h(1, 'Ex'), para('Second body text goes here.'));
  const after = doc(h(1, 'Ex'), para('Second body text goes here, edited.'));
  assert.equal(one(before, after, pin(['Ex'], 1)).verdict, 'changed');
  assert.equal(one(before, after, pin(['Ex'], 2)).verdict, 'removed');
});

test('7.3 known miss: identical twins, one edited, may report unchanged', () => {
  const before = doc(h(1, 'P'), h(2, 'Ex'), para(LONG), h(2, 'Ex'), para(LONG));
  const after = doc(h(1, 'P'), h(2, 'Ex'), para(LONG), h(2, 'Ex'), para(LONG2));
  assert.equal(one(before, after, pin(['P', 'Ex'], 2)).verdict, 'unchanged'); // the twin still matches
});

test('7.3 identical-text twin deletion: deleting the pinned twin leaves "unchanged" on the survivor', () => {
  const before = doc(h(1, 'P'), h(2, 'Ex'), para(LONG), h(2, 'Ex'), para(LONG));
  const after = doc(h(1, 'P'), h(2, 'Ex'), para(LONG));
  const r = one(before, after, pin(['P', 'Ex'], 2));
  assert.equal(r.verdict, 'unchanged');
  assert.equal(r.newOccurrence, 1); // no occurrence 2 has this hash, so the first is taken
});

test('3.3 baseline: stored hash wins over beforeDoc; beforeDoc may be null', () => {
  const d = doc(h(1, 'A'), para(LONG));
  const r = one(null, d, pin(['A'], 1, { hash: 'a'.repeat(64) }));
  assert.equal(r.baselineHash, 'a'.repeat(64));
  assert.equal(r.verdict, 'changed');
  const r2 = one(doc(h(1, 'A'), para(LONG2)), d, pin(['A'], 1, { hash: hashSection(sectionise(d)[1]) }));
  assert.equal(r2.verdict, 'unchanged');
});

test('3.3 baseline computed from beforeDoc when no hash is stored', () => {
  const d = doc(h(1, 'A'), para(LONG));
  assert.equal(one(d, d, pin(['A'])).baselineHash, hashSection(sectionise(d)[1]));
});

test('3.3 occurrence defaults to 1', () => {
  const d = doc(h(1, 'A'), para(LONG));
  assert.equal(comparePage(d, d, [{ pinId: 'x', path: ['A'] }])[0].verdict, 'unchanged');
});

test('3.3 throws when the pin is not in beforeDoc and has no hash', () => {
  const d = doc(h(1, 'A'), para(LONG));
  assert.throws(() => one(d, d, pin(['Nope'])), { message: 'pin not found in beforeDoc: p' });
  assert.throws(() => one(null, d, pin(['A'])), { message: 'pin not found in beforeDoc: p' });
});

test('3.3 throws TypeError on invalid documents', () => {
  const d = doc(h(1, 'A'), para(LONG));
  assert.throws(() => comparePage(d, null, []), TypeError);
  assert.throws(() => comparePage('x', d, []), TypeError);
});

test('6.3 results keep input order, and two pins may match the same section', () => {
  const d = doc(h(1, 'A'), para(LONG), h(1, 'B'), para(LONG2));
  const res = comparePage(d, d, [
    { pinId: 'z', path: ['B'] },
    { pinId: 'a', path: ['A'] },
    { pinId: 'a2', path: ['A'] },
  ]);
  assert.deepEqual(res.map((r) => r.pinId), ['z', 'a', 'a2']);
  assert.deepEqual(comparePage(d, d, []), []);
});

test('3 comparePage does not change its arguments', () => {
  const before = doc(h(1, 'A'), para(LONG));
  const after = doc(h(1, 'A'), para(LONG2));
  const pins = [pin(['A'])];
  const snapshot = JSON.stringify([before, after, pins]);
  comparePage(before, after, pins);
  assert.equal(JSON.stringify([before, after, pins]), snapshot);
});
