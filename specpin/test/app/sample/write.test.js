// confluence-write.js, confluence-writer.js and sample-store.js (stage-4.md 4.1, 5).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPageBody, updatePageBody, parseWriteResponse, parseSpacesResponse } from '../../../src/core/confluence-write.js';
import { createConfluenceWriter } from '../../../src/adapters/confluence-writer.js';
import { createSampleRepo, sampleKey } from '../../../src/core/sample-store.js';
import { createFakeKv } from './fakes.js';

const DOC = { version: 1, type: 'doc', content: [{ type: 'paragraph', content: [] }] };

test('request bodies: value is a string that parses back to the document', () => {
  const create = createPageBody({ spaceId: '7', title: 'T', doc: DOC });
  assert.equal(create.spaceId, '7');
  assert.equal(create.status, 'current');
  assert.equal(create.body.representation, 'atlas_doc_format');
  assert.equal(typeof create.body.value, 'string');
  assert.deepEqual(JSON.parse(create.body.value), DOC);
  const update = updatePageBody({ pageId: '5', title: 'T', version: 4, doc: DOC, message: 'm' });
  assert.deepEqual({ ...update, body: null }, { id: '5', status: 'current', title: 'T', body: null, version: { number: 4, message: 'm' } });
  assert.deepEqual(JSON.parse(update.body.value), DOC);
});

test('parseWriteResponse: every row of the table', () => {
  assert.deepEqual(parseWriteResponse(200, { id: '9', version: { number: 3 } }), { ok: true, pageId: '9', version: 3 });
  assert.deepEqual(parseWriteResponse(200, { id: 9, version: { number: 1 } }), { ok: true, pageId: '9', version: 1 });
  for (const bad of [null, {}, { id: '9' }, { id: '9', version: { number: 'x' } }, { version: { number: 1 } }, { id: '', version: { number: 1 } }]) {
    assert.deepEqual(parseWriteResponse(200, bad), { ok: false, reason: 'error', status: 200 });
  }
  const expected = { 403: 'not-allowed', 404: 'not-allowed', 400: 'invalid', 409: 'conflict', 429: 'rate-limited', 500: 'error', 413: 'error', 201: 'error' };
  for (const [status, reason] of Object.entries(expected)) {
    assert.deepEqual(parseWriteResponse(Number(status), null), { ok: false, reason, status: Number(status) });
  }
});

test('parseSpacesResponse: owner rule, bad rows skipped, statuses', () => {
  const json = { results: [
    { id: '1', type: 'personal', spaceOwnerId: 'o', authorId: 'a' },
    { id: 2, type: 'global', authorId: 'a' },
    { id: '3', type: 'global' },
    { type: 'global' },
    { id: '5' },
  ] };
  assert.deepEqual(parseSpacesResponse(200, json), { ok: true, spaces: [
    { id: '1', type: 'personal', ownerId: 'o' },
    { id: '2', type: 'global', ownerId: 'a' },
    { id: '3', type: 'global', ownerId: null },
  ] });
  assert.deepEqual(parseSpacesResponse(429, null), { ok: false, reason: 'rate-limited', status: 429 });
  assert.deepEqual(parseSpacesResponse(500, null), { ok: false, reason: 'error', status: 500 });
  assert.deepEqual(parseSpacesResponse(200, {}), { ok: false, reason: 'error', status: 200 });
  assert.deepEqual(parseSpacesResponse(200, null), { ok: false, reason: 'error', status: 200 });
});

function fakeRequester(...answers) {
  const calls = [];
  return {
    calls,
    async requestConfluence(route, options) {
      calls.push({ path: route.value_, options });
      const a = answers.shift();
      if (a instanceof Error) throw a;
      return { status: a.status, json: async () => { if (a.badJson) throw new SyntaxError('x'); return a.json; } };
    },
  };
}

test('writer: the three paths, methods and headers', async () => {
  const r = fakeRequester(
    { status: 200, json: { results: [{ id: '1', type: 'global' }] } },
    { status: 200, json: { id: '55', version: { number: 1 } } },
    { status: 200, json: { id: '55', version: { number: 2 } } }
  );
  const w = createConfluenceWriter(r);
  assert.deepEqual(await w.listSpaces(), { ok: true, spaces: [{ id: '1', type: 'global', ownerId: null }] });
  assert.deepEqual(await w.createPage({ spaceId: '1', title: 'T', doc: DOC }), { ok: true, pageId: '55', version: 1 });
  assert.deepEqual(await w.updatePage({ pageId: '55', title: 'T', version: 2, doc: DOC, message: 'm' }), { ok: true, pageId: '55', version: 2 });
  assert.deepEqual(r.calls.map((c) => c.path), ['/wiki/api/v2/spaces?status=current&limit=100', '/wiki/api/v2/pages', '/wiki/api/v2/pages/55']);
  assert.deepEqual(r.calls[0].options, { headers: { Accept: 'application/json' } });
  assert.equal(r.calls[1].options.method, 'POST');
  assert.equal(r.calls[2].options.method, 'PUT');
  for (const c of r.calls.slice(1)) {
    assert.deepEqual(c.options.headers, { Accept: 'application/json', 'Content-Type': 'application/json' });
    assert.equal(typeof c.options.body, 'string');
  }
  assert.equal(JSON.parse(r.calls[2].options.body).version.number, 2);
});

test('writer: a bad page id makes no call; failures are results; thrown errors pass through', async () => {
  const r = fakeRequester({ status: 409 }, { status: 200, badJson: true }, new Error('boom'));
  const w = createConfluenceWriter(r);
  for (const pageId of ['abc', '', '0', '1/../2', 5, undefined]) {
    assert.deepEqual(await w.updatePage({ pageId, title: 'T', version: 2, doc: DOC, message: 'm' }), { ok: false, reason: 'error', status: null });
  }
  assert.equal(r.calls.length, 0);
  assert.deepEqual(await w.updatePage({ pageId: '5', title: 'T', version: 2, doc: DOC, message: 'm' }), { ok: false, reason: 'conflict', status: 409 });
  assert.deepEqual(await w.createPage({ spaceId: '1', title: 'T', doc: DOC }), { ok: false, reason: 'error', status: 200 });
  await assert.rejects(w.listSpaces(), /boom/);
});

test('writer: never sends the page text anywhere but the body, and results carry no text', async () => {
  const r = fakeRequester({ status: 400, json: { message: 'Title Secret Plan already exists' } });
  const result = await createConfluenceWriter(r).createPage({ spaceId: '1', title: 'Secret Plan', doc: DOC });
  assert.ok(!JSON.stringify(result).includes('Secret'));
});

test('sample repo: key, newest record of the caller, others ignored, remove', async () => {
  const kv = createFakeKv();
  const repo = createSampleRepo(kv);
  const rec = (pageId, createdBy, createdAt) => ({ schemaVersion: 1, pageId, spaceId: '1', createdBy, createdAt, variant: {}, lastWrittenVersion: 1 });
  assert.equal(sampleKey('98765'), 'sample:98765');
  assert.equal(await repo.get('1'), null);
  assert.equal(await repo.findForUser('me'), null);
  await repo.save(rec('1', 'me', '2026-12-16T09:00:00.000Z'));
  await repo.save(rec('2', 'me', '2026-12-16T10:00:00.000Z'));
  await repo.save(rec('3', 'other', '2026-12-16T11:00:00.000Z'));
  assert.equal((await repo.findForUser('me')).pageId, '2');
  assert.equal((await repo.findForUser('other')).pageId, '3');
  assert.equal((await repo.get('1')).createdBy, 'me');
  await repo.remove('2');
  assert.equal((await repo.findForUser('me')).pageId, '1');
  assert.deepEqual(Object.keys(kv.dump()).sort(), ['sample:1', 'sample:3']);
});
