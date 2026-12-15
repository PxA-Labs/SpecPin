// The Confluence seam over @forge/api (stage-3-app.md 14.2). Thin: it makes one HTTP call
// and hands the status and body to pure code in core/confluence-page.js.
//
// Scope needed: read:page:confluence. Docs: https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-id-get
// Never put response text into a result or a log: an error body can contain page titles.

import api, { route } from '@forge/api';
import { failureFromStatus, isPageId, parsePageResponse } from '../core/confluence-page.js';

const HEADERS = { Accept: 'application/json' };

/** Each path is its own `route` template, so Forge escapes the values. Ids are checked first. */
function pageRoute(pageId, withBody) {
  return withBody
    ? route`/wiki/api/v2/pages/${pageId}?body-format=atlas_doc_format`
    : route`/wiki/api/v2/pages/${pageId}`;
}

/**
 * Build a ConfluenceClient on top of a Forge requester.
 * Exported so a test can pass a fake requester. Does not catch thrown exceptions, so the
 * consent error (F15) reaches the platform.
 *
 * @param {{ requestConfluence: Function }} requester   api.asUser() or api.asApp()
 * @returns {Object} ConfluenceClient
 */
export function createConfluenceClient(requester) {
  return {
    async getPage(pageId, options = {}) {
      const { withBody = true } = options;
      if (!isPageId(pageId)) {
        return { ok: false, reason: 'error', status: null, retryAfterSeconds: null };
      }
      const response = await requester.requestConfluence(pageRoute(pageId, withBody), { headers: HEADERS });
      if (response.status !== 200) {
        return failureFromStatus(response.status, response.headers?.get?.('retry-after'));
      }
      let json;
      try {
        json = await response.json();
      } catch {
        return withBody
          ? { ok: false, reason: 'bad-body', status: 200, retryAfterSeconds: null }
          : { ok: false, reason: 'error', status: 200, retryAfterSeconds: null };
      }
      const parsed = parsePageResponse(json, withBody);
      if (parsed.ok) return parsed;
      return { ok: false, reason: parsed.reason, status: 200, retryAfterSeconds: null };
    },
  };
}

/** @returns {Object} ConfluenceClient that acts as the current user. Resolvers only. */
export function confluenceAsUser() {
  return createConfluenceClient(api.asUser());
}

/** @returns {Object} ConfluenceClient that acts as the app. Trigger only. */
export function confluenceAsApp() {
  return createConfluenceClient(api.asApp());
}
