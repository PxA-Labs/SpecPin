import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inventoryAdf, formatInventoryLine, KNOWN_NODE_TYPES, KNOWN_MARK_TYPES, KNOWN_ATTRS } from '../../../src/core/adf-inventory.js';
import { normalise } from '../../../src/engine/index.js';
import { readCase } from './fakes.js';

const doc = (...content) => ({ type: 'doc', content });
const para = (text, marks) => ({ type: 'paragraph', content: [{ type: 'text', text, ...(marks ? { marks } : {}) }] });

test('counts nodes, depth, types and marks on a fixture', () => {
  const inv = inventoryAdf(readCase('01-edit-sentence-in-pinned-section', 'before.adf.json'));
  assert.ok(inv.nodes > 10);
  assert.ok(inv.maxDepth >= 3);
  assert.equal(inv.nodeTypes.doc, 1);
  assert.ok(inv.nodeTypes.heading >= 3);
  assert.deepEqual(inv.unknownNodeTypes, []);
  assert.equal(inv.invalidNames, 0);
});

test('exact counts on a small document', () => {
  const inv = inventoryAdf(doc(
    { type: 'heading', attrs: { level: 2, localId: 'x' }, content: [{ type: 'text', text: 'Secret title' }] },
    para('Hello', [{ type: 'strong' }, { type: 'link', attrs: { href: 'https://secret.example' } }])
  ));
  assert.equal(inv.nodes, 5);
  assert.equal(inv.maxDepth, 3);
  assert.deepEqual(inv.nodeTypes, { doc: 1, heading: 1, text: 2, paragraph: 1 });
  assert.deepEqual(inv.markTypes, { strong: 1, link: 1 });
  assert.deepEqual(inv.attrNames, { heading: ['level', 'localId'] });
  assert.deepEqual(inv.markAttrNames, { link: ['href'] });
  assert.deepEqual(inv.unlistedAttrs, {});
});

test('an unknown node type, mark type and attribute are reported', () => {
  const inv = inventoryAdf(doc(
    { type: 'fancyWidget', attrs: { colour: 'red' }, content: [] },
    { type: 'paragraph', attrs: { newThing: 1 }, content: [{ type: 'text', text: 'x', marks: [{ type: 'sparkle' }] }] }
  ));
  assert.deepEqual(inv.unknownNodeTypes, ['fancyWidget']);
  assert.deepEqual(inv.unknownMarkTypes, ['sparkle']);
  assert.deepEqual(inv.unlistedAttrs, { fancyWidget: ['colour'], paragraph: ['newThing'] });
});

test('a type or attribute name with spaces is dropped and counted', () => {
  const inv = inventoryAdf(doc(
    { type: 'Refund policy text', attrs: { 'a b': 1, ok: 2 }, content: [] },
    { type: 'x'.repeat(41) },
    { type: 'paragraph', content: [{ type: 'text', text: 't', marks: [{ type: 'bad mark' }] }] }
  ));
  assert.equal(inv.invalidNames, 3); // two types and one mark. Attributes of an invalid type are not read.
  assert.ok(!JSON.stringify(inv).includes('Refund'));
  assert.ok(!('Refund policy text' in inv.nodeTypes));
});

test('at most 100 distinct names per map', () => {
  const nodes = Array.from({ length: 150 }, (_, i) => ({ type: `type${i}` }));
  const inv = inventoryAdf(doc(...nodes));
  assert.equal(Object.keys(inv.nodeTypes).length, 100);
  assert.equal(inv.unknownNodeTypes.length, 100);
  assert.ok(inv.invalidNames >= 50);
});

test('attribute values and text never appear in the line', () => {
  const page = readCase('01-edit-sentence-in-pinned-section', 'after.adf.json');
  const line = formatInventoryLine('98765', 2, inventoryAdf(page));
  assert.match(line, /^\[specpin\] adf-inventory \{"pageId":"98765","version":2,"nodes":\d+/);
  for (const word of ['Refunds', 'Payment methods', 'Checkout', '14 days', 'Requirements']) {
    assert.ok(!line.includes(word), `leaks ${word}`);
  }
  assert.ok(!line.includes('fixture-account')); // a mention id is an attribute VALUE
});

test('a very deep document does not overflow the stack', () => {
  let node = { type: 'paragraph' };
  for (let i = 0; i < 50000; i++) node = { type: 'blockquote', content: [node] };
  const inv = inventoryAdf(doc(node));
  assert.equal(inv.maxDepth, 50002);
});

test('never throws and returns zero counts for non-documents', () => {
  for (const bad of [null, undefined, 5, 'x', [], true]) {
    const inv = inventoryAdf(bad);
    assert.equal(inv.nodes, 0);
    assert.deepEqual(inv.nodeTypes, {});
  }
  const hostile = { type: 'doc', content: [null, 3, 'x', { type: 7, marks: 'no', attrs: [] }, { get type() { throw new Error('x'); } }] };
  assert.doesNotThrow(() => inventoryAdf(hostile));
});

test('does not change its argument', () => {
  const d = doc(para('x', [{ type: 'strong' }]));
  const copy = structuredClone(d);
  inventoryAdf(d);
  assert.deepEqual(d, copy);
});

test('every KNOWN_ATTRS key is a KNOWN_NODE_TYPE; marks list has no duplicates', () => {
  for (const key of Object.keys(KNOWN_ATTRS)) assert.ok(KNOWN_NODE_TYPES.includes(key), key);
  assert.equal(new Set(KNOWN_NODE_TYPES).size, KNOWN_NODE_TYPES.length);
  assert.equal(new Set(KNOWN_MARK_TYPES).size, KNOWN_MARK_TYPES.length);
});

// The list is a copy of the engine's allow-list (the engine must not be edited). If the two
// drift apart, these tests fail (stage-3-app.md section 12).
const STRUCTURAL = ['doc', 'tableRow', 'tableHeader', 'tableCell'];

test('drift: the engine knows every listed type (no ⟦node: marker)', () => {
  for (const type of KNOWN_NODE_TYPES.filter((t) => !STRUCTURAL.includes(t))) {
    assert.ok(!normalise({ body: [{ type }] }).includes('⟦node:'), `engine does not know "${type}"`);
  }
});

test('drift: a made-up type is unknown to the engine (marker present)', () => {
  assert.ok(normalise({ body: [{ type: 'madeUpNodeType' }] }).includes('⟦node:'));
});
