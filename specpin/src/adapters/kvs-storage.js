// The storage seam over @forge/kvs (contract 14.1). Thin on purpose: no logic worth testing.
// API shapes checked at developer.atlassian.com/platform/forge/runtime-reference/storage-api-query/
// and .../storage-reference/kvs-transactions/. Needs the scope storage:app.
import { kvs, WhereConditions } from '@forge/kvs';

const PAGE_SIZE = 20; // inside both documented maximums (contract F3)
const DEFAULT_MAX_ITEMS = 200;

async function listByPrefix(prefix, options = {}) {
  const maxItems = options.maxItems ?? DEFAULT_MAX_ITEMS;
  const items = [];
  let cursor; // lives only in this loop: Forge says never to store cursors
  for (;;) {
    let query = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(PAGE_SIZE);
    if (cursor) query = query.cursor(cursor);
    const page = await query.getMany();
    for (const r of page.results) items.push({ key: r.key, value: r.value });
    if (items.length > maxItems) return { items: items.slice(0, maxItems), truncated: true };
    if (!page.nextCursor) return { items, truncated: false };
    // Cap reached with more pages behind it. A final empty page would make this
    // a false "truncated", which is the safe side.
    if (items.length === maxItems) return { items, truncated: true };
    cursor = page.nextCursor;
  }
}

async function transact(ops) {
  let tx = kvs.transact();
  for (const op of ops) tx = op.type === 'set' ? tx.set(op.key, op.value) : tx.delete(op.key);
  await tx.execute();
}

/** @returns {Object} KeyValueStore */
export function createKvsStorage() {
  return {
    get: (key) => kvs.get(key),
    set: (key, value) => kvs.set(key, value),
    delete: (key) => kvs.delete(key),
    listByPrefix,
    transact,
  };
}
