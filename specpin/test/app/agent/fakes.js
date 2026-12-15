// In-memory fakes for the agent tests. Kept here on purpose: this folder imports no other builder's fakes.

/** Key-value fake that records every call, so a test can prove nothing was written. */
export function createFakeKv() {
  const map = new Map();
  const calls = [];
  return {
    calls,
    writes: () => calls.filter((c) => ['set', 'delete', 'transact'].includes(c.method)),
    async get(key) {
      calls.push({ method: 'get', key });
      return map.has(key) ? structuredClone(map.get(key)) : undefined;
    },
    async set(key, value) {
      calls.push({ method: 'set', key });
      map.set(key, structuredClone(value));
    },
    async delete(key) {
      calls.push({ method: 'delete', key });
      map.delete(key);
    },
    async listByPrefix(prefix, { maxItems = 200 } = {}) {
      calls.push({ method: 'listByPrefix', prefix });
      const all = [...map].filter(([k]) => k.startsWith(prefix)).map(([key, value]) => ({ key, value: structuredClone(value) }));
      return { items: all.slice(0, maxItems), truncated: all.length > maxItems };
    },
    async transact(ops) {
      calls.push({ method: 'transact', keys: ops.map((o) => o.key) });
      for (const op of ops) {
        if (op.type === 'set') map.set(op.key, structuredClone(op.value));
        else map.delete(op.key);
      }
    },
  };
}

/** Confluence fake. `pages` is { [id]: { title, url, versions: { [n]: doc } } }. */
export function createFakeConfluence({ pages = {} } = {}) {
  const calls = [];
  const forced = new Map();
  return {
    calls,
    setResult(pageId, result) {
      forced.set(pageId, result);
    },
    setThrow(error) {
      forced.set('*throw', error);
    },
    async getPage(pageId, { version, withBody = true } = {}) {
      calls.push({ pageId, version, withBody });
      if (forced.has('*throw')) throw forced.get('*throw');
      if (forced.has(pageId)) return forced.get(pageId);
      const page = pages[pageId];
      if (!page) return { ok: false, reason: 'not-found', status: 404, retryAfterSeconds: null };
      const n = version ?? Math.max(...Object.keys(page.versions).map(Number));
      if (!page.versions[n]) return { ok: false, reason: 'not-found', status: 404, retryAfterSeconds: null };
      return { ok: true, page: { id: pageId, title: page.title, version: n, url: page.url ?? null, doc: withBody ? structuredClone(page.versions[n]) : null } };
    },
  };
}

/** Jira fake. `visible` is { [issueKeyOrId]: { id, key, summary } }. */
export function createFakeJira({ canEdit = true, available = true, visible = {} } = {}) {
  const calls = [];
  return {
    calls,
    async canEditIssue(issueId) {
      calls.push({ method: 'canEditIssue', issueId });
      return canEdit;
    },
    async getVisibleIssues(refs) {
      calls.push({ method: 'getVisibleIssues', refs });
      if (!available) return { available: false, issues: [] };
      return { available: true, issues: refs.filter((r) => visible[r]).map((r) => ({ ...visible[r] })) };
    },
  };
}

/** A panel state shaped like the real one, for tests of the pure functions. */
export function makePanel({ pinned = true, access = 'ok', trust = 'verified', state = 'current', sections, pin = {}, page = {}, issue = {} } = {}) {
  const base = { issue: { id: '10042', key: 'SPEC-2', ...issue }, canEdit: true, limits: { maxSections: 20 } };
  if (!pinned) return { ...base, page: null, pin: null };
  const hidden = access !== 'ok';
  return {
    ...base,
    page: {
      id: '98765',
      access,
      title: hidden ? null : 'Checkout spec',
      url: hidden ? null : 'https://x.atlassian.net/wiki/spaces/K/pages/98765',
      currentVersion: hidden ? null : 3,
      ...page,
    },
    pin: {
      state,
      trust,
      pinnedVersion: 1,
      pinnedAt: '2026-12-16T09:00:00.000Z',
      pinnedBy: 'acc-secret-1',
      lastCheckedVersion: 3,
      checkedAt: '2026-12-16T09:05:00.000Z',
      changedInVersion: state === 'current' ? null : 2,
      acknowledgedAt: state === 'acknowledged' ? '2026-12-16T09:06:00.000Z' : null,
      acknowledgedBy: state === 'acknowledged' ? 'acc-secret-2' : null,
      needsRepin: false,
      lastError: null,
      titlesRedacted: hidden,
      sections: sections ?? [
        { pinId: 'a'.repeat(64), label: hidden ? 'Section 1' : 'Checkout > Refunds', pinnedLabel: 'x', verdict: state === 'current' ? 'unchanged' : 'changed', flagged: state === 'changed', acknowledged: state === 'acknowledged', sinceVersion: 3, note: null },
        { pinId: 'b'.repeat(64), label: hidden ? 'Section 2' : 'Checkout > Shipping', pinnedLabel: 'y', verdict: 'unchanged', flagged: false, acknowledged: false, sinceVersion: 3, note: null },
      ],
      ...pin,
    },
  };
}
