// Day-1 technical tests ("spikes") for SpecPin. This file is temporary.
//
// Test A: can ONE Forge app receive a Confluence "page updated" event and
//         write to a Jira issue in the same function?
// Test B: can we fetch the body of an OLDER version of a Confluence page,
//         and in which format does it come back reliably?
//
// How to read the result: run `forge logs` after editing any Confluence page.
// Every line this file prints starts with "[spike]".

import api, { route } from '@forge/api';

// The name of the Jira issue property we write in Test A.
// Issue properties are key-value data stored on an issue; users do not see
// them in the UI, which makes them a safe place for a test write.
const PROPERTY_KEY = 'specpin-spike';

/**
 * Fetch one version of a page in one body format and report what came back.
 * We log sizes and a short preview, never the whole body.
 */
async function fetchPageVersion(pageId, versionNumber, bodyFormat) {
  const response = await api
    .asApp()
    .requestConfluence(
      route`/wiki/api/v2/pages/${pageId}?version=${versionNumber}&body-format=${bodyFormat}`,
      { headers: { Accept: 'application/json' } }
    );

  if (!response.ok) {
    const text = await response.text();
    return { ok: false, status: response.status, error: text.slice(0, 300) };
  }

  const page = await response.json();
  // The body sits under a key named after the format we asked for.
  const bodyValue = page.body?.[bodyFormat]?.value ?? '';
  return {
    ok: true,
    status: response.status,
    returnedVersion: page.version?.number,
    bodyLength: bodyValue.length,
    preview: bodyValue.slice(0, 160),
  };
}

/**
 * Test A, second half: find the most recently created Jira issue and write a
 * property on it. Returns a small report object for the log.
 */
async function writeToNewestJiraIssue(payload) {
  const search = await api
    .asApp()
    .requestJira(route`/rest/api/3/search/jql?jql=${'created >= -365d order by created DESC'}&maxResults=1&fields=summary`, {
      headers: { Accept: 'application/json' },
    });

  if (!search.ok) {
    return { ok: false, step: 'search', status: search.status, error: (await search.text()).slice(0, 300) };
  }

  const issues = (await search.json()).issues ?? [];
  if (issues.length === 0) {
    return { ok: false, step: 'search', error: 'No Jira issue visible to the app' };
  }

  const issueKey = issues[0].key;
  const write = await api
    .asApp()
    .requestJira(route`/rest/api/3/issue/${issueKey}/properties/${PROPERTY_KEY}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });

  // 200 = property updated, 201 = property created.
  return { ok: write.ok, step: 'write', status: write.status, issueKey };
}

/**
 * Trigger handler. Forge calls this when a Confluence page is updated.
 * The event carries the page id and new version number, but not the body.
 */
export async function onPageUpdated(event) {
  const pageId = event?.content?.id;
  const newVersion = event?.content?.version?.number;

  console.log('[spike] event received', JSON.stringify({
    eventType: event?.eventType,
    pageId,
    title: event?.content?.title,
    newVersion,
    updateTrigger: event?.updateTrigger,
    selfGenerated: event?.selfGenerated,
  }));

  if (!pageId || !newVersion) {
    console.log('[spike] FAIL: event has no page id or version number');
    return;
  }

  // ---- Test B: current and previous version, in both body formats ----
  const versionsToTry = newVersion > 1 ? [newVersion, newVersion - 1] : [newVersion];
  for (const version of versionsToTry) {
    for (const format of ['storage', 'atlas_doc_format']) {
      const result = await fetchPageVersion(pageId, version, format);
      console.log(`[spike] TEST B version=${version} format=${format}`, JSON.stringify(result));
    }
  }

  // ---- Test A: write to Jira from the same handler ----
  const jiraResult = await writeToNewestJiraIssue({
    pageId,
    version: newVersion,
    receivedAt: new Date().toISOString(),
  });
  console.log('[spike] TEST A jira write', JSON.stringify(jiraResult));
}

/**
 * Runs the same checks on demand, without waiting for a Confluence event.
 * It picks the most recently modified page by itself and returns a report
 * (sizes and short previews only). The Jira issue panel calls this.
 */
export async function runSpike() {
  const report = { steps: [] };

  // Find the most recently modified page the app can see.
  const list = await api
    .asApp()
    .requestConfluence(route`/wiki/api/v2/pages?limit=5&sort=-modified-date`, {
      headers: { Accept: 'application/json' },
    });
  if (!list.ok) {
    report.steps.push({ step: 'list pages', ok: false, status: list.status, error: (await list.text()).slice(0, 300) });
    return report;
  }
  const pages = (await list.json()).results ?? [];
  report.steps.push({
    step: 'list pages',
    ok: true,
    pages: pages.map((p) => ({ id: p.id, title: p.title, version: p.version?.number })),
  });

  // Prefer a page that has more than one version, so Test B has something old to fetch.
  const page = pages.find((p) => (p.version?.number ?? 1) > 1) ?? pages[0];
  if (page) {
    const current = page.version?.number ?? 1;
    const versions = current > 1 ? [current, current - 1] : [current];
    for (const version of versions) {
      for (const format of ['storage', 'atlas_doc_format']) {
        const result = await fetchPageVersion(page.id, version, format);
        report.steps.push({ step: `TEST B page=${page.id} version=${version} format=${format}`, ...result });
      }
    }
    const jira = await writeToNewestJiraIssue({ pageId: page.id, version: current, receivedAt: new Date().toISOString() });
    report.steps.push({ step: 'jira write', ...jira });
  }

  console.log('[spike] on-demand report', JSON.stringify(report));
  return report;
}
