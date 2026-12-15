// In-memory fakes for slice A (contract section 4). Each seam has the same methods as the real one.

/** KeyValueStore fake. Copies values in and out so tests catch code that mutates stored objects. */
export function createFakeKv() {
  const map = new Map();
  const calls = [];
  const failures = new Map();

  function maybeFail(method) {
    if (failures.has(method)) {
      const error = failures.get(method);
      failures.delete(method);
      throw error;
    }
  }
  const clone = (v) => structuredClone(v);

  return {
    calls,
    dump: () => Object.fromEntries([...map].map(([k, v]) => [k, clone(v)])),
    failNext(method, error = new Error('fake storage failure')) {
      failures.set(method, error);
    },
    async get(key) {
      calls.push({ method: 'get', key });
      maybeFail('get');
      return map.has(key) ? clone(map.get(key)) : undefined;
    },
    async set(key, value) {
      calls.push({ method: 'set', key });
      maybeFail('set');
      if (value === null || value === undefined) throw new Error('fake kv: value must not be null');
      map.set(key, clone(value));
    },
    async delete(key) {
      calls.push({ method: 'delete', key });
      maybeFail('delete');
      map.delete(key);
    },
    async listByPrefix(prefix, { maxItems = 200 } = {}) {
      calls.push({ method: 'listByPrefix', prefix });
      maybeFail('listByPrefix');
      const all = [...map].filter(([k]) => k.startsWith(prefix)).map(([key, value]) => ({ key, value: clone(value) }));
      return { items: all.slice(0, maxItems), truncated: all.length > maxItems };
    },
    async transact(ops) {
      calls.push({ method: 'transact', keys: ops.map((o) => o.key) });
      maybeFail('transact');
      const keys = ops.map((o) => o.key);
      if (ops.length < 1 || ops.length > 25) throw new Error('fake kv: 1 to 25 operations');
      if (new Set(keys).size !== keys.length) throw new Error('fake kv: each key once');
      if (ops.some((o) => o.type === 'set' && (o.value === null || o.value === undefined))) {
        throw new Error('fake kv: value must not be null');
      }
      for (const op of ops) {
        if (op.type === 'set') map.set(op.key, clone(op.value));
        else map.delete(op.key);
      }
    },
  };
}

/** ConfluenceClient fake. `pages` is { [id]: { title, url, versions: { [n]: doc } } }. */
export function createFakeConfluence({ pages = {} } = {}) {
  const calls = [];
  const forced = new Map();
  return {
    calls,
    setResult(pageId, result) {
      forced.set(pageId, result);
    },
    addVersion(pageId, n, doc) {
      pages[pageId].versions[n] = doc;
    },
    async getPage(pageId, { version, withBody = true } = {}) {
      calls.push({ pageId, version, withBody });
      if (forced.has(pageId)) return forced.get(pageId);
      const page = pages[pageId];
      if (!page) return { ok: false, reason: 'not-found', status: 404, retryAfterSeconds: null };
      const n = version ?? Math.max(...Object.keys(page.versions).map(Number));
      if (!page.versions[n]) return { ok: false, reason: 'not-found', status: 404, retryAfterSeconds: null };
      return {
        ok: true,
        page: { id: pageId, title: page.title, version: n, url: page.url ?? null, doc: withBody ? structuredClone(page.versions[n]) : null },
      };
    },
  };
}

/** JiraClient fake. */
export function createFakeJira({ canEdit = true, available = true, visible = {} } = {}) {
  const calls = [];
  const self = {
    calls,
    canEdit,
    async canEditIssue(issueId) {
      calls.push({ method: 'canEditIssue', issueId });
      return self.canEdit;
    },
    async getVisibleIssues(issueIds) {
      calls.push({ method: 'getVisibleIssues', issueIds });
      if (!available) return { available: false, issues: [] };
      return { available: true, issues: issueIds.filter((id) => visible[id]).map((id) => ({ id, ...visible[id] })) };
    },
  };
  return self;
}

/** Clock fake. Advance it between a pin and a re-pin: pinnedAt identifies a baseline. */
export function createFakeClock(iso) {
  let ms = Date.parse(iso);
  return {
    now: () => new Date(ms),
    advance(by) {
      ms += by;
    },
  };
}
