// Tests for validate.js (contract 8.4): every rule gets a bad value.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  readIssueContext, readPageContext, readUserContext, parsePageRef, validateListSections,
  validateCreatePin, validateAcknowledge, validateEmpty,
} from '../../../src/core/validate.js';

const ctx = (over = {}) => ({ accountId: 'acc', extension: { issue: { id: '10042', key: 'SPEC-2' }, content: { id: '98765' } }, ...over });
const code = (c) => ({ code: c });

test('readIssueContext: good and bad values', () => {
  assert.deepEqual(readIssueContext(ctx()), { accountId: 'acc', issueId: '10042', issueKey: 'SPEC-2' });
  assert.throws(() => readIssueContext(null), code('WRONG_CONTEXT'));
  assert.throws(() => readIssueContext(ctx({ accountId: '' })), code('WRONG_CONTEXT'));
  assert.throws(() => readIssueContext(ctx({ accountId: 5 })), code('WRONG_CONTEXT'));
  assert.throws(() => readIssueContext({ accountId: 'a', extension: {} }), code('WRONG_CONTEXT'));
  assert.throws(() => readIssueContext({ accountId: 'a' }), code('WRONG_CONTEXT'));
  for (const id of ['0', '012', 'abc', '1'.repeat(20), 10042]) {
    assert.throws(() => readIssueContext(ctx({ extension: { issue: { id, key: 'SPEC-2' } } })), code('WRONG_CONTEXT'));
  }
  for (const key of ['spec', '1-2', 'A-', 'A B-1', `${'A'.repeat(256)}-1`]) {
    assert.throws(() => readIssueContext(ctx({ extension: { issue: { id: '1', key } } })), code('WRONG_CONTEXT'));
  }
});

test('readPageContext and readUserContext', () => {
  assert.deepEqual(readPageContext(ctx()), { accountId: 'acc', pageId: '98765' });
  assert.throws(() => readPageContext({ accountId: 'a', extension: { issue: { id: '1', key: 'A-1' } } }), code('WRONG_CONTEXT'));
  assert.throws(() => readPageContext(ctx({ extension: { content: { id: 'x' } } })), code('WRONG_CONTEXT'));
  assert.deepEqual(readUserContext({ accountId: 'a' }), { accountId: 'a' });
  assert.throws(() => readUserContext({}), code('WRONG_CONTEXT'));
});

test('parsePageRef', () => {
  const id = (pageId) => ({ ok: true, pageId });
  const bad = (reason) => ({ ok: false, reason });
  assert.deepEqual(parsePageRef(' 123 '), id('123'));
  assert.deepEqual(parsePageRef('https://x.atlassian.net/wiki/spaces/KEY/pages/123/Title'), id('123'));
  assert.deepEqual(parsePageRef('https://x.atlassian.net/wiki/spaces/KEY/pages/edit-v2/456'), id('456'));
  assert.deepEqual(parsePageRef('https://x.atlassian.net/wiki/pages/viewpage.action?pageId=789'), id('789'));
  assert.deepEqual(parsePageRef('https://x.atlassian.net/wiki/x/AbCd'), bad('tiny-link'));
  assert.deepEqual(parsePageRef('ftp://x.atlassian.net/wiki/spaces/K/pages/123'), bad('unrecognised'));
  assert.deepEqual(parsePageRef('javascript:alert(1)'), bad('unrecognised'));
  assert.deepEqual(parsePageRef('the refund page'), bad('unrecognised'));
  assert.deepEqual(parsePageRef('1'.repeat(20)), bad('unrecognised'));
  assert.deepEqual(parsePageRef('https://x.atlassian.net/wiki/spaces/K/pages/0'), bad('unrecognised'));
  assert.deepEqual(parsePageRef(42), bad('unrecognised'));
});

test('validateListSections', () => {
  assert.deepEqual(validateListSections({ pageRef: '  12 ' }), { pageRef: '12' });
  for (const p of [{}, { pageRef: '' }, { pageRef: '   ' }, { pageRef: 5 }, { pageRef: 'x'.repeat(2001) }, { pageRef: '1', extra: 1 }, null, [], 'x']) {
    assert.throws(() => validateListSections(p), code('VALIDATION'));
  }
  assert.doesNotThrow(() => validateListSections({ pageRef: 'x'.repeat(2000) }));
});

test('validateCreatePin', () => {
  const good = { pageId: '5', pageVersion: 3, sectionIndexes: [0, 2] };
  assert.deepEqual(validateCreatePin(good), good);
  const bads = [
    { ...good, pageId: '05' }, { ...good, pageId: 5 }, { ...good, pageVersion: 0 }, { ...good, pageVersion: 1.5 },
    { ...good, pageVersion: 2147483648 }, { ...good, pageVersion: '3' }, { ...good, sectionIndexes: [] },
    { ...good, sectionIndexes: [-1] }, { ...good, sectionIndexes: [1, 1] }, { ...good, sectionIndexes: [0.5] },
    { ...good, sectionIndexes: Array.from({ length: 21 }, (_, i) => i) }, { ...good, sectionIndexes: 'a' },
    { ...good, issueId: '1' }, { pageId: '5', pageVersion: 3 },
  ];
  for (const b of bads) assert.throws(() => validateCreatePin(b), code('VALIDATION'));
  assert.equal(validateCreatePin({ ...good, sectionIndexes: Array.from({ length: 20 }, (_, i) => i) }).sectionIndexes.length, 20);
});

test('validateAcknowledge and validateEmpty', () => {
  assert.deepEqual(validateAcknowledge({ seenVersion: 4 }), { seenVersion: 4 });
  for (const p of [{}, { seenVersion: 0 }, { seenVersion: 'a' }, { seenVersion: 1, x: 1 }]) {
    assert.throws(() => validateAcknowledge(p), code('VALIDATION'));
  }
  assert.deepEqual(validateEmpty(undefined), {});
  assert.deepEqual(validateEmpty({}), {});
  assert.throws(() => validateEmpty({ issueId: '1' }), code('VALIDATION'));
  assert.throws(() => validateEmpty(null), code('VALIDATION'));
});
