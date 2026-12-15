// The adapter must import cleanly and keep to its read-only, fail-closed shape.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const adapter = readFileSync(new URL('../../../src/adapters/agent-action.js', import.meta.url), 'utf8');
const core = readFileSync(new URL('../../../src/core/agent-facts.js', import.meta.url), 'utf8');

test('agent-action: reads as the user, never as the app, and builds no writer', () => {
  assert.ok(adapter.includes('confluenceAsUser()') && adapter.includes('jiraAsUser()'));
  assert.ok(!/AsApp|asApp|sampleRepo|ConfluenceWriter|createWriter/.test(adapter));
  assert.ok(!/console\.(log|error|warn)\([^)]*(payload|context|result)\b/.test(adapter));
});

test('agent-facts: core imports no @forge package', () => {
  assert.ok(!/@forge\//.test(core));
});

test('agentPinStatus: fails closed', async () => {
  // src/index.js also loads the resolver package, which only works inside Forge, so import the adapter.
  const index = await import('../../../src/adapters/agent-action.js');
  assert.equal(typeof index.agentPinStatus, 'function');
  const entry = readFileSync(new URL('../../../src/index.js', import.meta.url), 'utf8');
  assert.ok(entry.includes("export { agentPinStatus } from './adapters/agent-action.js';"));
  // Outside Forge the key-value and fetch packages cannot work; the action must answer, not throw.
  const quiet = console.error;
  const lines = [];
  console.error = (...a) => lines.push(a.join(' '));
  try {
    const result = await index.agentPinStatus({ issueKey: 'SPEC-2', secret: 'page text' }, { principal: { accountId: 'acc-1' } });
    assert.equal(result.status, 'unavailable');
  } finally {
    console.error = quiet;
  }
  assert.ok(!lines.join('\n').includes('acc-1') && !lines.join('\n').includes('page text'));
});
