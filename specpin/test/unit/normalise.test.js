// Unit tests for normalise() and hashSection() (contract sections 5 and 3.3).
// Sections are built by hand on purpose: these tests must not depend on sectionise.js.
// Every test title starts with the contract section number it checks.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  normalise,
  hashSection,
  EMPTY_HASH,
  NORMALISER_VERSION,
} from '../../src/engine/normalise.js';

// ---------- tiny ADF builders ----------

/** A text node, with optional marks given as type names. */
const t = (text, ...marks) => ({
  type: 'text',
  text,
  ...(marks.length ? { marks: marks.map((type) => ({ type })) } : {}),
});
const p = (...inline) => ({ type: 'paragraph', content: inline });
const para = (text) => p(t(text));
const node = (type, attrs, content) => ({
  type,
  ...(attrs ? { attrs } : {}),
  ...(content ? { content } : {}),
});
const li = (...blocks) => node('listItem', null, blocks);
const cell = (...blocks) => node('tableCell', null, blocks);
const hcell = (...blocks) => node('tableHeader', null, blocks);
const row = (...cells) => node('tableRow', null, cells);
const table = (...rows) => node('table', { layout: 'default' }, rows);

/** A Section object with only the field normalise reads filled in properly. */
const sec = (...body) => ({
  path: [],
  title: '',
  level: 0,
  occurrence: 1,
  index: 0,
  body,
});
const norm = (...body) => normalise(sec(...body));

// ---------- constants and hashing (3.1, 3.3) ----------

test('3.1 EMPTY_HASH is the SHA-256 of the empty string', () => {
  assert.equal(EMPTY_HASH, createHash('sha256').update('').digest('hex'));
  assert.equal(EMPTY_HASH, 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
});

test('3.1 NORMALISER_VERSION is 1', () => {
  assert.equal(NORMALISER_VERSION, 1);
});

test('3.3 hashSection is SHA-256 of the UTF-8 bytes of normalise, lowercase hex', () => {
  const s = sec(para('Zażółć gęślą jaźń'));
  const expected = createHash('sha256').update(Buffer.from(normalise(s), 'utf8')).digest('hex');
  assert.equal(hashSection(s), expected);
  assert.match(hashSection(s), /^[0-9a-f]{64}$/);
});

test('3.3 a section with no meaning-bearing content hashes to EMPTY_HASH', () => {
  assert.equal(hashSection(sec()), EMPTY_HASH);
  assert.equal(hashSection(sec(p(), para('   '), node('rule'))), EMPTY_HASH);
});

test('3.3 normalise returns the empty string for an empty section', () => {
  assert.equal(norm(), '');
});

test('3 normalise and hashSection do not change their argument', () => {
  const s = sec(p(t('a  b', 'strong'), node('hardBreak')), table(row(cell(para('x')))));
  const copy = JSON.parse(JSON.stringify(s));
  normalise(s);
  hashSection(s);
  assert.deepEqual(s, copy);
});

test('3.3 equal canonical text gives equal hash, different text gives different hash', () => {
  assert.equal(hashSection(sec(para('a b'))), hashSection(sec(para('a   b'))));
  assert.notEqual(hashSection(sec(para('a b'))), hashSection(sec(para('a c'))));
});

// ---------- 5.2 step 1: cleanText ----------

test('5.2 step 1: NFC makes composed and decomposed e-acute equal', () => {
  assert.equal(norm(para('caf\u00e9')), norm(para('cafe\u0301')));
  assert.equal(norm(para('cafe\u0301')), 'caf\u00e9');
});

test('5.2 step 1: control characters (tab, newline, C1) become spaces', () => {
  assert.equal(norm(para('a\tb\nc\u0001d\u007fe\u0085f')), 'a b c d e f');
});

test('5.2 step 1: zero-width space, word joiner, BOM and soft hyphen are deleted', () => {
  assert.equal(norm(para('ab\u200bc\u2060d\ufeffe\u00adf')), 'abcdef');
});

test('5.2 step 1: ZWNJ and ZWJ are kept', () => {
  assert.equal(norm(para('a\u200cb\u200dc')), 'a\u200cb\u200dc');
});

test('5.2 step 1: the four marker characters are deleted from page text', () => {
  assert.equal(norm(para('x\u27e6mention:evil\u27e7y\u241ez\u241fw')), 'xmention:evilyzw');
});

test('5.2 step 1: marker values go through cleanText too', () => {
  assert.equal(
    norm(p(node('status', { text: 'A\u200bB\u27e7', color: 'green' }))),
    '\u27e6status:AB\u27e7',
  );
});

// ---------- 5.2 steps 2 and 3: block strings and joining ----------

test('5.2 step 2: inline nodes join with no separator (bold mid-word)', () => {
  assert.equal(norm(p(t('re'), t('fu', 'strong'), t('nd'))), 'refund');
});

test('5.2 step 2: whitespace runs collapse to one space and ends are trimmed', () => {
  assert.equal(norm(para('  a \u00a0 b   ')), 'a b');
});

test('5.2 step 3: blocks join with one space, empty blocks are dropped', () => {
  assert.equal(norm(para('one'), p(), para('  '), para('two')), 'one two');
});

test('5.2 step 3: splitting a paragraph in two does not change the text', () => {
  assert.equal(norm(para('Delivery. Next')), norm(para('Delivery.'), para('Next')));
  assert.equal(norm(para('Delivery. Next')), norm(para('Delivery.'), para(' Next')));
});

// ---------- 5.3 inline nodes ----------

test('5.3 text: marks other than strike are ignored', () => {
  const marks = ['strong', 'em', 'underline', 'code', 'subsup', 'textColor', 'backgroundColor',
    'border', 'fontSize', 'link', 'annotation'];
  for (const m of marks) assert.equal(norm(p(t('word', m))), 'word', m);
});

test('5.3 / 5.4 text: link and annotation marks do not change the words', () => {
  assert.equal(
    norm(p(t('see '), t('this page', 'link'), t('.'))),
    norm(p(t('see this page.'))),
  );
});

test('5.3 / 7.11 text with a strike mark contributes nothing', () => {
  assert.equal(norm(p(t('keep '), t('dropped', 'strike'), t(' this'))), 'keep this');
  assert.equal(norm(p(t('dropped', 'strike', 'strong'))), '');
});

test('5.3 / 7.11 removing struck text later changes nothing; striking text changes the result', () => {
  const struck = norm(p(t('A. '), t('B.', 'strike')));
  assert.equal(struck, norm(para('A. ')));
  assert.notEqual(struck, norm(para('A. B.')));
});

test('5.3.1 a text node whose text is not a string contributes nothing', () => {
  assert.equal(norm(p(t('a'), { type: 'text', text: 42 }, { type: 'text' }, t('b'))), 'ab');
});

test('5.3 hardBreak is one space', () => {
  assert.equal(norm(p(t('pay'), node('hardBreak'), t('by'))), 'pay by');
  assert.equal(norm(p(t('pay '), node('hardBreak'), t(' by'))), 'pay by');
});

test('5.3 mention: id only, display name and other attributes ignored', () => {
  const m = (text) => node('mention', { id: 'acc-1', text, userType: 'DEFAULT', accessLevel: '', localId: 'x' });
  assert.equal(norm(p(m('@Asha Verma'))), '\u27e6mention:acc-1\u27e7');
  assert.equal(norm(p(m('@Asha V.'))), '\u27e6mention:acc-1\u27e7');
  assert.notEqual(norm(p(node('mention', { id: 'acc-2' }))), norm(p(m('@x'))));
});

test('5.3 date: the timestamp string is copied, localId ignored', () => {
  assert.equal(norm(p(node('date', { timestamp: '1767225600000', localId: 'a' }))),
    '\u27e6date:1767225600000\u27e7');
  assert.notEqual(norm(p(node('date', { timestamp: '1' }))), norm(p(node('date', { timestamp: '2' }))));
});

test('5.3 status: label only, colour and style ignored', () => {
  assert.equal(norm(p(node('status', { text: 'DRAFT', color: 'neutral', style: '', localId: 'a' }))),
    '\u27e6status:DRAFT\u27e7');
  assert.equal(norm(p(node('status', { text: 'DRAFT', color: 'yellow' }))),
    '\u27e6status:DRAFT\u27e7');
  assert.notEqual(norm(p(node('status', { text: 'DRAFT' }))), norm(p(node('status', { text: 'APPROVED' }))));
});

test('5.3 emoji: shortName only; id and text ignored', () => {
  assert.equal(norm(p(node('emoji', { shortName: ':white_check_mark:', id: '2705', text: '✅' }))),
    '\u27e6emoji::white_check_mark:\u27e7');
  assert.notEqual(
    norm(p(node('emoji', { shortName: ':x:' }))),
    norm(p(node('emoji', { shortName: ':white_check_mark:' }))),
  );
});

test('5.3 inlineCard: url, or empty marker without one', () => {
  assert.equal(norm(p(node('inlineCard', { url: 'https://example.com/a', data: { x: 1 } }))),
    '\u27e6card:https://example.com/a\u27e7');
  assert.equal(norm(p(node('inlineCard', { data: {} }))), '\u27e6card:\u27e7');
  assert.equal(norm(p(node('inlineCard'))), '\u27e6card:\u27e7');
});

test('5.3 / 7.10 a smart link change is a change, a link mark re-target is not', () => {
  assert.notEqual(
    norm(p(node('inlineCard', { url: 'https://a.example' }))),
    norm(p(node('inlineCard', { url: 'https://b.example' }))),
  );
});

test('5.3 inlineExtension: type/key only, parameters and text ignored', () => {
  assert.equal(
    norm(p(node('inlineExtension', { extensionType: 'com.atlassian.confluence.macro.core', extensionKey: 'status', parameters: { id: 'gen-1' }, text: 'x' }))),
    '\u27e6ext:com.atlassian.confluence.macro.core/status\u27e7',
  );
});

test('5.3 mediaInline: constant marker', () => {
  assert.equal(norm(p(node('mediaInline', { id: 'abc', collection: 'c' }))), '\u27e6media:\u27e7');
});

test('5.3 placeholder contributes nothing', () => {
  assert.equal(norm(p(t('a'), node('placeholder', { text: 'Type here' }), t('b'))), 'ab');
});

// ---------- 5.3 block nodes ----------

test('5.3 paragraph, heading, codeBlock, caption, decisionItem: one block string each', () => {
  for (const type of ['paragraph', 'heading', 'codeBlock', 'caption', 'decisionItem']) {
    assert.equal(
      norm(node(type, { level: 2, language: 'js', state: 'DECIDED', localId: 'z' }, [t('a'), t(' b')])),
      'a b',
      type,
    );
  }
});

test('5.3 / 4.1 a heading inside a body reads like a paragraph, whatever its level', () => {
  assert.equal(norm(node('heading', { level: 3 }, [t('Sub')]), para('text')), 'Sub text');
  assert.equal(norm(node('heading', { level: 5 }, [t('Sub')])), norm(node('heading', {}, [t('Sub')])));
  assert.equal(norm(node('heading', { level: 'x' }, [t('Sub')])), 'Sub');
});

test('5.3 / 7.6 whitespace is collapsed inside code blocks', () => {
  assert.equal(norm(node('codeBlock', { language: 'yaml' }, [t('a:\n    b: 1\n')])), 'a: b: 1');
});

test('5.3 taskItem: state marker followed by inline content', () => {
  assert.equal(norm(node('taskItem', { state: 'TODO', localId: 'a' }, [t('Buy milk')])),
    '\u27e6task:TODO\u27e7Buy milk');
  assert.notEqual(
    norm(node('taskItem', { state: 'TODO' }, [t('Buy milk')])),
    norm(node('taskItem', { state: 'DONE' }, [t('Buy milk')])),
  );
});

test('5.3 blockTaskItem: marker is its own block string, then children', () => {
  assert.equal(
    norm(node('blockTaskItem', { state: 'DONE' }, [para('one'), para('two')])),
    '\u27e6task:DONE\u27e7 one two',
  );
});

test('5.3 wrapper nodes contribute only their children, in order', () => {
  const wrappers = ['bulletList', 'orderedList', 'taskList', 'decisionList', 'blockquote', 'panel', 'layoutSection',
    'layoutColumn', 'mediaGroup', 'mediaSingle', 'bodiedSyncBlock', 'listItem'];
  for (const type of wrappers) {
    assert.equal(
      norm(node(type, { order: 3, panelType: 'warning', width: 50, layout: 'wide', localId: 'q' }, [para('a'), para('b')])),
      'a b',
      type,
    );
  }
});

test('5.4 list style, start number and nesting depth are ignored; items and order count', () => {
  const bullets = node('bulletList', null, [li(para('A')), li(para('B'))]);
  const numbers = node('orderedList', { order: 7 }, [li(para('A')), li(para('B'))]);
  const nested = node('bulletList', null, [li(para('A'), node('bulletList', null, [li(para('B'))]))]);
  assert.equal(norm(bullets), 'A B');
  assert.equal(norm(numbers), 'A B');
  assert.equal(norm(nested), 'A B');
  const reversed = node('bulletList', null, [li(para('B')), li(para('A'))]);
  assert.notEqual(norm(reversed), norm(bullets));
  const added = node('bulletList', null, [li(para('A')), li(para('B')), li(para('C'))]);
  assert.notEqual(norm(added), norm(bullets));
});

test('5.3 expand and nestedExpand: title as a block string, then children', () => {
  assert.equal(norm(node('expand', { title: 'Details  here' }, [para('body')])), 'Details here body');
  assert.equal(norm(node('nestedExpand', { title: 'T' }, [para('body')])), 'T body');
});

test('5.3.1 an expand with no title contributes no title block', () => {
  assert.equal(norm(node('expand', {}, [para('body')])), 'body');
  assert.equal(norm(node('expand', null, [para('body')])), 'body');
});

test('5.3 extension: marker as its own block, parameters ignored', () => {
  assert.equal(
    norm(node('extension', { extensionType: 'com.atlassian.confluence.macro.core', extensionKey: 'jira', parameters: { macroParams: { jql: { value: 'x' } } }, layout: 'wide' })),
    '\u27e6ext:com.atlassian.confluence.macro.core/jira\u27e7',
  );
});

test('5.3 / 7.8 bodiedExtension: marker block, then children', () => {
  assert.equal(
    norm(node('bodiedExtension', { extensionType: 'a.b', extensionKey: 'note' }, [para('inside')])),
    '\u27e6ext:a.b/note\u27e7 inside',
  );
});

test('5.3 / 7.8 changing macro parameters is not detected; adding a macro is', () => {
  const m = (params) => node('extension', { extensionType: 'a', extensionKey: 'b', parameters: params });
  assert.equal(norm(m({ id: 1 })), norm(m({ id: 2 })));
  assert.notEqual(norm(para('x')), norm(para('x'), m({})));
});

test('5.3 / 7.9 media: constant marker, all attributes ignored', () => {
  const m = (id) => node('mediaSingle', { layout: 'center' }, [node('media', { id, type: 'file', collection: 'c' })]);
  assert.equal(norm(m('one')), '\u27e6media:\u27e7');
  assert.equal(norm(m('two')), norm(m('one')));
  assert.notEqual(norm(para('x')), norm(para('x'), m('one')));
});

test('5.3 mediaSingle caption text is kept next to the media marker', () => {
  assert.equal(
    norm(node('mediaSingle', null, [node('media', { id: 'a' }), node('caption', null, [t('Figure 1')])])),
    '\u27e6media:\u27e7 Figure 1',
  );
});

test('5.3 blockCard and embedCard: url marker', () => {
  assert.equal(norm(node('blockCard', { url: 'https://x.example', data: {} })), '\u27e6card:https://x.example\u27e7');
  assert.equal(norm(node('embedCard', { url: 'https://y.example', layout: 'wide' })), '\u27e6card:https://y.example\u27e7');
  assert.equal(norm(node('blockCard', {})), '\u27e6card:\u27e7');
});

test('5.3 syncBlock: resourceId marker', () => {
  assert.equal(norm(node('syncBlock', { resourceId: 'res-1', localId: 'a' })), '\u27e6sync:res-1\u27e7');
});

test('5.3 rule contributes nothing', () => {
  assert.equal(norm(para('a'), node('rule'), para('b')), 'a b');
});

// ---------- 5.3 tables and 7.7 ----------

const reqTable = (state3 = 'DRAFT') => table(
  row(hcell(para('ID')), hcell(para('Requirement')), hcell(para('Priority')), hcell(para('State'))),
  row(cell(para('REQ-1')), cell(para('Customers can pay by card.')), cell(para('Must')),
    cell(p(node('status', { text: 'APPROVED', color: 'green', localId: 'a' })))),
  row(cell(para('REQ-3')), cell(para('Customers can save a card.')), cell(para('Should')),
    cell(p(node('status', { text: state3, color: 'neutral' })))),
);

test('5.3 / 7.7 table: row marker before each row, cell marker before each cell', () => {
  assert.equal(
    norm(reqTable()),
    '\u241e\u241fID\u241fRequirement\u241fPriority\u241fState' +
    '\u241e\u241fREQ-1\u241fCustomers can pay by card.\u241fMust\u241f\u27e6status:APPROVED\u27e7' +
    '\u241e\u241fREQ-3\u241fCustomers can save a card.\u241fShould\u241f\u27e6status:DRAFT\u27e7',
  );
});

test('5.3 worked example: the first table rows of the fixture page', () => {
  const t1 = table(
    row(hcell(para('ID')), hcell(para('Requirement')), hcell(para('Priority')), hcell(para('State'))),
    row(cell(para('REQ-1')), cell(para('Customers can pay by card.')), cell(para('Must')),
      cell(p(node('status', { text: 'APPROVED', color: 'green' })))),
  );
  assert.equal(
    norm(t1),
    '\u241e\u241fID\u241fRequirement\u241fPriority\u241fState\u241e\u241fREQ-1\u241fCustomers can pay by card.\u241fMust\u241f\u27e6status:APPROVED\u27e7',
  );
});

test('5.3 worked example: mention and date sentence', () => {
  const para10 = p(
    t('Refund approvals are owned by '),
    node('mention', { id: 'fixture-account-asha', text: '@Asha Verma', localId: 'm' }),
    t('. The policy takes effect on '),
    node('date', { timestamp: '1767225600000' }),
    t('.'),
  );
  assert.equal(
    norm(para10),
    'Refund approvals are owned by \u27e6mention:fixture-account-asha\u27e7. The policy takes effect on \u27e6date:1767225600000\u27e7.',
  );
});

test('5.3 table: several paragraphs in one cell join with one space', () => {
  assert.equal(norm(table(row(cell(para('a'), para('b'))))), '\u241e\u241fa b');
});

test('5.3 / 5.4 table attributes and header-versus-normal cells are ignored', () => {
  const a = node('table', { layout: 'wide', width: 900, isNumberColumnEnabled: true, localId: '1' },
    [row(node('tableHeader', { colwidth: [100], background: '#fff', colspan: 1, rowspan: 1 }, [para('H')]))]);
  const b = node('table', { layout: 'default' }, [row(cell(para('H')))]);
  assert.equal(norm(a), norm(b));
});

test('7.7 a row whose cells are all empty is dropped; an empty column is a change', () => {
  const base = table(row(cell(para('a')), cell(para('b'))));
  const withEmptyRow = table(row(cell(para('a')), cell(para('b'))), row(cell(p()), cell(p())));
  assert.equal(norm(withEmptyRow), norm(base));
  const withEmptyColumn = table(row(cell(para('a')), cell(para('b')), cell(p())));
  assert.notEqual(norm(withEmptyColumn), norm(base));
});

test('7.7 / 5.5 moving text to another cell, even past empty cells, is a change', () => {
  const a = table(row(cell(para('x')), cell(p()), cell(p())));
  const b = table(row(cell(p()), cell(p()), cell(para('x'))));
  assert.notEqual(norm(a), norm(b));
});

test('7.7 a table with no non-empty row contributes nothing', () => {
  assert.equal(norm(table(row(cell(p())))), '');
  assert.equal(norm(table()), '');
});

test('7.7 editing one cell changes the text', () => {
  assert.notEqual(norm(reqTable('DRAFT')), norm(reqTable('APPROVED')));
});

test('5.2 a table is one block string, so it joins its neighbours with a single space', () => {
  assert.equal(norm(para('before'), table(row(cell(para('x')))), para('after')), 'before \u241e\u241fx after');
});

test('5.4 a heading inside a table cell is read like a paragraph (4.1)', () => {
  assert.equal(norm(table(row(cell(node('heading', { level: 2 }, [t('Title')]))))), '\u241e\u241fTitle');
});

// ---------- 5.3.1 open cases ----------

test('5.3.1 a missing attribute becomes the empty string', () => {
  assert.equal(norm(p(node('mention', {}))), '\u27e6mention:\u27e7');
  assert.equal(norm(p(node('mention'))), '\u27e6mention:\u27e7');
  assert.equal(norm(p(node('status', {}))), '\u27e6status:\u27e7');
  assert.equal(norm(p(node('date', {}))), '\u27e6date:\u27e7');
  assert.equal(norm(p(node('emoji', {}))), '\u27e6emoji:\u27e7');
  assert.equal(norm(node('taskItem', {}, [t('x')])), '\u27e6task:\u27e7x');
  assert.equal(norm(node('extension', { extensionType: 'a' })), '\u27e6ext:a/\u27e7');
  assert.equal(norm(node('syncBlock', {})), '\u27e6sync:\u27e7');
});

test('5.3.1 numbers and booleans are converted with String(); other values count as missing', () => {
  assert.equal(norm(p(node('date', { timestamp: 1767225600000 }))), '\u27e6date:1767225600000\u27e7');
  assert.equal(norm(p(node('status', { text: true }))), '\u27e6status:true\u27e7');
  assert.equal(norm(p(node('mention', { id: null }))), '\u27e6mention:\u27e7');
  assert.equal(norm(p(node('mention', { id: { a: 1 } }))), '\u27e6mention:\u27e7');
  assert.equal(norm(p(node('mention', { id: ['x'] }))), '\u27e6mention:\u27e7');
});

test('5.3.1 an unknown block with inline children is one block string', () => {
  assert.equal(
    norm({ type: 'futureBlock', content: [t('he'), t('llo', 'strong'), node('mention', { id: 'a' })] }),
    'hello\u27e6mention:a\u27e7',
  );
  // two blocks side by side stay separate by comparison:
  assert.equal(norm({ type: 'futureBlock', content: [t('a'), t('b')] }), 'ab');
});

test('5.3.1 an unknown block with only block children reads each child as a block', () => {
  assert.equal(norm({ type: 'futureBlock', content: [para('a'), para('b')] }), 'a b');
});

test('5.3 / 5.3.1 unknown node: string text, else children, else a node marker', () => {
  assert.equal(norm({ type: 'newThing', text: 'Hi  there' }), 'Hi there');
  assert.equal(norm({ type: 'newThing', content: [para('inner')] }), 'inner');
  assert.equal(norm({ type: 'newThing' }), '\u27e6node:newThing\u27e7');
  assert.equal(norm({ type: 'newThing', attrs: { localId: 'q', foo: 'bar' } }), '\u27e6node:newThing\u27e7');
});

test('5.3.1 an unknown inline node follows the same three steps', () => {
  assert.equal(norm(p(t('a'), { type: 'newInline', text: 'B' }, t('c'))), 'aBc');
  assert.equal(norm(p(t('a'), { type: 'newInline', content: [t('X'), t('Y')] }, t('c'))), 'aXYc');
  assert.equal(norm(p(t('a'), { type: 'newInline' }, t('c'))), 'a\u27e6node:newInline\u27e7c');
});

test('5.3.1 the unknown node type name goes through cleanText', () => {
  assert.equal(norm({ type: 'we\u200bird\u27e6' }), '\u27e6node:weird\u27e7');
});

test('3 normalise never throws on odd input', () => {
  assert.doesNotThrow(() => norm({ type: 'paragraph' }, { type: 'bulletList' }, { type: 'table' }, {}, { type: 5 }));
  assert.doesNotThrow(() => norm(null, 'str', 7));
  assert.doesNotThrow(() => normalise({ body: [] }));
  assert.doesNotThrow(() => normalise({}));
});

// ---------- 5.4 / 5.5 summary checks ----------

test('5.4 block marks (alignment, indentation, breakout) and localId are ignored', () => {
  const plain = para('Same words');
  const dressed = {
    type: 'paragraph',
    attrs: { localId: 'abc' },
    marks: [{ type: 'alignment', attrs: { align: 'center' } }, { type: 'indentation', attrs: { level: 2 } }],
    content: [t('Same words')],
  };
  assert.equal(norm(dressed), norm(plain));
});

test('5.5 case, punctuation, digits and word order all count', () => {
  assert.notEqual(norm(para('MUST pay')), norm(para('must pay')));
  assert.notEqual(norm(para('within 30 days')), norm(para('within 14 days')));
  assert.notEqual(norm(para('end.')), norm(para('end')));
  assert.notEqual(norm(para('a b')), norm(para('b a')));
});

test('5.5 sub-heading text inside a pinned section counts; its level does not', () => {
  const h = (level, text) => node('heading', { level }, [t(text)]);
  assert.equal(norm(h(3, 'Partial refunds'), para('x')), norm(h(4, 'Partial refunds'), para('x')));
  assert.notEqual(norm(h(3, 'Partial refunds'), para('x')), norm(h(3, 'Partial returns'), para('x')));
});

test('5.5 expand title counts', () => {
  assert.notEqual(
    norm(node('expand', { title: 'A' }, [para('x')])),
    norm(node('expand', { title: 'B' }, [para('x')])),
  );
});

test('5 determinism: same input gives the same output on repeated calls', () => {
  const s = sec(reqTable(), para('x'));
  assert.equal(normalise(s), normalise(s));
  assert.equal(hashSection(s), hashSection(s));
});
