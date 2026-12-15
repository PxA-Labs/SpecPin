import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePageResponse, failureFromStatus, isPageId } from '../../../src/core/confluence-page.js';

const DOC = { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [] }] };
const json = (body, extra = {}) => ({ id: '98765', title: 'T', version: { number: 8 }, _links: { base: 'https://s.atlassian.net/wiki', webui: '/spaces/A/pages/98765/T' }, body: { atlas_doc_format: { value: body } }, ...extra });

test('string body is parsed', () => {
  const r = parsePageResponse(json(JSON.stringify(DOC)), true);
  assert.equal(r.ok, true);
  assert.deepEqual(r.page.doc, DOC);
  assert.equal(r.page.id, '98765');
  assert.equal(r.page.version, 8);
  assert.equal(r.page.url, 'https://s.atlassian.net/wiki/spaces/A/pages/98765/T');
});

test('object body is accepted', () => {
  assert.deepEqual(parsePageResponse(json(DOC), true).page.doc, DOC);
});

test('missing body, invalid JSON, not a doc: bad-body', () => {
  assert.deepEqual(parsePageResponse({ ...json(''), body: undefined }, true), { ok: false, reason: 'bad-body' });
  assert.deepEqual(parsePageResponse(json('{not json'), true), { ok: false, reason: 'bad-body' });
  assert.deepEqual(parsePageResponse(json(JSON.stringify({ type: 'paragraph', content: [] })), true), { ok: false, reason: 'bad-body' });
  assert.deepEqual(parsePageResponse(json(JSON.stringify({ type: 'doc' })), true), { ok: false, reason: 'bad-body' });
  assert.deepEqual(parsePageResponse(json('null'), true), { ok: false, reason: 'bad-body' });
});

test('withBody false: no body needed, doc is null', () => {
  const r = parsePageResponse({ ...json(''), body: undefined }, false);
  assert.equal(r.ok, true);
  assert.equal(r.page.doc, null);
});

test('missing id or non-integer version is bad-body', () => {
  assert.equal(parsePageResponse({ ...json(DOC), id: undefined }, true).ok, false);
  assert.equal(parsePageResponse({ ...json(DOC), version: { number: '8' } }, true).ok, false);
  assert.equal(parsePageResponse({ ...json(DOC), version: undefined }, true).ok, false);
  assert.equal(parsePageResponse(null, true).ok, false);
});

test('url is null without both links; title defaults to empty', () => {
  const r = parsePageResponse({ ...json(DOC), _links: { base: 'x' }, title: undefined }, true);
  assert.equal(r.page.url, null);
  assert.equal(r.page.title, '');
});

test('numeric id is turned into a string', () => {
  assert.equal(parsePageResponse({ ...json(DOC), id: 98765 }, true).page.id, '98765');
});

test('failureFromStatus maps statuses', () => {
  assert.deepEqual(failureFromStatus(404), { ok: false, reason: 'not-found', status: 404, retryAfterSeconds: null });
  assert.equal(failureFromStatus(403).reason, 'not-found');
  assert.deepEqual(failureFromStatus(429, '12'), { ok: false, reason: 'rate-limited', status: 429, retryAfterSeconds: 12 });
  assert.equal(failureFromStatus(429, null).retryAfterSeconds, null);
  assert.equal(failureFromStatus(429, 'Wed, 21 Oct 2026 07:28:00 GMT').retryAfterSeconds, null);
  assert.equal(failureFromStatus(500).reason, 'error');
  assert.equal(failureFromStatus(401).reason, 'error');
});

test('isPageId follows the id rule', () => {
  for (const ok of ['1', '98765', '9223372036854775807']) assert.equal(isPageId(ok), true);
  for (const bad of ['0', '012', '', 'a1', '1/../2', '12345678901234567890', 5, null]) assert.equal(isPageId(bad), false);
});

test('trashed and deleted pages are not-found; other statuses are readable (H9)', () => {
  const base = { id: '7', title: 'T', version: { number: 2 }, body: { atlas_doc_format: { value: JSON.stringify({ type: 'doc', content: [] }) } } };
  for (const withBody of [true, false]) {
    assert.deepEqual(parsePageResponse({ ...base, status: 'trashed' }, withBody), { ok: false, reason: 'not-found' });
    assert.deepEqual(parsePageResponse({ ...base, status: 'deleted' }, withBody), { ok: false, reason: 'not-found' });
    for (const status of ['current', 'archived', 'historical', 'draft', undefined]) {
      assert.equal(parsePageResponse({ ...base, status }, withBody).ok, true, String(status));
    }
  }
});
