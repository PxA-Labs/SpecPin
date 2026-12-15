// The sample page against the real engine (stage-4.md 6, G21, 14.1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sectionise, hashSection, comparePage } from '../../../src/engine/index.js';
import {
  buildSampleDoc, nextVariant, stepMessage, findSampleSections, sampleTitleWithTime, rankSpaces,
  INITIAL_VARIANT, SAMPLE_TITLE, SAMPLE_STEPS, REFUND_DAYS, MAX_SPACE_TRIES,
} from '../../../src/core/sample-doc.js';

function pinsOf(doc) {
  const sections = sectionise(doc);
  return findSampleSections(sections).map((index, i) => {
    const s = sections[index];
    return { pinId: `p${i}`, path: s.path, occurrence: s.occurrence, hash: hashSection(s) };
  });
}

test('the page has six sections, and the two pinned ones are at 2 and 3', () => {
  const sections = sectionise(buildSampleDoc(INITIAL_VARIANT));
  assert.equal(sections.length, 6);
  assert.deepEqual(findSampleSections(sections), [2, 3]);
  assert.deepEqual(sections[2].path, ['Refunds']);
  assert.deepEqual(sections[3].path, ['Delivery']);
});

test('findSampleSections: null when a heading is missing or renamed', () => {
  const doc = buildSampleDoc(INITIAL_VARIANT);
  const without = { ...doc, content: doc.content.filter((n) => n.type !== 'heading' || n.content[0].text !== 'Delivery') };
  assert.equal(findSampleSections(sectionise(without)), null);
  assert.equal(findSampleSections([]), null);
  const renamed = structuredClone(doc);
  renamed.content.find((n) => n.type === 'heading' && n.content[0].text === 'Refunds').content[0].text = 'Refunds (pinned)';
  assert.equal(findSampleSections(sectionise(renamed)), null);
});

test('the engine says what the contract says, for all 24 combinations and requirement 0 to 5', () => {
  const pins = pinsOf(buildSampleDoc(INITIAL_VARIANT));
  let checked = 0;
  for (const formatting of [false, true]) {
    for (const otherSection of [false, true]) {
      for (let requirement = 0; requirement <= 5; requirement += 1) {
        const after = buildSampleDoc({ formatting, otherSection, requirement });
        const [refunds, delivery] = comparePage(null, after, pins);
        assert.equal(delivery.verdict, 'unchanged', `delivery ${formatting} ${otherSection} ${requirement}`);
        const expected = requirement % REFUND_DAYS.length !== 0 ? 'changed' : 'unchanged';
        assert.equal(refunds.verdict, expected, `refunds ${formatting} ${otherSection} ${requirement}`);
        checked += 1;
      }
    }
  }
  assert.equal(checked, 24);
});

test('the formatting variant really differs in the document but not in meaning', () => {
  const plain = buildSampleDoc(INITIAL_VARIANT);
  const formatted = buildSampleDoc({ ...INITIAL_VARIANT, formatting: true });
  assert.notDeepEqual(plain, formatted);
  assert.ok(JSON.stringify(formatted).includes('"strong"'));
  assert.ok(JSON.stringify(formatted).includes('"em"'));
});

test('the page uses only the allowed node types and adds no localId', () => {
  const allowed = new Set(['doc', 'panel', 'paragraph', 'text', 'heading', 'bulletList', 'orderedList', 'listItem', 'table', 'tableRow', 'tableHeader', 'tableCell']);
  const walk = (node) => {
    assert.ok(allowed.has(node.type), node.type);
    for (const m of node.marks ?? []) assert.ok(['strong', 'em'].includes(m.type));
    for (const child of node.content ?? []) walk(child);
  };
  walk(buildSampleDoc({ formatting: true, otherSection: true, requirement: 3 }));
  assert.ok(!JSON.stringify(buildSampleDoc(INITIAL_VARIANT)).includes('localId'));
});

test('nextVariant: each step, the wrap-around, an unknown step, no mutation', () => {
  const v = { ...INITIAL_VARIANT };
  assert.deepEqual(nextVariant(v, 'formatting'), { formatting: true, otherSection: false, requirement: 0 });
  assert.deepEqual(nextVariant(v, 'other-section'), { formatting: false, otherSection: true, requirement: 0 });
  assert.deepEqual(nextVariant(v, 'requirement'), { formatting: false, otherSection: false, requirement: 1 });
  assert.deepEqual(v, INITIAL_VARIANT);
  assert.equal(nextVariant({ ...v, requirement: 4 }, 'requirement').requirement, 0);
  assert.throws(() => nextVariant(v, 'nope'), { code: 'VALIDATION', details: { field: 'step' } });
});

test('two steps in a row never give the same document', () => {
  for (const step of SAMPLE_STEPS) {
    let variant = { ...INITIAL_VARIANT };
    for (let i = 0; i < 6; i += 1) {
      const next = nextVariant(variant, step);
      assert.notEqual(JSON.stringify(buildSampleDoc(variant)), JSON.stringify(buildSampleDoc(next)), `${step} ${i}`);
      variant = next;
    }
  }
});

test('stepMessage and sampleTitleWithTime', () => {
  assert.equal(stepMessage('formatting'), 'SpecPin sample: formatting-only edit');
  assert.equal(stepMessage('other-section'), 'SpecPin sample: edit to a section that is not pinned');
  assert.equal(stepMessage('requirement'), 'SpecPin sample: requirement changed');
  assert.throws(() => stepMessage('x'), { code: 'VALIDATION' });
  assert.equal(sampleTitleWithTime('2026-12-16T09:30:00.123Z'), `${SAMPLE_TITLE} (2026-12-16 09:30:00)`);
});

test('rankSpaces: own personal first, others left out, at most three, empty', () => {
  const spaces = [
    { id: '1', type: 'global', ownerId: 'x' },
    { id: '2', type: 'personal', ownerId: 'other' },
    { id: '3', type: 'system', ownerId: null },
    { id: '4', type: 'personal', ownerId: 'me' },
    { id: '5', type: 'collaboration', ownerId: null },
    { id: '6', type: 'knowledge_base', ownerId: null },
    { id: '7', type: 'global', ownerId: null },
  ];
  assert.deepEqual(rankSpaces(spaces, 'me'), ['4', '1', '5']);
  assert.equal(rankSpaces(spaces, 'me').length, MAX_SPACE_TRIES);
  assert.deepEqual(rankSpaces(spaces.slice(1, 3), 'me'), []);
  assert.deepEqual(rankSpaces([], 'me'), []);
});
