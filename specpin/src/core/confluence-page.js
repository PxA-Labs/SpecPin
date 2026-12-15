// Pure helpers for the Confluence REST v2 "get page" answer (stage-3-app.md 14.2).
// The adapter in src/adapters/confluence-client.js makes the call. Everything that can
// be decided without a network lives here, so it is unit-tested.

/** An id that is safe to put in a REST path. Same rule as the resolver validators (8.4). */
const ID_RULE = /^[1-9][0-9]{0,18}$/;

/**
 * Is this a page id we are willing to put in a URL?
 * @param {unknown} value
 * @returns {boolean}
 */
export function isPageId(value) {
  return typeof value === 'string' && ID_RULE.test(value);
}

/**
 * Turn the JSON of GET /wiki/api/v2/pages/{id} into PageData.
 * The ADF body arrives as a JSON string inside the JSON (F12), so it is parsed twice.
 *
 * @param {Object} json
 * @param {boolean} withBody
 * A page whose status is 'trashed' or 'deleted' counts as gone: the API does not say whether such a
 * page answers 404 or 200 (H9), so both are covered. Other statuses are readable.
 *
 * @returns {{ ok: true, page: Object } | { ok: false, reason: 'bad-body' | 'not-found' }}
 */
export function parsePageResponse(json, withBody) {
  const BAD = { ok: false, reason: 'bad-body' };
  if (json === null || typeof json !== 'object') return BAD;
  if (json.status === 'trashed' || json.status === 'deleted') return { ok: false, reason: 'not-found' };
  const version = json.version?.number;
  const hasId = (typeof json.id === 'string' && json.id !== '') || Number.isInteger(json.id);
  if (!hasId || !Number.isInteger(version)) return BAD;

  let doc = null;
  if (withBody) {
    doc = readAdf(json.body?.atlas_doc_format?.value);
    if (doc === null) return BAD;
  }
  return {
    ok: true,
    page: {
      id: String(json.id),
      title: String(json.title ?? ''), // Display only. Never stored, never logged.
      version,
      url: pageUrl(json._links),
      doc,
    },
  };
}

/** Parse the ADF value (a string in practice, an object if the API ever changes). null if not a doc. */
function readAdf(value) {
  let doc = value;
  if (typeof value === 'string') {
    try {
      doc = JSON.parse(value);
    } catch {
      return null;
    }
  }
  const isDoc = doc !== null && typeof doc === 'object' && doc.type === 'doc' && Array.isArray(doc.content);
  return isDoc ? doc : null;
}

/** base + webui when both are strings, else null. */
function pageUrl(links) {
  if (links && typeof links.base === 'string' && typeof links.webui === 'string') {
    return links.base + links.webui;
  }
  return null;
}

/**
 * Map an HTTP status other than 200 to a failed PageResult (stage-3-app.md 4.2).
 * 404 and 403 are both "not-found": the API does not say whether the page is missing
 * or hidden from the caller (F12).
 *
 * @param {number} status
 * @param {string|null|undefined} retryAfterHeader   Value of the Retry-After header, if any.
 * @returns {{ ok: false, reason: string, status: number, retryAfterSeconds: number|null }}
 */
export function failureFromStatus(status, retryAfterHeader) {
  if (status === 404 || status === 403) return fail('not-found', status, null);
  if (status === 429) return fail('rate-limited', status, parseRetryAfter(retryAfterHeader));
  return fail('error', status, null);
}

function fail(reason, status, retryAfterSeconds) {
  return { ok: false, reason, status, retryAfterSeconds };
}

/** Retry-After in seconds, or null. A date form of the header is not used: null means "use the default". */
function parseRetryAfter(header) {
  if (typeof header !== 'string' || !/^\d{1,6}$/.test(header.trim())) return null;
  return Number(header.trim());
}
