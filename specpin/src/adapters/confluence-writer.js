// The only file that writes to Confluence (stage-4.md 4.1). There is no as-app writer:
// every write runs as the user, so Confluence applies that user's permissions.
//
// Scopes: read:space:confluence (list spaces), write:page:confluence (create and update).
// Docs: https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/
//       https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space/
// SpecPin has no delete call. It never deletes a page.
// Like confluence-client.js, this does not catch thrown errors, so the consent error
// (NEEDS_AUTHENTICATION_ERR) reaches Forge.

import api, { route } from '@forge/api';
import { isPageId } from '../core/confluence-page.js';
import { createPageBody, updatePageBody, parseWriteResponse, parseSpacesResponse } from '../core/confluence-write.js';

const ACCEPT = { Accept: 'application/json' };
const JSON_HEADERS = { Accept: 'application/json', 'Content-Type': 'application/json' };

async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Exported so a test can pass a fake requester.
 * @param {{ requestConfluence: Function }} requester api.asUser()
 * @returns {Object} ConfluenceWriter
 */
export function createConfluenceWriter(requester) {
  return {
    async listSpaces() {
      const response = await requester.requestConfluence(route`/wiki/api/v2/spaces?status=current&limit=100`, { headers: ACCEPT });
      return parseSpacesResponse(response.status, response.status === 200 ? await readJson(response) : null);
    },

    async createPage({ spaceId, title, doc }) {
      const response = await requester.requestConfluence(route`/wiki/api/v2/pages`, {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify(createPageBody({ spaceId, title, doc })),
      });
      return parseWriteResponse(response.status, response.status === 200 ? await readJson(response) : null);
    },

    async updatePage({ pageId, title, version, doc, message }) {
      if (!isPageId(pageId)) return { ok: false, reason: 'error', status: null };
      const response = await requester.requestConfluence(route`/wiki/api/v2/pages/${pageId}`, {
        method: 'PUT',
        headers: JSON_HEADERS,
        body: JSON.stringify(updatePageBody({ pageId, title, version, doc, message })),
      });
      return parseWriteResponse(response.status, response.status === 200 ? await readJson(response) : null);
    },
  };
}

/** @returns {Object} ConfluenceWriter that acts as the current user. Resolvers only. */
export function confluenceWriterAsUser() {
  return createConfluenceWriter(api.asUser());
}
