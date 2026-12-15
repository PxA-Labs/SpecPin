// SpecPin acceptance runner.
//
// What it does: finds every folder under ./cases, loads before.adf.json,
// after.adf.json, pins.json and expected.json, calls the engine's comparePage,
// and checks the answer against expected.json. A last test prints a scorecard
// and applies the pass line from docs/contracts/README.md section 8.5.
//
// WHO DECIDES THE EXIT CODE (contract 8.5 and 9.6, "decided by default, team
// may overrule"): the scorecard test alone. A case that is merely wrong is
// reported loudly (t.diagnostic and the scorecard) but does not fail its own
// test, so 10 of 12 can be green. Real errors still fail their own test: an
// unreadable case folder, an engine that cannot load, any engine error other
// than 'not implemented'.
//
// Design choices, with reasons:
// - Cases are discovered, not listed. Other people add case folders. The runner
//   must pick them up without an edit here.
// - A broken case folder fails ONE test with a clear message. It never stops the
//   other cases from running.
// - While the engine is a stub (it throws exactly 'not implemented') the tests
//   are marked `todo`, so `main` stays green (contract 9.6).
// - SPECPIN_STRICT=1 turns that allowance off: 'not implemented' then fails the
//   case and the scorecard says FAIL. Use it in CI for any branch that claims the
//   engine is done:   SPECPIN_STRICT=1 npm test
// - Partly implemented is a FAILURE, not a todo. The scorecard is only `todo`
//   when ALL cases throw 'not implemented'. A half-built engine must not look green.
// - Inputs are deep-frozen before the call. The contract says the engine never
//   changes its arguments; a frozen object turns a silent mutation into an error.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const CASES_DIR = join(HERE, 'cases');

/** Number of cases the contract promises (section 8.3). */
const EXPECTED_CASE_COUNT = 12;
/** At least this many cases must be correct (section 8.5). */
const PASS_LINE = 10;
const NOT_IMPLEMENTED = 'not implemented';
const STRICT = process.env.SPECPIN_STRICT === '1';
const FILES = ['before.adf.json', 'after.adf.json', 'pins.json', 'expected.json'];

// --- Load the engine without letting a load error crash the whole file. ---
let engine = null;
let engineLoadError = null;
try {
  engine = await import('../../src/engine/index.js');
} catch (err) {
  engineLoadError = err;
}

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) deepFreeze(value[key]);
  }
  return value;
}

function discoverCases() {
  if (!existsSync(CASES_DIR)) return [];
  return readdirSync(CASES_DIR)
    .filter((name) => statSync(join(CASES_DIR, name)).isDirectory())
    .sort();
}

/** Read the four files. Throws an Error that names the file when one is bad. */
function loadCase(name) {
  const dir = join(CASES_DIR, name);
  const data = {};
  for (const file of FILES) {
    const path = join(dir, file);
    if (!existsSync(path)) throw new Error(`${name}: missing file ${file}`);
    try {
      data[file] = JSON.parse(readFileSync(path, 'utf8'));
    } catch (err) {
      throw new Error(`${name}: ${file} is not valid JSON (${err.message})`);
    }
  }
  const { 'pins.json': pinsFile, 'expected.json': expected } = data;
  if (!pinsFile || !Array.isArray(pinsFile.pins) || pinsFile.pins.length === 0) {
    throw new Error(`${name}: pins.json needs a non-empty "pins" array`);
  }
  if (!expected || typeof expected.verdicts !== 'object' || expected.verdicts === null) {
    throw new Error(`${name}: expected.json needs a "verdicts" object`);
  }
  return {
    name,
    before: data['before.adf.json'],
    after: data['after.adf.json'],
    pins: pinsFile.pins,
    expected,
  };
}

/** Which issue keys are flagged, given pins and the engine's results. */
function flaggedIssueKeys(pins, resultsById) {
  const keys = new Set();
  for (const pin of pins) {
    if (resultsById.get(pin.pinId)?.flag === true) keys.add(pin.issueKey);
  }
  return [...keys].sort();
}

/**
 * Compare the engine's answer with expected.json (contract 8.5).
 * Returns a list of plain-English problems. Empty list means the case is correct.
 */
function judge(c, results) {
  const problems = [];
  if (!Array.isArray(results)) {
    return [`comparePage returned ${typeof results}, expected an array`];
  }
  if (results.length !== c.pins.length) {
    problems.push(`expected ${c.pins.length} results, got ${results.length}`);
  }
  const byId = new Map(results.map((r) => [r?.pinId, r]));
  const { verdicts, newPaths = {} } = c.expected;

  for (const pin of c.pins) {
    const got = byId.get(pin.pinId);
    if (!got) {
      problems.push(`${pin.pinId}: no result returned`);
      continue;
    }
    const want = verdicts[pin.pinId];
    if (got.verdict !== want) {
      problems.push(`${pin.pinId}: verdict "${got.verdict}", expected "${want}"`);
    }
    const shouldFlag = got.verdict === 'changed' || got.verdict === 'removed';
    if (got.flag !== shouldFlag) {
      problems.push(`${pin.pinId}: flag is ${got.flag} but verdict "${got.verdict}" means ${shouldFlag}`);
    }
    if (Object.hasOwn(newPaths, pin.pinId)) {
      try {
        assert.deepStrictEqual(got.newPath, newPaths[pin.pinId]);
      } catch {
        problems.push(
          `${pin.pinId}: newPath ${JSON.stringify(got.newPath)}, expected ${JSON.stringify(newPaths[pin.pinId])}`,
        );
      }
    }
  }

  const gotFlagged = flaggedIssueKeys(c.pins, byId);
  const wantFlagged = [...(c.expected.flaggedIssues ?? [])].sort();
  if (JSON.stringify(gotFlagged) !== JSON.stringify(wantFlagged)) {
    problems.push(`flagged issues [${gotFlagged}], expected [${wantFlagged}]`);
  }
  return problems;
}

// One record per case, filled in as the per-case tests run. The final test
// reads them. Node runs top-level tests in a file one after another, in order.
const records = [];
const caseNames = discoverCases();

for (const name of caseNames) {
  test(`case ${name}`, (t) => {
    const record = { name, status: 'error', flags: 0, formattingOnly: false, pins: 0, expectedFlags: 0, problems: [] };
    records.push(record);

    if (engineLoadError) {
      assert.fail(`could not load the engine: ${engineLoadError.stack ?? engineLoadError}`);
    }
    const c = loadCase(name); // a bad folder fails here, with a message naming the file
    record.formattingOnly = c.expected.formattingOnly === true;
    record.pins = c.pins.length;
    record.expectedFlags = Object.values(c.expected.verdicts).filter(
      (v) => v === 'changed' || v === 'removed',
    ).length;

    deepFreeze(c);
    let results;
    try {
      results = engine.comparePage(
        c.before,
        c.after,
        c.pins.map(({ pinId, path, occurrence }) => ({ pinId, path, occurrence })),
      );
    } catch (err) {
      if (err?.message === NOT_IMPLEMENTED) {
        record.status = 'not-implemented';
        if (!STRICT) {
          t.todo('engine not implemented');
          return;
        }
        assert.fail('engine not implemented');
      }
      throw err; // any other error is a real failure
    }

    record.flags = results.filter?.((r) => r?.flag === true).length ?? 0;
    const problems = judge(c, results);
    record.status = problems.length === 0 ? 'correct' : 'wrong';
    record.problems = problems;
    if (problems.length > 0) {
      // Loud, but not a failure by itself: the scorecard applies the pass line (8.5).
      const message = `MISS in case ${name}:\n  ${problems.join('\n  ')}`;
      console.log(message);
      t.diagnostic(message);
    }
  });
}

test('scorecard and pass line', (t) => {
  const correct = records.filter((r) => r.status === 'correct').length;
  const evaluated = records.filter((r) => r.status === 'correct' || r.status === 'wrong').length;
  const unimplemented = records.filter((r) => r.status === 'not-implemented').length;
  const broken = records.filter((r) => r.status === 'error').length;
  const formattingFlags = records
    .filter((r) => r.formattingOnly)
    .reduce((sum, r) => sum + r.flags, 0);
  const baselineFlags = records.reduce((sum, r) => sum + r.pins, 0);
  const neededFlags = records.reduce((sum, r) => sum + r.expectedFlags, 0);

  const lines = [];
  lines.push('');
  lines.push('==== SpecPin acceptance scorecard ====');
  lines.push(`${correct} of ${EXPECTED_CASE_COUNT} passed (pass line: ${PASS_LINE})`);
  if (caseNames.length !== EXPECTED_CASE_COUNT) {
    lines.push(`Case folders found: ${caseNames.length} of ${EXPECTED_CASE_COUNT} expected`);
  }
  if (unimplemented > 0) {
    lines.push(`ENGINE NOT IMPLEMENTED: ${evaluated}/${EXPECTED_CASE_COUNT} evaluated`);
  }
  if (broken > 0) lines.push(`Cases with a harness or engine error: ${broken}`);
  for (const r of records.filter((x) => x.status === 'wrong')) {
    lines.push(`MISS ${r.name}: ${r.problems.join('; ')}`);
  }
  // 'Partly implemented' means some cases throw 'not implemented' and others do not.
  const partlyImplemented = unimplemented > 0 && unimplemented < caseNames.length;
  if (partlyImplemented) {
    lines.push(`engine is partly implemented: ${unimplemented} of ${caseNames.length} cases still throw not implemented`);
  }
  lines.push(`Flags on formatting-only edits: ${formattingFlags} (must be 0)`);
  lines.push(
    `Page-watch baseline: ${baselineFlags} flags raised, ${baselineFlags - neededFlags} not needed ` +
      `(expected flags: ${neededFlags})`,
  );

  // The stub allowance applies only when EVERY case is unimplemented.
  const engineMissing = unimplemented > 0 && unimplemented === caseNames.length && !STRICT;
  const passed =
    correct >= PASS_LINE &&
    formattingFlags === 0 &&
    caseNames.length === EXPECTED_CASE_COUNT &&
    unimplemented === 0;
  lines.push(`RESULT: ${engineMissing ? 'NOT EVALUATED (engine is a stub)' : passed ? 'PASS' : 'FAIL'}`);
  lines.push('');
  const text = lines.join('\n');
  console.log(text);
  t.diagnostic(text);

  if (engineMissing) {
    t.todo('engine not implemented');
    return;
  }
  assert.equal(
    partlyImplemented,
    false,
    `engine is partly implemented: ${unimplemented} of ${caseNames.length} cases still throw not implemented`,
  );
  // The formatting rule is checked first: one flag there fails the suite even at 11 of 12.
  assert.equal(formattingFlags, 0, `${formattingFlags} flag(s) on formatting-only cases (must be 0)`);
  assert.equal(
    caseNames.length,
    EXPECTED_CASE_COUNT,
    `found ${caseNames.length} case folders, the contract promises ${EXPECTED_CASE_COUNT}`,
  );
  assert.ok(correct >= PASS_LINE, `${correct} of ${EXPECTED_CASE_COUNT} correct, pass line is ${PASS_LINE}`);
});
