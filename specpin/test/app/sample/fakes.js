// Fakes for the sample tests (stage-4.md 4.1). The site is one object that is both a
// ConfluenceClient and a ConfluenceWriter over the same in-memory pages, so a page that was
// written can be read back.
import { createPinRepo } from '../../../src/core/pin-store.js';
import { createSampleRepo } from '../../../src/core/sample-store.js';
import { createFakeKv, createFakeJira, createFakeClock } from '../pins/fakes.js';

export { createFakeKv, createFakeJira, createFakeClock };

const NOT_FOUND = { ok: false, reason: 'not-found', status: 404, retryAfterSeconds: null };

/**
 * @param {{ spaces?: Array<{id: string, type: string, ownerId: string|null}>,
 *           pages?: Object }} [options]  pages: { [id]: { title, spaceId, versions: { [n]: doc } } }
 */
export function createFakeSite({ spaces = [], pages = {} } = {}) {
  const calls = [];
  const forced = new Map();
  const denied = new Set();
  const trashed = new Set();
  const stale = new Set();
  let nextId = 9001;

  const latest = (page) => Math.max(...Object.keys(page.versions).map(Number));
  const take = (method) => {
    const r = forced.get(method);
    forced.delete(method);
    return r;
  };

  const site = {
    calls,
    pages,
    setWriteResult(method, result) { forced.set(method, result); },
    denySpace(spaceId) { denied.add(spaceId); },
    trashPage(pageId) { trashed.add(pageId); },
    serveStaleOnce(pageId) { stale.add(pageId); },
    /** A hand edit in Confluence: a new version the app did not write. */
    editByHand(pageId, doc) {
      const page = pages[pageId];
      page.versions[latest(page) + 1] = structuredClone(doc);
    },
    callsOf(method) { return calls.filter((c) => c.method === method); },

    async getPage(pageId, { withBody = true } = {}) {
      calls.push({ method: 'getPage', pageId, withBody });
      const page = pages[pageId];
      if (!page || trashed.has(pageId)) return NOT_FOUND;
      let n = latest(page);
      if (stale.has(pageId) && n > 1) {
        stale.delete(pageId);
        n -= 1;
      }
      return {
        ok: true,
        page: { id: pageId, title: page.title, version: n, url: `https://site/wiki/pages/${pageId}`, doc: withBody ? structuredClone(page.versions[n]) : null },
      };
    },

    async listSpaces() {
      calls.push({ method: 'listSpaces' });
      const forcedResult = take('listSpaces');
      if (forcedResult) return forcedResult;
      return { ok: true, spaces: structuredClone(spaces) };
    },

    async createPage({ spaceId, title, doc }) {
      calls.push({ method: 'createPage', spaceId, title });
      const forcedResult = take('createPage');
      if (forcedResult) return forcedResult;
      if (denied.has(spaceId)) return { ok: false, reason: 'not-allowed', status: 404 };
      if (Object.values(pages).some((p) => p.spaceId === spaceId && p.title === title)) {
        return { ok: false, reason: 'invalid', status: 400 };
      }
      const id = String(nextId++);
      pages[id] = { title, spaceId, versions: { 1: structuredClone(doc) } };
      return { ok: true, pageId: id, version: 1 };
    },

    async updatePage({ pageId, title, version, doc, message }) {
      calls.push({ method: 'updatePage', pageId, version, message });
      const forcedResult = take('updatePage');
      if (forcedResult) return forcedResult;
      const page = pages[pageId];
      if (!page) return { ok: false, reason: 'not-allowed', status: 404 };
      if (version !== latest(page) + 1) return { ok: false, reason: 'conflict', status: 409 };
      page.title = title;
      page.versions[version] = structuredClone(doc);
      // An update restores a trashed page (G2). The fake does the same, so a test can prove it is never sent.
      trashed.delete(pageId);
      return { ok: true, pageId, version };
    },
  };
  return site;
}

export const ACCOUNT = 'acct-1';
export const SPACES = [
  { id: '100', type: 'personal', ownerId: ACCOUNT },
  { id: '200', type: 'global', ownerId: 'someone' },
];

/** Everything the sample use cases need. */
export function setup({ spaces = SPACES, canEdit = true, pages = {} } = {}) {
  const kv = createFakeKv();
  const site = createFakeSite({ spaces, pages });
  const logLines = [];
  const waits = [];
  const deps = {
    pinRepo: createPinRepo(kv),
    sampleRepo: createSampleRepo(kv),
    confluence: site,
    writer: site,
    jira: createFakeJira({ canEdit }),
    clock: createFakeClock('2026-12-16T09:30:00.000Z'),
    wait: async (ms) => { waits.push(ms); },
    log: (line) => logLines.push(line),
  };
  const ctx = { accountId: ACCOUNT, issueId: '10042', issueKey: 'SPEC-2' };
  return { kv, site, deps, ctx, logLines, waits };
}
