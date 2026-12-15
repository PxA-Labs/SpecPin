// The Jira seam over @forge/api (stage-3-app.md 14.3). Runs as the current user, so Jira's own
// permission checks decide what is returned.
//
// Scope needed: read:jira-work. Docs:
//   https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-permissions/#api-rest-api-3-mypermissions-get
//   https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues/#api-rest-api-3-issue-bulkfetch-post

import api, { route } from '@forge/api';

const ID_RULE = /^[1-9][0-9]{0,18}$/;
/** bulkfetch accepts at most 100 issues per call (F14). */
const CHUNK_SIZE = 100;

/**
 * Build a JiraClient on top of a Forge requester. Exported so a test can pass a fake.
 * @param {{ requestJira: Function }} requester
 * @returns {Object} JiraClient
 */
export function createJiraClient(requester) {
  return {
    async canEditIssue(issueId) {
      if (typeof issueId !== 'string' || !ID_RULE.test(issueId)) return false;
      try {
        const response = await requester.requestJira(
          route`/rest/api/3/mypermissions?issueId=${issueId}&permissions=EDIT_ISSUES`,
          { headers: { Accept: 'application/json' } }
        );
        if (response.status !== 200) return false;
        const json = await response.json();
        return json?.permissions?.EDIT_ISSUES?.havePermission === true;
      } catch (error) {
        rethrowConsent(error); // The user must see "Allow access", not "you cannot edit".
        return false;
      }
    },

    async getVisibleIssues(issueIds) {
      const issues = [];
      try {
        for (let i = 0; i < issueIds.length; i += CHUNK_SIZE) {
          const chunk = await fetchChunk(requester, issueIds.slice(i, i + CHUNK_SIZE));
          if (chunk === null) return { available: false, issues: [] };
          issues.push(...chunk);
        }
      } catch (error) {
        rethrowConsent(error);
        return { available: false, issues: [] };
      }
      return { available: true, issues };
    },
  };
}

/** The consent error must reach Forge, or the "Allow access" prompt never shows. */
function rethrowConsent(error) {
  if (error?.name === 'NEEDS_AUTHENTICATION_ERR') throw error;
}

/** One bulkfetch call. null when Jira could not be asked. Issues the user cannot view are simply absent. */
async function fetchChunk(requester, ids) {
  const response = await requester.requestJira(route`/rest/api/3/issue/bulkfetch`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ issueIdsOrKeys: ids, fields: ['summary'] }),
  });
  if (response.status !== 200) return null;
  const json = await response.json();
  if (!Array.isArray(json?.issues)) return null;
  return json.issues.map((issue) => ({
    id: String(issue.id), key: String(issue.key), summary: String(issue.fields?.summary ?? ''),
  }));
}

/** @returns {Object} JiraClient that acts as the current user. */
export function jiraAsUser() {
  return createJiraClient(api.asUser());
}
