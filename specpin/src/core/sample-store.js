// The sample register (stage-4.md 5): the proof that SpecPin created a page.
// It lives in app storage, which a user cannot write to. A label or a title on the page
// would not be proof, because anyone can add those. Stores ids and numbers only.

const PREFIX = 'sample:';
const MAX_RECORDS = 200;

/** @param {string} pageId */
export function sampleKey(pageId) {
  return `${PREFIX}${pageId}`;
}

/**
 * @param {Object} kv KeyValueStore
 * @returns {Object} SampleRepo
 */
export function createSampleRepo(kv) {
  return {
    /** @returns {Promise<Object|null>} */
    async get(pageId) {
      const record = await kv.get(sampleKey(pageId));
      return record ?? null;
    },

    /** The caller's newest record, or null. Other users' records are ignored. */
    async findForUser(accountId) {
      const { items } = await kv.listByPrefix(PREFIX, { maxItems: MAX_RECORDS });
      const mine = items.map((e) => e.value).filter((r) => r && r.createdBy === accountId);
      if (mine.length === 0) return null;
      return mine.reduce((best, r) => (String(r.createdAt) > String(best.createdAt) ? r : best));
    },

    async save(record) {
      await kv.set(sampleKey(record.pageId), record);
    },

    /** Deletes the register entry. It never deletes a page. */
    async remove(pageId) {
      await kv.delete(sampleKey(pageId));
    },
  };
}
