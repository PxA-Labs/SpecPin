// In-memory fakes for slice B tests (stage-3-app.md 4). No Forge, no network.

import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sectionise, hashSection } from '../../../src/engine/index.js';

const HERE = dirname(fileURLToPath(import.meta.url));
export const CASES_DIR = join(HERE, '..', '..', 'acceptance', 'cases');

/** Read one acceptance fixture file. Read-only: fixtures are never edited. */
export function readCase(caseName, file) {
  return JSON.parse(readFileSync(join(CASES_DIR, caseName, file), 'utf8'));
}

/**
 * A PinView for every pin of an acceptance case, baselined on the case's `before` document.
 * @param {string} caseName
 * @param {{ pageId?: string, pinnedVersion?: number }} [options]
 */
export function viewsFromCase(caseName, { pageId = '98765', pinnedVersion = 1 } = {}) {
  const before = sectionise(readCase(caseName, 'before.adf.json'));
  const pins = readCase(caseName, 'pins.json').pins;
  return pins.map((pin, i) => {
    const section = before.find((s) => s.path.join('\u0001') === pin.path.join('\u0001') && s.occurrence === pin.occurrence);
    return makeView({
      issueId: String(10001 + i), issueKey: pin.issueKey, pageId, pinnedVersion,
      sections: [{ pinId: 's1', path: pin.path, occurrence: pin.occurrence, hash: hashSection(section) }],
    });
  });
}

/** A fresh PinView (no check yet), as mergeView would build it (6.3). */
export function makeView({ issueId = '10001', issueKey = 'SPEC-1', pageId = '98765', pinnedVersion = 1, sections, needsRepin = false }) {
  return {
    schemaVersion: 1, issueId, issueKey, pageId, pinnedVersion, normaliserVersion: 1,
    pinnedAt: '2026-12-16T09:30:00.000Z', pinnedBy: 'acct', acknowledgedAt: null, acknowledgedBy: null,
    sections: sections.map((s) => ({
      pinId: s.pinId, pinnedPath: s.path, pinnedOccurrence: s.occurrence, hash: s.hash,
      acknowledgedHash: s.acknowledgedHash ?? null,
      path: s.path, occurrence: s.occurrence, verdict: 'unchanged', currentHash: s.hash,
      sinceVersion: pinnedVersion, flagged: false, acknowledged: false,
    })),
    state: 'current', lastCheckedVersion: pinnedVersion, changedInVersion: null, checkedAt: null,
    lastError: null, needsRepin,
  };
}

/** Same merge rule as the real mergeView, for the fields a check changes. */
function applyCheck(view, check) {
  const next = structuredClone(view);
  for (const cs of check.sections) {
    const s = next.sections.find((x) => x.pinId === cs.pinId);
    Object.assign(s, { path: cs.path, occurrence: cs.occurrence, verdict: cs.verdict, currentHash: cs.currentHash, sinceVersion: cs.sinceVersion });
    s.flagged = s.verdict === 'changed' || s.verdict === 'removed';
    s.acknowledged = s.flagged && (s.currentHash ?? 'removed') === s.acknowledgedHash;
  }
  next.lastCheckedVersion = check.lastCheckedVersion;
  next.checkedAt = check.checkedAt;
  next.lastError = check.lastError;
  const flagged = next.sections.filter((s) => s.flagged);
  next.state = flagged.length === 0 ? 'current' : flagged.every((s) => s.acknowledged) ? 'acknowledged' : 'changed';
  // Same rule as mergeView (6.3 step 6). The fake once left this at null; test/unit/fake-drift.test.js now guards it.
  const counted = flagged.filter((s) => next.state === 'acknowledged' || !s.acknowledged);
  next.changedInVersion = next.state === 'current' ? null : Math.min(...counted.map((s) => s.sinceVersion));
  return next;
}

/**
 * Fake PinRepo (4.5). Keeps views in an array. saveCheck follows 7.3: 'gone' when the pin or
 * its pinnedAt is different, 'stale' when a newer check is stored, else it saves and updates the view.
 */
export function createFakePinRepo(views = []) {
  const repo = {
    views: views.map((v) => structuredClone(v)),
    savedChecks: [],
    calls: [],
    _failSave: 0,
    failNextSave() { repo._failSave += 1; },
    async listViewsForPage(pageId) {
      repo.calls.push({ method: 'listViewsForPage', pageId });
      return { views: repo.views.filter((v) => v.pageId === pageId).map((v) => structuredClone(v)), dangling: 0, truncated: false };
    },
    async listAllViews() {
      repo.calls.push({ method: 'listAllViews' });
      return { views: repo.views.map((v) => structuredClone(v)), truncated: false };
    },
    async getView(issueId) {
      repo.calls.push({ method: 'getView', issueId });
      const v = repo.views.find((x) => x.issueId === issueId);
      return v ? structuredClone(v) : null;
    },
    async saveCheck(check) {
      repo.calls.push({ method: 'saveCheck', issueId: check.issueId });
      if (repo._failSave > 0) {
        repo._failSave -= 1;
        throw new Error('fake storage failure');
      }
      const i = repo.views.findIndex((v) => v.issueId === check.issueId);
      if (i < 0 || repo.views[i].pinnedAt !== check.pinnedAt) return 'gone';
      if (repo.views[i].lastCheckedVersion > check.lastCheckedVersion) return 'stale';
      repo.savedChecks.push(structuredClone(check));
      repo.views[i] = applyCheck(repo.views[i], check);
      return 'saved';
    },
  };
  return repo;
}

/** Fake ConfluenceClient (4.2). pages: { [id]: { title, url, versions: { [n]: doc } } } */
export function createFakeConfluence({ pages = {} } = {}) {
  const forced = new Map();
  const fake = {
    calls: [],
    setResult(pageId, result) { forced.set(pageId, result); },
    addVersion(pageId, n, doc) { pages[pageId].versions[n] = doc; },
    async getPage(pageId, options = {}) {
      const { version, withBody = true } = options;
      fake.calls.push({ pageId, version, withBody });
      if (forced.has(pageId)) return forced.get(pageId);
      const page = pages[pageId];
      if (!page) return notFound();
      const versions = Object.keys(page.versions).map(Number);
      const v = version ?? Math.max(...versions);
      if (!(v in page.versions)) return notFound();
      return { ok: true, page: { id: pageId, title: page.title ?? '', version: v, url: page.url ?? null, doc: withBody ? structuredClone(page.versions[v]) : null } };
    },
  };
  return fake;
}

function notFound() {
  return { ok: false, reason: 'not-found', status: 404, retryAfterSeconds: null };
}

/** Fake Jira (4.3). visible: { [issueId]: { key, summary } } */
export function createFakeJira({ canEdit = true, available = true, visible = {} } = {}) {
  const fake = {
    calls: [],
    async canEditIssue(issueId) { fake.calls.push({ method: 'canEditIssue', issueId }); return canEdit; },
    async getVisibleIssues(ids) {
      fake.calls.push({ method: 'getVisibleIssues', ids });
      if (!available) return { available: false, issues: [] };
      return { available: true, issues: ids.filter((id) => visible[id]).map((id) => ({ id, ...visible[id] })) };
    },
  };
  return fake;
}

/** Fake clock (4.4). */
export function createFakeClock(iso = '2026-12-16T10:00:00.000Z') {
  let t = new Date(iso).getTime();
  return { now: () => new Date(t), advance(ms) { t += ms; } };
}

/** A log collector. `lines` holds every finished line. */
export function createLog() {
  const lines = [];
  return { lines, log: (line) => lines.push(line) };
}

/** A trigger event as Confluence sends it (no page body). */
export function makeEvent(pageId, version, extra = {}) {
  return { eventType: 'avi:confluence:updated:page', selfGenerated: false, updateTrigger: 'edit_page', content: { id: pageId, version: { number: version } }, ...extra };
}

/** Everything a handler needs, in one call. */
export function makeDeps({ views = [], pages = {}, ...rest } = {}) {
  const pinRepo = createFakePinRepo(views);
  const confluence = createFakeConfluence({ pages });
  const clock = createFakeClock();
  const logger = createLog();
  return { pinRepo, confluence, clock, log: logger.log, logLines: logger.lines, ...rest };
}
