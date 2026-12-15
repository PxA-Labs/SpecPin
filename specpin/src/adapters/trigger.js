// The Forge entry point for avi:confluence:updated:page (stage-3-app.md 14.4).
// All decisions are in core/page-check.js. This file only builds the real dependencies.
//
// Needs @forge/events (InvocationError). Docs:
//   https://developer.atlassian.com/platform/forge/events-reference/product_events/

import { getAppContext } from '@forge/api';
import { InvocationError, InvocationErrorCode } from '@forge/events';
import { handlePageUpdated } from '../core/page-check.js';
import { createPinRepo } from '../core/pin-store.js';
import { createKvsStorage } from './kvs-storage.js';
import { confluenceAsApp } from './confluence-client.js';

/**
 * Forge calls this for every avi:confluence:updated:page event.
 * @param {Object} event
 * @returns {Promise<InvocationError|undefined>}
 */
export async function onPageUpdated(event) {
  const appContext = getAppContext();
  const summary = await handlePageUpdated(event, {
    pinRepo: createPinRepo(createKvsStorage()),
    confluence: confluenceAsApp(), // As the app: the trigger has no user.
    clock: { now: () => new Date() },
    log: (line) => console.log(line),
    remainingMs: () => appContext.invocationRemainingTimeInMillis(),
    devDiagnostics: appContext.environmentType === 'DEVELOPMENT',
  });
  if (summary.outcome === 'retry') {
    // A retry is requested by RETURNING this object, not by throwing it.
    return new InvocationError({
      retryAfter: summary.retryAfterSeconds ?? 60,
      retryReason: InvocationErrorCode.FUNCTION_RETRY_REQUEST,
      retryData: { pageId: summary.pageId },
    });
  }
  return undefined;
}
