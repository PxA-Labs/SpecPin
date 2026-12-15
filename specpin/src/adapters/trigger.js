// The Forge entry point for avi:confluence:updated:page (stage-3-app.md 14.4).
// All decisions are in core/page-check.js. This file only builds the real dependencies.
//
// Needs @forge/events (InvocationError). Docs:
//   https://developer.atlassian.com/platform/forge/events-reference/product_events/

import { getAppContext } from '@forge/api';
import { InvocationError, InvocationErrorCode } from '@forge/events';
import { handlePageUpdated, retriesUsedUp } from '../core/page-check.js';
import { createPinRepo } from '../core/pin-store.js';
import { createKvsStorage } from './kvs-storage.js';
import { confluenceAsApp } from './confluence-client.js';

/** Build what the trigger needs. getAppContext is optional extra data, so a failure there is not fatal. */
function buildDeps() {
  const deps = {
    pinRepo: createPinRepo(createKvsStorage()),
    confluence: confluenceAsApp(), // As the app: the trigger has no user.
    clock: { now: () => new Date() },
    log: (line) => console.log(line),
  };
  try {
    const appContext = getAppContext();
    deps.remainingMs = () => appContext.invocationRemainingTimeInMillis();
    deps.devDiagnostics = appContext.environmentType === 'DEVELOPMENT';
  } catch {
    // Leave both out. They are optional.
  }
  return deps;
}

function retryRequest(seconds, pageId) {
  // A retry is requested by RETURNING this object, not by throwing it.
  return new InvocationError({
    retryAfter: seconds ?? 60,
    retryReason: InvocationErrorCode.FUNCTION_RETRY_REQUEST,
    retryData: { pageId },
  });
}

/** The error name when it is plain, else 'Error'. Never the message: it can hold page text. */
function safeName(error) {
  const name = error?.name;
  return typeof name === 'string' && /^[A-Za-z0-9_]{1,40}$/.test(name) ? name : 'Error';
}

/**
 * The trigger body. Never throws. The collaborators are passed in so a test can make set-up fail.
 * @param {Object} event
 * @param {{ buildDeps: Function, handle: Function, log?: (line: string) => void }} parts
 * @returns {Promise<InvocationError|undefined>}
 */
export async function runTrigger(event, { buildDeps: build, handle, log = (line) => console.error(line) }) {
  try {
    const summary = await handle(event, build());
    return summary.outcome === 'retry' ? retryRequest(summary.retryAfterSeconds, summary.pageId) : undefined;
  } catch (error) {
    log(`[specpin] trigger-error ${JSON.stringify({ name: safeName(error) })}`);
    // A throw in set-up is most likely a platform hiccup. Ask for another try while one is left.
    return retriesUsedUp(event) ? undefined : retryRequest(60, null);
  }
}

/** Forge calls this for every avi:confluence:updated:page event. */
export function onPageUpdated(event) {
  return runTrigger(event, { buildDeps, handle: handlePageUpdated });
}
