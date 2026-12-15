// Checks the fixtures themselves (contract 9.5). The engine is NOT called.
//
// Why this file exists: while the engine is a stub, the acceptance runner
// (run.test.js) reports every case as `todo`. Without these checks a typo in a
// fixture would go unnoticed until stage 2. These tests are real and must pass
// in stage 1.
//
// A broken folder fails its own tests. It does not stop the others.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const CASES_DIR = join(dirname(fileURLToPath(import.meta.url)), 'cases');
const FILES = ['before.adf.json', 'after.adf.json', 'pins.json', 'expected.json'];
const VERDICTS = ['unchanged', 'changed', 'renamed', 'moved', 'removed'];
const FORMATTING_ONLY = ['02', '03', '04'];
const EXPECTED_NAMES = [
  '01-edit-sentence-in-pinned-section',
  '02-bold-italic-colour-only',
  '03-whitespace-and-paragraph-breaks',
  '04-volatile-and-presentational-attributes',
  '05-edit-and-add-unpinned-sections',
  '06-rename-pinned-heading',
  '07-move-section-under-another-heading',
  '08-delete-pinned-section',
  '09-table-cell-edit',
  '10-list-item-added',
  '11-duplicate-headings-edit-second',
  '12-subsection-edit-flags-parent-pins',
];
// `description` is an optional human label. Every other key is required.
const EXPECTED_KEYS = ['case', 'edit', 'formattingOnly', 'verdicts', 'newPaths', 'flaggedIssues', 'reason'];
const OPTIONAL_KEYS = ['description'];


// Contract 9.3: the page object is the same in every case.
const EXPECTED_PAGE = { id: 'fixture-page-1', title: 'Checkout specification', beforeVersion: 1, afterVersion: 2 };
const PIN_KEYS = ['issueKey', 'occurrence', 'path', 'pinId'];

// Contract table 8.2: the six pins, and which pins each case uses.
const PIN_TABLE = {
  P1: { issueKey: 'SPEC-1', path: ['Checkout', 'Payment methods'], occurrence: 1 },
  P2: { issueKey: 'SPEC-2', path: ['Checkout', 'Refunds'], occurrence: 1 },
  P3: { issueKey: 'SPEC-3', path: ['Requirements'], occurrence: 1 },
  P4: { issueKey: 'SPEC-4', path: ['Checkout'], occurrence: 1 },
  P5: { issueKey: 'SPEC-5', path: ['Edge cases', 'Example'], occurrence: 1 },
  P6: { issueKey: 'SPEC-6', path: ['Edge cases', 'Example'], occurrence: 2 },
};
/** Pin ids per case number (contract 8.2, sentence under the table). */
function expectedPinIds(num) {
  if (num === '11') return ['P3', 'P5', 'P6'];
  if (num === '12') return ['P1', 'P2', 'P3', 'P4'];
  return ['P1', 'P2', 'P3'];
}

/** Plain text of an ADF node, without the engine. Only used to read heading titles. */
function plainText(node) {
  if (typeof node.text === 'string') return node.text;
  return (node.content ?? []).map(plainText).join('');
}

/**
 * Heading paths of a page, with their occurrence numbers (contract 4.3).
 * Walks the TOP-LEVEL headings only, with a stack. The fixture has no layouts,
 * so this is enough, and it keeps the test independent of the engine.
 * Titles are trimmed and whitespace-collapsed, nothing more.
 */
function headingPaths(doc) {
  const stack = []; // [{ level, title }]
  const seen = new Map(); // JSON path -> count
  const out = [];
  for (const node of doc.content) {
    if (node.type !== 'heading') continue;
    const level = node.attrs?.level;
    const title = plainText(node).replace(/\s+/g, ' ').trim();
    if (!title) continue;
    while (stack.length > 0 && stack[stack.length - 1].level >= level) stack.pop();
    stack.push({ level, title });
    const path = stack.map((h) => h.title);
    const key = JSON.stringify(path);
    const occurrence = (seen.get(key) ?? 0) + 1;
    seen.set(key, occurrence);
    out.push({ path, occurrence });
  }
  return out;
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;

function load(name, file) {
  const path = join(CASES_DIR, name, file);
  assert.ok(existsSync(path), `${name}: missing file ${file}`);
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (err) {
    assert.fail(`${name}: ${file} is not valid JSON (${err.message})`);
  }
}

const onDisk = existsSync(CASES_DIR)
  ? readdirSync(CASES_DIR).filter((n) => statSync(join(CASES_DIR, n)).isDirectory()).sort()
  : [];

test('there are exactly 12 case folders with the contract names', () => {
  assert.deepStrictEqual(onDisk, EXPECTED_NAMES);
});

let baseline = null;

// Run the per-case checks over the contract names, so a missing folder fails loudly.
for (const name of EXPECTED_NAMES) {
  const num = name.slice(0, 2);

  test(`fixture ${name}: files, documents and shapes`, () => {
    assert.ok(existsSync(join(CASES_DIR, name)), `${name}: folder is missing`);
    assert.deepStrictEqual(
      readdirSync(join(CASES_DIR, name)).sort(),
      [...FILES].sort(),
      `${name}: folder must hold exactly the four files`,
    );

    const before = load(name, 'before.adf.json');
    const after = load(name, 'after.adf.json');
    const pinsFile = load(name, 'pins.json');
    const expected = load(name, 'expected.json');

    for (const [label, doc] of [['before', before], ['after', after]]) {
      assert.ok(isObj(doc), `${name}: ${label} must be an object`);
      assert.equal(doc.version, 1, `${name}: ${label}.version must be 1`);
      assert.equal(doc.type, 'doc', `${name}: ${label}.type must be "doc"`);
      assert.ok(Array.isArray(doc.content), `${name}: ${label}.content must be an array`);
    }

    // All before files are identical to the first one read.
    if (baseline === null) baseline = before;
    assert.deepStrictEqual(before, baseline, `${name}: before.adf.json differs from the other cases`);
    assert.notDeepStrictEqual(after, before, `${name}: after.adf.json is identical to before.adf.json`);

    // pins.json shape (9.3)
    assert.ok(isObj(pinsFile), `${name}: pins.json must be an object`);
    assert.ok(isObj(pinsFile.page), `${name}: pins.json needs a "page" object`);
    assert.deepStrictEqual(pinsFile.page, EXPECTED_PAGE, `${name}: "page" must equal the object in contract 9.3`);
    assert.deepStrictEqual(Object.keys(pinsFile).sort(), ['page', 'pins'], `${name}: pins.json holds exactly "page" and "pins"`);
    assert.ok(Array.isArray(pinsFile.pins) && pinsFile.pins.length >= 1, `${name}: pins must be a non-empty array`);
    const ids = new Set();
    for (const pin of pinsFile.pins) {
      assert.ok(isStr(pin.pinId), `${name}: every pin needs a pinId`);
      assert.ok(!ids.has(pin.pinId), `${name}: duplicate pinId ${pin.pinId}`);
      ids.add(pin.pinId);
      assert.ok(isStr(pin.issueKey), `${name}: ${pin.pinId} needs an issueKey`);
      assert.ok(
        Array.isArray(pin.path) && pin.path.length > 0 && pin.path.every(isStr),
        `${name}: ${pin.pinId} path must be a non-empty array of strings`,
      );
      assert.ok(Number.isInteger(pin.occurrence) && pin.occurrence >= 1, `${name}: ${pin.pinId} needs an integer occurrence >= 1`);
      assert.equal('hash' in pin, false, `${name}: ${pin.pinId} must not carry a hash`);
      // Exact key set of a pin (9.3): nothing missing, nothing extra.
      assert.deepStrictEqual(Object.keys(pin).sort(), PIN_KEYS, `${name}: ${pin.pinId} must have exactly the keys ${PIN_KEYS}`);
    }

    // The pin ids of this case, in order, and each pin equals its row in 8.2.
    assert.deepStrictEqual(
      pinsFile.pins.map((p) => p.pinId),
      expectedPinIds(num),
      `${name}: pin ids must be ${expectedPinIds(num)} (contract 8.2)`,
    );
    for (const pin of pinsFile.pins) {
      const { issueKey, path, occurrence } = PIN_TABLE[pin.pinId];
      assert.deepStrictEqual(
        { issueKey: pin.issueKey, path: pin.path, occurrence: pin.occurrence },
        { issueKey, path, occurrence },
        `${name}: ${pin.pinId} differs from its row in contract 8.2`,
      );
    }

    // Each pin's path and occurrence must exist in before.adf.json (no engine used).
    const available = headingPaths(before).map((h) => JSON.stringify(h));
    for (const pin of pinsFile.pins) {
      const wanted = JSON.stringify({ path: pin.path, occurrence: pin.occurrence });
      assert.ok(available.includes(wanted), `${name}: ${pin.pinId} path ${JSON.stringify(pin.path)} (occurrence ${pin.occurrence}) is not a heading path in before.adf.json`);
    }

    // expected.json shape (9.4)
    assert.ok(isObj(expected), `${name}: expected.json must be an object`);
    const keys = Object.keys(expected);
    for (const k of EXPECTED_KEYS) assert.ok(keys.includes(k), `${name}: expected.json lacks "${k}"`);
    for (const k of keys) {
      assert.ok(EXPECTED_KEYS.includes(k) || OPTIONAL_KEYS.includes(k), `${name}: unexpected key "${k}" in expected.json`);
    }
    assert.equal(expected.case, name, `${name}: "case" must equal the folder name`);
    assert.ok(isStr(expected.edit), `${name}: "edit" must be a non-empty string`);
    assert.ok(isStr(expected.reason), `${name}: "reason" must be a non-empty string`);
    assert.equal(typeof expected.formattingOnly, 'boolean', `${name}: "formattingOnly" must be a boolean`);
    assert.ok(isObj(expected.verdicts), `${name}: "verdicts" must be an object`);
    assert.ok(isObj(expected.newPaths), `${name}: "newPaths" must be an object`);
    assert.ok(Array.isArray(expected.flaggedIssues), `${name}: "flaggedIssues" must be an array`);

    // verdicts: same keys as pins, valid values
    assert.deepStrictEqual(
      Object.keys(expected.verdicts).sort(),
      [...ids].sort(),
      `${name}: verdicts keys must equal the pin ids`,
    );
    for (const [id, v] of Object.entries(expected.verdicts)) {
      assert.ok(VERDICTS.includes(v), `${name}: ${id} has invalid verdict "${v}"`);
    }

    // newPaths: exactly the renamed and moved pins
    const moved = Object.entries(expected.verdicts)
      .filter(([, v]) => v === 'renamed' || v === 'moved')
      .map(([id]) => id)
      .sort();
    assert.deepStrictEqual(Object.keys(expected.newPaths).sort(), moved, `${name}: newPaths keys must be the renamed and moved pins`);
    for (const [id, p] of Object.entries(expected.newPaths)) {
      assert.ok(Array.isArray(p) && p.length > 0 && p.every(isStr), `${name}: newPaths.${id} must be a non-empty array of strings`);
    }

    // flaggedIssues derived from verdicts, sorted
    const derived = [
      ...new Set(
        pinsFile.pins
          .filter((p) => expected.verdicts[p.pinId] === 'changed' || expected.verdicts[p.pinId] === 'removed')
          .map((p) => p.issueKey),
      ),
    ].sort();
    assert.deepStrictEqual(expected.flaggedIssues, derived, `${name}: flaggedIssues must equal the issue keys of changed and removed pins, sorted`);

    // formattingOnly only on 02-04, and then everything is unchanged
    assert.equal(expected.formattingOnly, FORMATTING_ONLY.includes(num), `${name}: formattingOnly is wrong for case ${num}`);
    if (expected.formattingOnly) {
      for (const [id, v] of Object.entries(expected.verdicts)) {
        assert.equal(v, 'unchanged', `${name}: ${id} must be "unchanged" in a formatting-only case`);
      }
    }
  });
}
