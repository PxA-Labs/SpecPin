// Pin repository (contract 7): the only place that knows the storage keys.
// It takes a KeyValueStore, so tests use an in-memory fake and the app uses the Forge key-value package.
import { mergeView } from './pin-model.js';

const DEFAULT_MAX_ITEMS = 200;

/** @param {string} issueId */
export function pinKey(issueId) {
  return `pin:${issueId}`;
}
/** @param {string} issueId */
export function checkKey(issueId) {
  return `check:${issueId}`;
}
/** @param {string} pageId @param {string} issueId */
export function pageIndexKey(pageId, issueId) {
  return `page:${pageId}:${issueId}`;
}
/** The trailing colon matters: without it page 12 would also match page 123. */
export function pageIndexPrefix(pageId) {
  return `page:${pageId}:`;
}

/**
 * @param {Object} kv KeyValueStore
 * @returns {Object} PinRepo
 */
export function createPinRepo(kv) {
  async function getView(issueId) {
    const pin = await kv.get(pinKey(issueId));
    if (!pin) return null;
    const check = await kv.get(checkKey(issueId));
    return mergeView(pin, check);
  }

  async function listViewsForPage(pageId, options = {}) {
    const maxItems = options.maxItems ?? DEFAULT_MAX_ITEMS;
    const { items, truncated } = await kv.listByPrefix(pageIndexPrefix(pageId), { maxItems });
    const views = [];
    let dangling = 0;
    for (const entry of items) {
      const view = await getView(entry.value.issueId);
      // An index entry with no pin, or pointing at another page, is harmless leftovers.
      if (!view || view.pageId !== pageId) dangling += 1;
      else views.push(view);
    }
    return { views, dangling, truncated };
  }

  async function listAllViews(options = {}) {
    const maxItems = options.maxItems ?? DEFAULT_MAX_ITEMS;
    const pins = await kv.listByPrefix('pin:', { maxItems });
    const checks = await kv.listByPrefix('check:', { maxItems });
    const checkByIssue = new Map(checks.items.map((e) => [e.value.issueId, e.value]));
    const views = pins.items.map((e) => mergeView(e.value, checkByIssue.get(e.value.issueId)));
    return { views, truncated: pins.truncated };
  }

  async function savePin(pin, options = {}) {
    const { issueId, pageId } = pin;
    const ops = [
      { type: 'set', key: pageIndexKey(pageId, issueId), value: { issueId } },
      { type: 'set', key: pinKey(issueId), value: pin },
      // A new baseline makes old observations meaningless.
      { type: 'delete', key: checkKey(issueId) },
    ];
    const previous = options.previousPageId;
    if (previous && previous !== pageId) ops.push({ type: 'delete', key: pageIndexKey(previous, issueId) });
    await kv.transact(ops);
  }

  /**
   * Save an acknowledged pin, only if the same baseline is still stored.
   * Acknowledge reads the pin, makes REST calls, then writes: someone may have removed or
   * re-pinned meanwhile. A bare set would bring a removed pin back with no `page:` entry,
   * and the trigger would never check it. So re-read, and write the index entry too.
   * @returns {Promise<'saved'|'gone'>}
   */
  async function saveAcknowledgement(pin) {
    const stored = await kv.get(pinKey(pin.issueId));
    if (!stored || stored.pinnedAt !== pin.pinnedAt || stored.pageId !== pin.pageId) return 'gone';
    // Never touches check: the two records have different writers (contract 5.3).
    await kv.transact([
      { type: 'set', key: pinKey(pin.issueId), value: pin },
      { type: 'set', key: pageIndexKey(pin.pageId, pin.issueId), value: { issueId: pin.issueId } },
    ]);
    return 'saved';
  }

  async function saveCheck(check) {
    const pin = await kv.get(pinKey(check.issueId));
    if (!pin || pin.pinnedAt !== check.pinnedAt) return 'gone';
    const existing = await kv.get(checkKey(check.issueId));
    if (existing && existing.pinnedAt === check.pinnedAt && existing.lastCheckedVersion > check.lastCheckedVersion) {
      return 'stale';
    }
    // An equal version is written, so a successful repeat can clear lastError.
    await kv.set(checkKey(check.issueId), check);
    return 'saved';
  }

  async function deletePin(issueId, pageId) {
    await kv.transact([
      { type: 'delete', key: pinKey(issueId) },
      { type: 'delete', key: checkKey(issueId) },
      { type: 'delete', key: pageIndexKey(pageId, issueId) },
    ]);
  }

  return { getView, listViewsForPage, listAllViews, savePin, saveAcknowledgement, saveCheck, deletePin };
}
