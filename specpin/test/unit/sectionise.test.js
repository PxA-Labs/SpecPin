// Unit tests for sectionise (contract docs/contracts/README.md, sections 3.3, 4.1 to 4.5).
// Each test name starts with the contract section it checks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sectionise } from '../../src/engine/sectionise.js';

// ---- tiny ADF builders -------------------------------------------------
const text = (t, marks) => (marks ? { type: 'text', text: t, marks } : { type: 'text', text: t });
const para = (t) => ({ type: 'paragraph', content: t === '' ? [] : [text(t)] });
const h = (level, t) => ({ type: 'heading', attrs: { level }, content: [text(t)] });
const doc = (...content) => ({ version: 1, type: 'doc', content });
const paths = (secs) => secs.map((s) => s.path.join(' > ') + '#' + s.occurrence);

test('3.3 throws TypeError when the input is not a doc with a content array', () => {
  assert.throws(() => sectionise(null), TypeError);
  assert.throws(() => sectionise('x'), TypeError);
  assert.throws(() => sectionise({ type: 'paragraph', content: [] }), TypeError);
  assert.throws(() => sectionise({ type: 'doc' }), TypeError);
});

test('3.3 never changes its argument', () => {
  const d = doc(para('a'), h(1, 'A'), para('b'));
  const copy = JSON.parse(JSON.stringify(d));
  sectionise(d);
  assert.deepEqual(d, copy);
});

test('4.4 empty page returns one empty introduction', () => {
  const s = sectionise(doc());
  assert.equal(s.length, 1);
  assert.deepEqual(s[0], { path: [], title: '', level: 0, occurrence: 1, index: 0, body: [] });
});

test('4.4 a page with no headings is one introduction holding every block', () => {
  const body = [para('one'), para('two')];
  const s = sectionise(doc(...body));
  assert.equal(s.length, 1);
  assert.deepEqual(s[0].body, body);
});

test('4.4 introduction is returned even when the page starts with a heading', () => {
  const s = sectionise(doc(h(1, 'A'), para('x')));
  assert.equal(s.length, 2);
  assert.deepEqual(s[0].path, []);
  assert.deepEqual(s[0].body, []);
  assert.equal(s[0].level, 0);
  assert.equal(s[0].index, 0);
});

test('4.4 blocks before the first heading are the introduction body', () => {
  const intro = para('intro');
  const s = sectionise(doc(intro, h(1, 'A')));
  assert.deepEqual(s[0].body, [intro]);
});

test('3.2 Section shape: title, level, index, body excludes own heading', () => {
  const p = para('x');
  const s = sectionise(doc(h(2, 'Refunds'), p));
  assert.deepEqual(s[1], { path: ['Refunds'], title: 'Refunds', level: 2, occurrence: 1, index: 1, body: [p] });
});

test('4.2 sub-sections are part of their parent body', () => {
  const sub = h(2, 'Sub');
  const p1 = para('p1');
  const p2 = para('p2');
  const s = sectionise(doc(h(1, 'Top'), p1, sub, p2));
  assert.deepEqual(s[1].body, [p1, sub, p2]);
  assert.deepEqual(s[2].body, [p2]);
});

test('4.2 a section ends at the next heading of the same level', () => {
  const s = sectionise(doc(h(2, 'A'), para('a'), h(2, 'B'), para('b')));
  assert.equal(s[1].body.length, 1);
  assert.equal(s[2].body.length, 1);
});

test('4.2 a section ends at the next heading of a higher level (smaller number)', () => {
  const s = sectionise(doc(h(1, 'A'), h(3, 'A3'), para('x'), h(1, 'B')));
  assert.equal(s[1].body.length, 2);
  assert.deepEqual(s[3].path, ['B']);
});

test('4.3 path stack: siblings pop, children push', () => {
  const s = sectionise(doc(h(1, 'A'), h(2, 'B'), h(2, 'C'), h(1, 'D')));
  assert.deepEqual(paths(s), ['#1', 'A#1', 'A > B#1', 'A > C#1', 'D#1']);
});

test('4.3 skipped levels: a level 3 under a level 1 is its child', () => {
  const s = sectionise(doc(h(1, 'A'), h(3, 'Deep')));
  assert.deepEqual(s[2].path, ['A', 'Deep']);
  assert.equal(s[2].level, 3);
});

test('4.3 a deeper heading after a shallower pop does not keep stale ancestors', () => {
  const s = sectionise(doc(h(1, 'A'), h(3, 'X'), h(2, 'B')));
  assert.deepEqual(s[3].path, ['A', 'B']);
});

test('4.3 a page starting at level 2 has no phantom parent', () => {
  const s = sectionise(doc(h(2, 'Lone'), h(1, 'Top')));
  assert.deepEqual(s[1].path, ['Lone']);
  assert.deepEqual(s[2].path, ['Top']);
});

test('4.3 title ignores marks and extra whitespace', () => {
  const heading = {
    type: 'heading',
    attrs: { level: 2 },
    content: [text('Re', [{ type: 'strong' }]), text('funds  ', [{ type: 'em' }]), text('  ')],
  };
  const s = sectionise(doc(heading, h(2, 'Refunds')));
  assert.equal(s[1].title, 'Refunds');
  assert.equal(s[1].occurrence, 1);
  assert.equal(s[2].occurrence, 2);
});

test('4.3 titles are case-sensitive', () => {
  const s = sectionise(doc(h(1, 'Refunds'), h(1, 'refunds')));
  assert.equal(s[1].occurrence, 1);
  assert.equal(s[2].occurrence, 1);
});

test('4.3 hardBreak in a heading is a space and mention uses a marker', () => {
  const heading = {
    type: 'heading',
    attrs: { level: 1 },
    content: [text('A'), { type: 'hardBreak' }, text('B'), { type: 'mention', attrs: { id: 'u1', text: '@Bob' } }],
  };
  assert.equal(sectionise(doc(heading))[1].title, 'A B⟦mention:u1⟧');
});

test('4.3 duplicate paths get occurrence 1, 2, 3 in document order', () => {
  const s = sectionise(doc(h(1, 'P'), h(2, 'E'), h(2, 'E'), h(1, 'P'), h(2, 'E')));
  assert.deepEqual(paths(s), ['#1', 'P#1', 'P > E#1', 'P > E#2', 'P#2', 'P > E#3']);
});

test('4.3 index is the 0-based document position', () => {
  const s = sectionise(doc(h(1, 'A'), h(1, 'B'), h(1, 'C')));
  assert.deepEqual(s.map((x) => x.index), [0, 1, 2, 3]);
});

test('4.1 layoutSection is replaced by its columns content, in order', () => {
  const p1 = para('left');
  const p2 = para('right');
  const layout = {
    type: 'layoutSection',
    content: [
      { type: 'layoutColumn', content: [h(1, 'In column'), p1] },
      { type: 'layoutColumn', content: [p2] },
    ],
  };
  const s = sectionise(doc(para('intro'), layout, h(1, 'After')));
  assert.deepEqual(paths(s), ['#1', 'In column#1', 'After#1']);
  assert.deepEqual(s[1].body, [p1, p2]);
});

test('4.1 a layout before any heading contributes its blocks to the introduction', () => {
  const p = para('x');
  const layout = { type: 'layoutSection', content: [{ type: 'layoutColumn', content: [p] }] };
  assert.deepEqual(sectionise(doc(layout))[0].body, [p]);
});

test('4.1 headings inside table, panel and expand do not start sections', () => {
  const table = {
    type: 'table',
    content: [{ type: 'tableRow', content: [{ type: 'tableCell', content: [h(1, 'In cell')] }] }],
  };
  const panel = { type: 'panel', content: [h(1, 'In panel')] };
  const expand = { type: 'expand', attrs: { title: 't' }, content: [h(1, 'In expand')] };
  const s = sectionise(doc(h(1, 'Real'), table, panel, expand));
  assert.deepEqual(paths(s), ['#1', 'Real#1']);
  assert.deepEqual(s[1].body, [table, panel, expand]);
});

test('4.1 heading with missing, non-integer or out-of-range level is body content', () => {
  const bad = [
    { type: 'heading', content: [text('no attrs')] },
    { type: 'heading', attrs: {}, content: [text('no level')] },
    { type: 'heading', attrs: { level: 0 }, content: [text('zero')] },
    { type: 'heading', attrs: { level: 7 }, content: [text('seven')] },
    { type: 'heading', attrs: { level: 2.5 }, content: [text('frac')] },
    { type: 'heading', attrs: { level: '2' }, content: [text('string')] },
  ];
  const s = sectionise(doc(h(1, 'A'), ...bad));
  assert.deepEqual(paths(s), ['#1', 'A#1']);
  assert.deepEqual(s[1].body, bad);
});

test('4.1 invalid heading before the first heading stays in the introduction', () => {
  const bad = { type: 'heading', attrs: { level: 9 }, content: [text('x')] };
  assert.deepEqual(sectionise(doc(bad, h(1, 'A')))[0].body, [bad]);
});

test('4.1 a heading with an empty title starts nothing and contributes nothing', () => {
  const empty = { type: 'heading', attrs: { level: 1 }, content: [text(' ​ ')] };
  const noContent = { type: 'heading', attrs: { level: 1 } };
  const p = para('x');
  const s = sectionise(doc(h(1, 'A'), empty, noContent, p));
  assert.deepEqual(paths(s), ['#1', 'A#1']);
  assert.deepEqual(s[1].body, [p]);
});

test('4.1 an empty heading does not end the section above it', () => {
  const empty = { type: 'heading', attrs: { level: 1 }, content: [] };
  const s = sectionise(doc(h(2, 'A'), empty, para('still A')));
  assert.equal(s[1].body.length, 1);
});

test('3 unknown top-level node types are kept as body and do not throw', () => {
  const weird = { type: 'brandNewNode', attrs: { x: 1 } };
  assert.deepEqual(sectionise(doc(h(1, 'A'), weird))[1].body, [weird]);
});

// ---- 4.5 the shared fixture page ----------------------------------------
test('4.5 fixture page (case 01 before.adf.json) gives exactly the contract table', () => {
  const url = new URL('../acceptance/cases/01-edit-sentence-in-pinned-section/before.adf.json', import.meta.url);
  const s = sectionise(JSON.parse(readFileSync(url, 'utf8')));
  const got = s.map((x) => [x.index, x.path, x.level, x.occurrence]);
  assert.deepEqual(got, [
    [0, [], 0, 1],
    [1, ['Checkout'], 1, 1],
    [2, ['Checkout', 'Payment methods'], 2, 1],
    [3, ['Checkout', 'Refunds'], 2, 1],
    [4, ['Checkout', 'Refunds', 'Partial refunds'], 3, 1],
    [5, ['Requirements'], 1, 1],
    [6, ['Edge cases'], 1, 1],
    [7, ['Edge cases', 'Example'], 2, 1],
    [8, ['Edge cases', 'Example'], 2, 2],
    [9, ['Rollout plan'], 1, 1],
  ]);
  assert.ok(s.every((x) => x.title === (x.path[x.path.length - 1] ?? '')));
});

// ---- 4.3 titles follow the section 5 inline rules (same as a paragraph) ----
const titleOf = (...inline) =>
  sectionise(doc({ type: 'heading', attrs: { level: 1 }, content: inline }))[1].title;

test('4.3 title applies NFC', () => {
  assert.equal(titleOf(text('e\u0301')), '\u00e9');
});

test('4.3 title deletes the four invisible characters but keeps ZWNJ/ZWJ', () => {
  assert.equal(titleOf(text('a\u200bb\u2060c\ufeffd\u00ade')), 'abcde');
  assert.equal(titleOf(text('a\u200cb\u200dc')), 'a\u200cb\u200dc');
});

test('4.3 title deletes marker characters from text', () => {
  assert.equal(titleOf(text('a\u27e6b\u27e7c\u241ed\u241fe')), 'abcde');
});

test('4.3 title drops struck text and turns control characters into spaces', () => {
  assert.equal(titleOf(text('A '), text('gone', [{ type: 'strike' }]), text('B\tC')), 'A B C');
});

test('4.3 title writes markers for status, date, emoji, inlineCard', () => {
  assert.equal(titleOf({ type: 'status', attrs: { text: 'DONE', color: 'green' } }), '\u27e6status:DONE\u27e7');
  assert.equal(titleOf({ type: 'date', attrs: { timestamp: '1700' } }), '\u27e6date:1700\u27e7');
  assert.equal(titleOf({ type: 'emoji', attrs: { shortName: ':x:' } }), '\u27e6emoji::x:\u27e7');
  assert.equal(titleOf({ type: 'inlineCard', attrs: { url: 'http://a' } }), '\u27e6card:http://a\u27e7');
  assert.equal(titleOf({ type: 'inlineCard', attrs: {} }), '\u27e6card:\u27e7');
});

test('4.3 title of an unknown inline node without string type matches the paragraph rule', async () => {
  assert.equal(titleOf({ type: 42 }), '\u27e6node:\u27e7');
  assert.equal(titleOf({}), '\u27e6node:\u27e7');
  assert.equal(titleOf({ type: 'weird' }), '\u27e6node:weird\u27e7');
});

test('4.3 title text equals the text a paragraph with the same nodes normalises to', async () => {
  const nodes = [text('x\u200b'), { type: 7 }, { type: 'status', attrs: { text: 'S' } }, { type: 'hardBreak' }, text('y')];
  const { normalise } = await import('../../src/engine/normalise.js');
  const body = normalise({ path: [], title: '', level: 0, occurrence: 1, index: 0,
    body: [{ type: 'paragraph', content: nodes }] });
  assert.equal(titleOf(...nodes), body);
});
