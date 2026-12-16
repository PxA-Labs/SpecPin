// Read models for the Confluence byline and the Jira overview (stage-3-app.md 13).
// Plain module: the pin repository and the Jira client arrive as parameters.

import { sectionKey } from '../engine/index.js';
import { displayLabel } from './display.js';

const STATE_ORDER = { changed: 0, acknowledged: 1, current: 2 };

/**
 * What the byline popup shows for one page.
 *
 * @param {string} pageId   From the trusted context. Never from the payload.
 * @param {{ pinRepo: Object, jira: Object }} deps   jira is the as-user client.
 * @returns {Promise<Object>} PageSummary (see stage-3-app.md 13.1)
 */
export async function getPageSummary(pageId, deps) {
  const { views, truncated } = await deps.pinRepo.listViewsForPage(pageId);
  const summary = {
    pageId, pinned: views.length,
    flagged: views.filter((v) => v.state === 'changed').length,
    acknowledged: views.filter((v) => v.state === 'acknowledged').length,
    jiraAvailable: true, hidden: 0, truncated: truncated === true, issues: [],
  };
  if (views.length === 0) return summary;

  const visible = await deps.jira.getVisibleIssues(views.map((v) => v.issueId));
  if (!visible.available) return { ...summary, jiraAvailable: false };

  const byId = new Map(visible.issues.map((issue) => [issue.id, issue]));
  const entries = views.filter((v) => byId.has(v.issueId)).map((v) => summaryEntry(v, byId.get(v.issueId)));
  entries.sort((a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state] || compareKeys(a.issueKey, b.issueKey));
  return { ...summary, hidden: views.length - entries.length, issues: entries };
}

function summaryEntry(view, issue) {
  return {
    issueId: view.issueId,
    issueKey: issue.key, // From Jira, not from storage: storage only holds display text from pin time.
    summary: issue.summary,
    state: view.state,
    flaggedSections: view.sections.filter((s) => s.flagged && !s.acknowledged).map((s) => displayLabel(sectionKey(s.path, s.occurrence))),
    lastCheckedVersion: view.lastCheckedVersion,
  };
}

/**
 * Flagged issues across the site, for the overview page.
 *
 * @param {{ pinRepo: Object, jira: Object }} deps
 * @param {{ maxItems?: number }} [options]   Default 200.
 * @returns {Promise<Object>} FlaggedList (see stage-3-app.md 13.2). No section label is returned.
 */
export async function listFlagged(deps, options = {}) {
  const { views, truncated } = await deps.pinRepo.listAllViews({ maxItems: options.maxItems ?? 200 });
  const flagged = views.filter((v) => v.state === 'changed' || v.state === 'acknowledged');
  const result = {
    total: flagged.length, jiraAvailable: true, hidden: 0, truncated: truncated === true, items: [],
  };
  if (flagged.length === 0) return result;

  const visible = await deps.jira.getVisibleIssues(flagged.map((v) => v.issueId));
  if (!visible.available) return { ...result, jiraAvailable: false };

  const byId = new Map(visible.issues.map((issue) => [issue.id, issue]));
  const items = flagged.filter((v) => byId.has(v.issueId)).map((v) => flaggedItem(v, byId.get(v.issueId)));
  items.sort((a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state] || compareKeys(a.issueKey, b.issueKey));

  // Page titles come from Confluence as the viewer (deps.confluence is asUser in resolvers),
  // so a page the viewer cannot see stays untitled. Titles are shown, never stored.
  const pages = await pageTitles(deps.confluence, items.map((item) => item.pageId));
  for (const item of items) {
    const page = pages.get(item.pageId);
    item.pageTitle = page ? page.title : null;
    item.pageUrl = page ? page.url : null;
  }
  return { ...result, hidden: flagged.length - items.length, items };
}

// The overview asks Confluence once per distinct page, for at most this many pages.
// Rows for further pages show no title.
const MAX_TITLE_LOOKUPS = 50;
const TITLE_LOOKUP_BATCH = 5;

/**
 * Titles of the pages the viewer can see, by page id. Never throws, except the consent
 * error that Forge must see so it can ask the user for access.
 *
 * @param {Object|undefined} confluence   ConfluenceClient acting as the viewer
 * @param {string[]} pageIds
 * @returns {Promise<Map<string, {title: string, url: string|null}>>}
 */
async function pageTitles(confluence, pageIds) {
  const found = new Map();
  if (!confluence) return found;
  const unique = [...new Set(pageIds)].slice(0, MAX_TITLE_LOOKUPS);
  // A few requests at a time, so a long list does not hit Confluence's rate limit.
  for (let i = 0; i < unique.length; i += TITLE_LOOKUP_BATCH) {
    await Promise.all(unique.slice(i, i + TITLE_LOOKUP_BATCH).map(async (pageId) => {
      let result;
      try {
        result = await confluence.getPage(pageId, { withBody: false });
      } catch (error) {
        if (error && error.name === 'NEEDS_AUTHENTICATION_ERR') throw error;
        return;
      }
      if (result.ok) found.set(pageId, { title: result.page.title, url: result.page.url });
    }));
  }
  return found;
}

function flaggedItem(view, issue) {
  return {
    issueId: view.issueId, issueKey: issue.key, summary: issue.summary, state: view.state,
    pageId: view.pageId, changedInVersion: view.changedInVersion ?? null,
    lastCheckedVersion: view.lastCheckedVersion,
  };
}

/** Jira keys sort by project, then by number, so SPEC-2 comes before SPEC-10. */
function compareKeys(a, b) {
  const [projectA, numberA] = splitKey(a);
  const [projectB, numberB] = splitKey(b);
  if (projectA !== projectB) return projectA < projectB ? -1 : 1;
  return numberA - numberB;
}

function splitKey(key) {
  const i = String(key).lastIndexOf('-');
  return i < 0 ? [String(key), 0] : [String(key).slice(0, i), Number(String(key).slice(i + 1)) || 0];
}
