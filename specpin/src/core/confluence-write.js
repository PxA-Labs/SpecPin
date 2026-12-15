// Pure request builders and response parsers for writing pages (stage-4.md 4.1).
// The adapter in src/adapters/confluence-writer.js makes the calls.
// Docs: https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/
// Never put response text into a result: an error body can contain page titles.

const FORMAT = 'atlas_doc_format';

/** @returns {Object} The JSON body for POST /wiki/api/v2/pages. */
export function createPageBody({ spaceId, title, doc }) {
  return { spaceId, status: 'current', title, body: { representation: FORMAT, value: JSON.stringify(doc) } };
}

/** @returns {Object} The JSON body for PUT /wiki/api/v2/pages/{id}. `version` is the NEW number. */
export function updatePageBody({ pageId, title, version, doc, message }) {
  return {
    id: pageId,
    status: 'current',
    title,
    body: { representation: FORMAT, value: JSON.stringify(doc) },
    version: { number: version, message },
  };
}

function failure(reason, status) {
  return { ok: false, reason, status };
}

/**
 * @param {number} status
 * @param {any} json  Parsed body, or null.
 * @returns {{ ok: true, pageId: string, version: number } | { ok: false, reason: string, status: number }}
 */
export function parseWriteResponse(status, json) {
  if (status === 200) {
    const idOk = (typeof json?.id === 'string' && json.id !== '') || Number.isInteger(json?.id);
    const version = json?.version?.number;
    if (!idOk || !Number.isInteger(version)) return failure('error', status);
    return { ok: true, pageId: String(json.id), version };
  }
  if (status === 403 || status === 404) return failure('not-allowed', status);
  if (status === 400) return failure('invalid', status);
  if (status === 409) return failure('conflict', status);
  if (status === 429) return failure('rate-limited', status);
  return failure('error', status);
}

/**
 * @param {number} status
 * @param {any} json
 * @returns {{ ok: true, spaces: Array<{ id: string, type: string, ownerId: string|null }> } |
 *           { ok: false, reason: 'rate-limited'|'error', status: number }}
 */
export function parseSpacesResponse(status, json) {
  if (status === 429) return failure('rate-limited', status);
  if (status !== 200 || !json || !Array.isArray(json.results)) return failure('error', status);
  const spaces = [];
  for (const r of json.results) {
    const hasId = (typeof r?.id === 'string' && r.id !== '') || Number.isInteger(r?.id);
    if (!hasId || typeof r.type !== 'string') continue;
    const ownerId = typeof r.spaceOwnerId === 'string' ? r.spaceOwnerId : typeof r.authorId === 'string' ? r.authorId : null;
    spaces.push({ id: String(r.id), type: r.type, ownerId });
  }
  return { ok: true, spaces };
}
