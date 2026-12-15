// The adapters import @forge/api (for `route`) but are tested with a fake requester: no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createConfluenceClient } from '../../../src/adapters/confluence-client.js';
import { createJiraClient } from '../../../src/adapters/jira-client.js';

const DOC = { type: 'doc', content: [] };
const pageJson = (extra = {}) => ({ id: '98765', title: 'T', version: { number: 8 }, _links: { base: 'https://s/wiki', webui: '/p' }, body: { atlas_doc_format: { value: JSON.stringify(DOC) } }, ...extra });

/** A fake requester that records calls and answers from a queue. */
function fakeRequester(...answers) {
  const calls = [];
  const next = async (route, options) => {
    calls.push({ path: route.value_, options });
    const a = answers.shift();
    if (a instanceof Error) throw a;
    return { status: a.status, headers: { get: (n) => a.headers?.[n] ?? null }, json: async () => { if (a.badJson) throw new SyntaxError('x'); return a.json; } };
  };
  return { calls, requestConfluence: next, requestJira: next };
}

test('confluence: reads the page with the body, sends Accept', async () => {
  const r = fakeRequester({ status: 200, json: pageJson() });
  const out = await createConfluenceClient(r).getPage('98765');
  assert.equal(out.ok, true);
  assert.deepEqual(out.page.doc, DOC);
  assert.equal(r.calls[0].path, '/wiki/api/v2/pages/98765?body-format=atlas_doc_format');
  assert.deepEqual(r.calls[0].options, { headers: { Accept: 'application/json' } });
});

test('confluence: two routes only, with and without the body (H6)', async () => {
  const r = fakeRequester(...Array(3).fill({ status: 200, json: pageJson() }));
  const c = createConfluenceClient(r);
  await c.getPage('7');
  await c.getPage('7', { withBody: false });
  await c.getPage('7', { version: 3 }); // The option is gone: it must be ignored, not turned into a route.
  assert.deepEqual(r.calls.map((x) => x.path), [
    '/wiki/api/v2/pages/7?body-format=atlas_doc_format',
    '/wiki/api/v2/pages/7',
    '/wiki/api/v2/pages/7?body-format=atlas_doc_format',
  ]);
});

test('confluence: a 200 answer for a trashed or deleted page is not-found (H9)', async () => {
  const r = fakeRequester({ status: 200, json: pageJson({ status: 'trashed' }) }, { status: 200, json: pageJson({ status: 'deleted' }) });
  const c = createConfluenceClient(r);
  assert.deepEqual(await c.getPage('7'), { ok: false, reason: 'not-found', status: 200, retryAfterSeconds: null });
  assert.deepEqual(await c.getPage('7', { withBody: false }), { ok: false, reason: 'not-found', status: 200, retryAfterSeconds: null });
});

test('confluence: maps 404, 403, 429 (Retry-After), 500', async () => {
  const r = fakeRequester({ status: 404 }, { status: 403 }, { status: 429, headers: { 'retry-after': '30' } }, { status: 500 });
  const c = createConfluenceClient(r);
  assert.deepEqual(await c.getPage('7'), { ok: false, reason: 'not-found', status: 404, retryAfterSeconds: null });
  assert.equal((await c.getPage('7')).reason, 'not-found');
  assert.deepEqual(await c.getPage('7'), { ok: false, reason: 'rate-limited', status: 429, retryAfterSeconds: 30 });
  assert.equal((await c.getPage('7')).reason, 'error');
});

test('confluence: 200 with unreadable body is bad-body; unparseable JSON too', async () => {
  const r = fakeRequester({ status: 200, json: pageJson({ body: {} }) }, { status: 200, badJson: true });
  const c = createConfluenceClient(r);
  assert.equal((await c.getPage('7')).reason, 'bad-body');
  assert.equal((await c.getPage('7')).reason, 'bad-body');
});

test('confluence: a bad id makes no request', async () => {
  const r = fakeRequester();
  const c = createConfluenceClient(r);
  for (const id of ['1/../2', '0', 7, '']) {
    assert.equal((await c.getPage(id)).reason, 'error');
  }
  assert.equal(r.calls.length, 0);
});

test('confluence: thrown errors (consent) pass through', async () => {
  const c = createConfluenceClient(fakeRequester(Object.assign(new Error('c'), { name: 'NEEDS_AUTHENTICATION_ERR' })));
  await assert.rejects(() => c.getPage('7'), { name: 'NEEDS_AUTHENTICATION_ERR' });
});

test('confluence: response text never reaches the result', async () => {
  const r = fakeRequester({ status: 500, json: { message: 'Secret page title' } });
  assert.ok(!JSON.stringify(await createConfluenceClient(r).getPage('7')).includes('Secret'));
});

test('jira canEditIssue: true only for havePermission === true', async () => {
  const yes = { status: 200, json: { permissions: { EDIT_ISSUES: { havePermission: true } } } };
  const no = { status: 200, json: { permissions: { EDIT_ISSUES: { havePermission: false } } } };
  const odd = { status: 200, json: { permissions: { EDIT_ISSUES: { havePermission: 'true' } } } };
  const r = fakeRequester(yes, no, odd, { status: 403 }, { status: 200, json: {} });
  const c = createJiraClient(r);
  assert.deepEqual([await c.canEditIssue('10042'), await c.canEditIssue('10042'), await c.canEditIssue('10042'), await c.canEditIssue('10042'), await c.canEditIssue('10042')], [true, false, false, false, false]);
  assert.equal(r.calls[0].path, '/rest/api/3/mypermissions?issueId=10042&permissions=EDIT_ISSUES');
});

test('jira canEditIssue: a bad id is false without a request', async () => {
  const r = fakeRequester();
  assert.equal(await createJiraClient(r).canEditIssue('1/../2'), false);
  assert.equal(r.calls.length, 0);
});

test('jira getVisibleIssues: empty list makes no call', async () => {
  const r = fakeRequester();
  assert.deepEqual(await createJiraClient(r).getVisibleIssues([]), { available: true, issues: [] });
  assert.equal(r.calls.length, 0);
});

test('jira getVisibleIssues: POSTs summary-only chunks of 100 and collects issues', async () => {
  const ids = Array.from({ length: 150 }, (_, i) => String(i + 1));
  const issue = (id) => ({ id, key: `SPEC-${id}`, fields: { summary: `s${id}` } });
  const r = fakeRequester(
    { status: 200, json: { issues: ids.slice(0, 100).map(issue) } },
    { status: 200, json: { issues: [issue('101'), { id: '102', key: 'SPEC-102', fields: {} }] } }
  );
  const out = await createJiraClient(r).getVisibleIssues(ids);
  assert.equal(out.available, true);
  assert.equal(out.issues.length, 102);
  assert.deepEqual(out.issues[101], { id: '102', key: 'SPEC-102', summary: '' });
  assert.equal(r.calls.length, 2);
  assert.equal(r.calls[0].path, '/rest/api/3/issue/bulkfetch');
  assert.equal(r.calls[0].options.method, 'POST');
  assert.equal(r.calls[0].options.headers['Content-Type'], 'application/json');
  const body = JSON.parse(r.calls[1].options.body);
  assert.deepEqual(body, { issueIdsOrKeys: ids.slice(100), fields: ['summary'] });
});

test('jira getVisibleIssues: any failure makes Jira unavailable', async () => {
  const r = fakeRequester({ status: 500 }, { status: 200, json: { nope: 1 } });
  const c = createJiraClient(r);
  assert.deepEqual(await c.getVisibleIssues(['1']), { available: false, issues: [] });
  assert.deepEqual(await c.getVisibleIssues(['1']), { available: false, issues: [] });
});

const consent = () => Object.assign(new Error('consent'), { name: 'NEEDS_AUTHENTICATION_ERR' });

test('jira canEditIssue: a thrown error answers false, the consent error passes (H5)', async () => {
  assert.equal(await createJiraClient(fakeRequester(new Error('boom'))).canEditIssue('5'), false);
  assert.equal(await createJiraClient(fakeRequester({ status: 200, badJson: true })).canEditIssue('5'), false);
  await assert.rejects(() => createJiraClient(fakeRequester(consent())).canEditIssue('5'), { name: 'NEEDS_AUTHENTICATION_ERR' });
});

test('jira getVisibleIssues: a throw makes Jira unavailable, the consent error passes (H5)', async () => {
  const unavailable = { available: false, issues: [] };
  assert.deepEqual(await createJiraClient(fakeRequester(new Error('boom'))).getVisibleIssues(['1']), unavailable);
  assert.deepEqual(await createJiraClient(fakeRequester({ status: 200, badJson: true })).getVisibleIssues(['1']), unavailable);
  await assert.rejects(() => createJiraClient(fakeRequester(consent())).getVisibleIssues(['1']), { name: 'NEEDS_AUTHENTICATION_ERR' });
});
