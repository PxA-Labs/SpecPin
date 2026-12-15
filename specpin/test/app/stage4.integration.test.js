// Stage 4 integration tests (stage-4.md 14.5), with fakes only: no Forge, no network.
// Test 1 walks the judge's path. Test 2 is the Rovo action on a pinned and an unpinned issue.
// Test 3 checks that the manifest, index.js and the resolvers agree with each other.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSample, applySampleStep } from '../../src/core/sample-service.js';
import { getPanelState, acknowledgePin, unpin } from '../../src/core/pin-service.js';
import { getAgentFacts, readAgentRequest } from '../../src/core/agent-facts.js';
import { handlePageUpdated } from '../../src/core/page-check.js';
import { stateBanner, AGENT } from '../../src/frontend/shared/view-model.js';
import { AppError } from '../../src/core/errors.js';
import { setup, createFakeJira } from './sample/fakes.js';
import { makeEvent } from './detect/fakes.js';

const verdicts = (panel) => Object.fromEntries(panel.pin.sections.map((s) => [s.label, s.verdict]));

/** What the agent action does, with the same fakes: the Jira lookup, then the real getPanelState. */
function agentDeps(env, visible) {
  const jira = createFakeJira({ visible });
  return { jira, getPanelState: (issue) => getPanelState({ accountId: env.ctx.accountId, ...issue }, env.deps) };
}

test('judge path: empty panel, sample, formatting, requirement, acknowledge, remove', async () => {
  const env = setup();
  const { ctx, deps, site } = env;

  // Empty panel: nothing pinned, no sample yet, and the user may edit.
  const empty = await getPanelState(ctx, deps);
  assert.equal(empty.pin, null);
  assert.equal(empty.page, null);
  assert.equal(empty.sample, null);
  assert.equal(empty.canEdit, true);

  // Sample button: one page is made, two sections are pinned, nothing is flagged.
  const first = await createSample(ctx, deps);
  assert.equal(first.sample.lastResult.action, 'created');
  assert.equal(first.pin.sections.length, 2);
  assert.deepEqual(verdicts(first), { Refunds: 'unchanged', Delivery: 'unchanged' });
  assert.equal(first.pin.trust, 'verified');
  assert.equal(first.pin.state, 'current');
  assert.equal(site.callsOf('createPage').length, 1);

  // Step 1: formatting only. The page gets a new version, and nothing is flagged.
  const bold = await applySampleStep(ctx, { step: 'formatting', overwrite: false }, deps);
  assert.equal(bold.sample.lastResult.check, 'checked');
  assert.equal(bold.sample.lastResult.flagged, 0);
  assert.deepEqual(verdicts(bold), { Refunds: 'unchanged', Delivery: 'unchanged' });
  assert.equal(bold.pin.state, 'current');
  assert.equal(bold.pin.trust, 'verified');
  assert.equal(bold.page.currentVersion, 2);
  assert.equal(stateBanner(bold.pin, bold.page, true).appearance, 'success');

  // Step 3: a changed requirement. Only the Refunds section is flagged.
  const req = await applySampleStep(ctx, { step: 'requirement', overwrite: false }, deps);
  assert.equal(req.sample.lastResult.flagged, 1);
  assert.equal(req.pin.state, 'changed');
  assert.deepEqual(verdicts(req), { Refunds: 'changed', Delivery: 'unchanged' });
  assert.equal(req.pin.sections.find((s) => s.label === 'Refunds').flagged, true);
  assert.equal(req.pin.sections.find((s) => s.label === 'Delivery').flagged, false);
  assert.equal(stateBanner(req.pin, req.page, true).appearance, 'error');

  // Acknowledge: the flag goes away, the verdict stays.
  const ack = await acknowledgePin(ctx, { seenVersion: req.pin.lastCheckedVersion }, deps);
  assert.equal(ack.pin.state, 'acknowledged');
  assert.equal(ack.pin.sections.find((s) => s.label === 'Refunds').acknowledged, true);
  assert.equal(stateBanner(ack.pin, ack.page, true).appearance, 'information');

  // Remove: the pin goes. The page and its record stay, so the next click reuses the page.
  const removed = await unpin(ctx, deps);
  assert.equal(removed.pin, null);
  const again = await createSample(ctx, deps);
  assert.equal(again.sample.lastResult.action, 'reused');
  assert.equal(site.callsOf('createPage').length, 1);

  // Every write went to the one sample page, only through updatePage in the sample service.
  assert.deepEqual([...new Set(site.callsOf('updatePage').map((c) => c.pageId))], [first.page.id]);
});

test('judge path: a viewer cannot make a sample, and nothing is written', async () => {
  const env = setup({ canEdit: false });
  await assert.rejects(createSample(env.ctx, env.deps), (e) => e instanceof AppError && e.code === 'FORBIDDEN');
  assert.equal(env.site.callsOf('createPage').length, 0);
  assert.equal(env.site.callsOf('listSpaces').length, 0);
});

test('events: the sample page edit and the page event give the same stored result', async () => {
  const env = setup();
  const { ctx, deps, site } = env;
  await createSample(ctx, deps);
  await applySampleStep(ctx, { step: 'formatting', overwrite: false }, deps);
  const req = await applySampleStep(ctx, { step: 'requirement', overwrite: false }, deps);
  const pageId = req.page.id;
  const version = req.page.currentVersion;
  const before = JSON.stringify(verdicts(await getPanelState(ctx, deps)));

  const triggerDeps = { pinRepo: deps.pinRepo, confluence: site, clock: deps.clock, log: deps.log };
  const self = await handlePageUpdated(makeEvent(pageId, version, { selfGenerated: true }), triggerDeps);
  assert.equal(self.outcome, 'ignored');
  const readsBefore = site.callsOf('getPage').length;
  const later = await handlePageUpdated(makeEvent(pageId, version, { selfGenerated: false }), triggerDeps);
  assert.equal(later.outcome, 'up-to-date');
  // up-to-date still reads the page once to learn nothing is due, never more than one extra read.
  assert.ok(site.callsOf('getPage').length - readsBefore <= 1);
  assert.equal(JSON.stringify(verdicts(await getPanelState(ctx, deps))), before);
});

test('trashed page: the panel and the agent both say they cannot confirm', async () => {
  const env = setup();
  const { ctx, deps, site } = env;
  const made = await createSample(ctx, deps);
  await applySampleStep(ctx, { step: 'formatting', overwrite: false }, deps);
  site.trashPage(made.page.id);
  const panel = await getPanelState(ctx, deps);
  assert.equal(panel.pin.trust, 'page-gone');
  assert.equal(stateBanner(panel.pin, panel.page, true).appearance, 'warning');
  const facts = await getAgentFacts({ issueRef: 'SPEC-2' }, agentDeps(env, { 'SPEC-2': { id: ctx.issueId, key: 'SPEC-2' } }));
  assert.equal(facts.status, 'pinned');
  assert.equal(facts.pin.overall, 'not-confirmed');
  assert.equal(facts.pin.resultIsCurrent, false);
  // (A pin already in state 'changed' on a trashed page still shows the red banner: see the report.)
  // A trashed sample page is never edited again: the update call would bring it back.
  const updates = site.callsOf('updatePage').length;
  await assert.rejects(
    applySampleStep(ctx, { step: 'formatting', overwrite: false }, deps),
    (e) => e instanceof AppError && e.code === 'PAGE_NOT_ACCESSIBLE',
  );
  assert.equal(site.callsOf('updatePage').length, updates);
});

test('rovo action: a pinned issue gets the stored result, and nothing is written', async () => {
  const env = setup();
  const { ctx, deps, kv, site } = env;
  await createSample(ctx, deps);
  await applySampleStep(ctx, { step: 'requirement', overwrite: false }, deps);
  const writes = site.callsOf('updatePage').length + site.callsOf('createPage').length;
  const visible = { 'SPEC-2': { id: ctx.issueId, key: 'SPEC-2' } };

  const request = readAgentRequest({ issueKey: 'SPEC-2' });
  const facts = await getAgentFacts(request, agentDeps(env, visible));
  assert.equal(facts.status, 'pinned');
  assert.equal(facts.pin.overall, 'changed');
  assert.equal(facts.pin.resultIsCurrent, true);
  assert.deepEqual(
    Object.fromEntries(facts.pin.sections.map((s) => [s.name, s.result])),
    { Refunds: 'changed', Delivery: 'unchanged' },
  );
  assert.deepEqual(facts.cautions, []);
  // The context route: no issueKey typed, the issue the user is viewing is used.
  const viaContext = await getAgentFacts(readAgentRequest({ context: { jira: { issueKey: 'SPEC-2' } } }), agentDeps(env, visible));
  assert.equal(viaContext.pin.overall, 'changed');
  // Read-only: no page was written, and the facts hold no hash or account id.
  assert.equal(site.callsOf('updatePage').length + site.callsOf('createPage').length, writes);
  const text = JSON.stringify(facts);
  assert.equal(/[0-9a-f]{64}/.test(text), false);
  assert.equal(text.includes(ctx.accountId), false);
  assert.ok(kv);
});

test('rovo action: an unpinned issue, an unknown issue and no issue', async () => {
  const env = setup();
  const visible = { 'SPEC-3': { id: '10043', key: 'SPEC-3' } };
  const unpinned = await getAgentFacts({ issueRef: 'SPEC-3' }, agentDeps(env, visible));
  assert.equal(unpinned.status, 'not-pinned');
  assert.equal(unpinned.pin, null);
  const hidden = await getAgentFacts({ issueRef: 'SPEC-9' }, agentDeps(env, visible));
  assert.equal(hidden.status, 'issue-not-visible');
  const none = await getAgentFacts(readAgentRequest({}), agentDeps(env, visible));
  assert.equal(none.status, 'need-issue');
});

test('wiring: manifest, index.js and resolvers name the same things, and add nothing risky', () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
  const manifest = read('../../manifest.yml');
  const index = read('../../src/index.js');
  const resolvers = read('../../src/adapters/resolvers.js');

  for (const needle of ['key: specpin-agent', 'name: SpecPin', 'You are the SpecPin assistant.', 'key: get-pin-status', 'function: agent-pin-status']) {
    assert.ok(manifest.includes(needle), needle);
  }
  for (const banned of ['webtrigger', 'external:', 'remotes:', 'endpoint:', 'rovo:mcp', 'delete:page']) {
    assert.equal(manifest.includes(banned), false, banned);
  }
  // Exactly the six scopes of stage-4.md 13.2.
  const scopes = [...manifest.matchAll(/^\s+- ((?:read|write|storage|delete)[a-z.:-]*)$/gm)].map((m) => m[1]).sort();
  assert.deepEqual(scopes, [
    'read:confluence-content.summary', 'read:jira-work', 'read:page:confluence', 'read:space:confluence',
    'storage:app', 'write:page:confluence',
  ]);
  // Every function handler has a matching export in index.js.
  for (const [, name] of manifest.matchAll(/handler: index\.(\w+)/g)) {
    assert.ok(new RegExp(`export \\{[^}]*\\b${name}\\b`).test(index), name);
  }
  for (const name of ['createSample', 'sampleStep']) assert.ok(resolvers.includes(`'${name}'`), name);
  // The action function in the manifest is the one the agent module exports.
  assert.ok(manifest.includes('handler: index.agentPinStatus'));
  // The agent button in the panel opens the agent the manifest declares (stage-4.md 14.5 step 7).
  assert.ok(manifest.includes(`key: ${AGENT.key}`));
  assert.ok(manifest.includes(`name: ${AGENT.name}`));
  assert.ok(manifest.includes(AGENT.prompt));
});
