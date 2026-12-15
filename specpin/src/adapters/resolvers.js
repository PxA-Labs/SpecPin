// All resolver definitions (stage-3-app.md 8 and 14.5). One Forge function serves the issue
// panel, the Confluence byline and the Jira overview page.
//
// This file only wires: it reads the trusted `context`, validates the browser's `payload`,
// builds the real clients and calls plain code in core/. The decisions are in core/.
//
// Docs: https://developer.atlassian.com/platform/forge/runtime-reference/custom-ui-resolver/

import Resolver from '@forge/resolver';
import { AppError, ok, fail, checkOutcomeToError } from '../core/errors.js';
import {
  readIssueContext, readPageContext, readUserContext,
  validateEmpty, validateListSections, validateCreatePin, validateAcknowledge, validateSampleStep,
} from '../core/validate.js';
import { createPinRepo } from '../core/pin-store.js';
import {
  getPanelState, listSections, createPin, acknowledgePin, repin, unpin,
} from '../core/pin-service.js';
import { checkIssueNow } from '../core/page-check.js';
import { createSample, applySampleStep } from '../core/sample-service.js';
import { createSampleRepo } from '../core/sample-store.js';
import { getPageSummary, listFlagged } from '../core/page-summary.js';
import { createKvsStorage } from './kvs-storage.js';
import { confluenceAsUser } from './confluence-client.js';
import { jiraAsUser } from './jira-client.js';
import { confluenceWriterAsUser } from './confluence-writer.js';

const resolver = new Resolver();

/**
 * Run a resolver body and always answer in the one convention (contract 8.2):
 * { ok: true, data } or { ok: false, error }.
 * @param {string} name   Resolver name, as the front end calls it.
 * @param {(request: { payload: any, context: any }) => any} body
 */
function define(name, body) {
  resolver.define(name, async (request) => {
    try {
      return ok(await body(request));
    } catch (error) {
      // When the user has not yet allowed the app to act for them, Forge must see this error
      // to show the "Allow access" prompt. Swallowing it would hide the prompt (F15).
      if (error && error.name === 'NEEDS_AUTHENTICATION_ERR') throw error;
      if (error instanceof AppError) return fail(error.code, error.details);
      // Unknown error: log its class only. A message could quote page or issue text.
      console.error('[specpin] resolver-error', JSON.stringify({ resolver: name, name: String(error && error.name) }));
      return fail('INTERNAL');
    }
  });
}

/** Built inside each call, so `asUser()` belongs to that request. */
function pinDeps() {
  const kv = createKvsStorage();
  return {
    pinRepo: createPinRepo(kv),
    sampleRepo: createSampleRepo(kv),
    confluence: confluenceAsUser(),
    jira: jiraAsUser(),
    writer: confluenceWriterAsUser(),
    clock: { now: () => new Date() },
    wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    log: (line) => console.log(line),
  };
}

// ---- issue panel -------------------------------------------------------

define('getPanel', ({ payload, context }) => {
  validateEmpty(payload);
  return getPanelState(readIssueContext(context), pinDeps());
});

define('listSections', ({ payload, context }) => {
  const ctx = readIssueContext(context);
  return listSections(ctx, validateListSections(payload), pinDeps());
});

define('createPin', ({ payload, context }) => {
  const ctx = readIssueContext(context);
  return createPin(ctx, validateCreatePin(payload), pinDeps());
});

define('acknowledge', ({ payload, context }) => {
  const ctx = readIssueContext(context);
  return acknowledgePin(ctx, validateAcknowledge(payload), pinDeps());
});

define('repin', ({ payload, context }) => {
  validateEmpty(payload);
  return repin(readIssueContext(context), pinDeps());
});

define('unpin', ({ payload, context }) => {
  validateEmpty(payload);
  return unpin(readIssueContext(context), pinDeps());
});

define('checkNow', async ({ payload, context }) => {
  validateEmpty(payload);
  const ctx = readIssueContext(context);
  const deps = pinDeps();
  const result = await checkIssueNow(ctx.issueId, { ...deps, log: (line) => console.log(line) });
  const error = checkOutcomeToError(result);
  if (error) throw error;
  return getPanelState(ctx, deps);
});

define('createSample', ({ payload, context }) => {
  validateEmpty(payload);
  return createSample(readIssueContext(context), pinDeps());
});

define('sampleStep', ({ payload, context }) => {
  const ctx = readIssueContext(context);
  return applySampleStep(ctx, validateSampleStep(payload), pinDeps());
});

// ---- Confluence byline and Jira overview -------------------------------

define('getPageSummary', ({ payload, context }) => {
  validateEmpty(payload);
  const { pageId } = readPageContext(context);
  return getPageSummary(pageId, pinDeps());
});

define('listFlagged', ({ payload, context }) => {
  validateEmpty(payload);
  readUserContext(context);
  return listFlagged(pinDeps());
});

export const handler = resolver.getDefinitions();
