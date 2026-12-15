// Detection: compare pinned sections with a new page version (stage-3-app.md 11).
//
// Plain module. Everything outside (pin storage, Confluence, the clock, logging) arrives in
// `deps`, so the tests run without Forge. Only src/adapters/trigger.js knows about Forge.
//
// Logging rule (3.3): log only ids, version numbers, counts, verdicts and error codes.
// Never a heading, a page title, an issue summary or page text.

import { comparePage } from '../engine/index.js';
import { buildCheckRecord, buildErrorCheck, stateOf } from './check-model.js';
import { isPageId } from './confluence-page.js';
import { inventoryAdf, formatInventoryLine } from './adf-inventory.js';

/**
 * @typedef {Object} CheckDeps
 * @property {Object} pinRepo       PinRepo (stage-3-app.md 7.2).
 * @property {Object} confluence    ConfluenceClient. As-app for the trigger, as-user for Check now.
 * @property {{ now: () => Date }} clock
 * @property {(line: string) => void} log   Receives a finished line. Adapters pass console.log.
 * @property {() => number} [remainingMs]   Milliseconds left in this invocation. Trigger only.
 * @property {boolean} [devDiagnostics]     true only in the DEVELOPMENT environment. Trigger only.
 *
 * @typedef {Object} TriggerSummary
 * @property {'ignored'|'no-pins'|'up-to-date'|'page-unreadable'|'checked'|'retry'} outcome
 * @property {string|null} reason
 * @property {string|null} pageId
 * @property {number|null} version
 * @property {number} pins
 * @property {number} checked
 * @property {number} flagged
 * @property {number} skipped
 * @property {number} failed
 * @property {number|null} retryAfterSeconds
 */

/** Stop starting new pins when less than this is left (11.3 step 7.1). */
const MIN_REMAINING_MS = 4000;
/** The platform retries at most four times (F11). */
const MAX_PLATFORM_RETRIES = 4;
/** Default wait before a retry, in seconds. */
const DEFAULT_RETRY_SECONDS = 60;
/** Wait before re-reading a page that is older than the event says (11.4). */
const PAGE_BEHIND_RETRY_SECONDS = 30;
/** The platform accepts retryAfter up to 900 seconds (F11). */
const MAX_RETRY_SECONDS = 900;

/** A fresh summary. Every handler path starts from this so no field is ever missing. */
function newSummary(pageId, version) {
  return {
    outcome: 'checked', reason: null, pageId, version, pins: 0, checked: 0, flagged: 0,
    skipped: 0, failed: 0, retryAfterSeconds: null,
  };
}

/**
 * The trigger's work. Never throws.
 *
 * An unexpected error (storage 429, a failed read, a Forge proxy error) is a normal failure
 * mode, not a bug to hide. Once the event is valid and not self-generated, it becomes a retry,
 * so the change is not lost silently. When the platform has no retries left we try to leave a
 * "could not read" warning for the panel instead.
 *
 * @param {Object} event  The avi:confluence:updated:page payload, as received.
 * @param {CheckDeps} deps
 * @returns {Promise<TriggerSummary>}
 */
export async function handlePageUpdated(event, deps) {
  // Shared with runPageUpdated so the catch below knows how far the run got.
  const state = { summary: newSummary(null, null), due: null, armed: false };
  let summary;
  try {
    summary = await runPageUpdated(event, deps, state);
  } catch (err) {
    // Log the error class only: a message could carry page or issue text.
    safeLog(deps, `[specpin] page-check-error ${JSON.stringify({ name: errorName(err) })}`);
    summary = await summaryAfterError(event, deps, state);
  }
  if (summary.outcome !== 'no-pins') logSummary(deps, summary, event);
  return summary;
}

/** True when the platform will not deliver this event again (F11). */
export function retriesUsedUp(event) {
  const retryCount = event?.retryContext?.retryCount;
  return Number.isInteger(retryCount) && retryCount >= MAX_PLATFORM_RETRIES;
}

/** What to return after an unexpected throw. */
async function summaryAfterError(event, deps, state) {
  const { summary } = state;
  // Before the event was accepted nothing real was attempted, so there is nothing to retry.
  if (!state.armed) return { ...summary, outcome: 'ignored', reason: 'internal-error' };
  if (!retriesUsedUp(event)) {
    return { ...summary, outcome: 'retry', reason: 'internal-error', retryAfterSeconds: DEFAULT_RETRY_SECONDS };
  }
  // Last chance: leave a warning so the panel does not show a stale "unchanged" with no hint.
  const due = state.due ?? (await dueViewsOrEmpty(event, deps, summary));
  return saveErrorChecks('PAGE_FETCH_FAILED', due, summary.version, deps, summary);
}

/** Best effort: list the views again after the first listing failed. Never throws. */
async function dueViewsOrEmpty(event, deps, summary) {
  try {
    const { views } = await deps.pinRepo.listViewsForPage(summary.pageId);
    return views.filter((view) => !view.needsRepin && summary.version > view.lastCheckedVersion);
  } catch {
    return [];
  }
}

/** Steps 1 to 8 of 11.3. May throw; the caller catches. */
async function runPageUpdated(event, deps, state) {
  // Step 1. Read the event.
  const pageId = String(event?.content?.id ?? '');
  const version = event?.content?.version?.number;
  if (!isPageId(pageId) || !Number.isInteger(version) || version < 1) {
    return { ...state.summary, outcome: 'ignored', reason: 'bad-event' };
  }
  const summary = newSummary(pageId, version);
  state.summary = summary;

  // Step 2. The ignoreSelf filter does not work for Confluence events, so check here.
  if (event.selfGenerated === true) return { ...summary, outcome: 'ignored', reason: 'self' };
  state.armed = true; // From here on, a throw means "try again".

  // Step 3. Cheap exit: one storage listing, no REST call. Most edits on a site end here.
  const { views, truncated } = await deps.pinRepo.listViewsForPage(pageId);
  summary.pins = views.length;
  // Known limit: only the first 200 issues pinned to one page are checked. Say so in the
  // log line instead of silently skipping the rest.
  if (truncated) summary.truncated = true;
  if (views.length === 0) return { ...summary, outcome: 'no-pins' };

  // Step 4. Which views need this version? Duplicate and out-of-order events end here too.
  const due = views.filter((view) => !view.needsRepin && version > view.lastCheckedVersion);
  state.due = due;
  summary.skipped = views.length - due.length;
  if (due.length === 0) return { ...summary, outcome: 'up-to-date' };

  // Step 5. Fetch the LATEST page once, however many issues are pinned to it. The event is
  // only a hint that something changed. Reading "the event's version" would let two events
  // at once, or a late event, store an older answer over a newer one (5.3).
  const result = await deps.confluence.getPage(pageId);
  if (!result.ok) return handleFetchFailure(result, due, version, event, deps, summary);
  const { page } = result;
  summary.version = page.version;
  const stillDue = due.filter((view) => page.version > view.lastCheckedVersion);
  summary.skipped += due.length - stillDue.length;

  // Steps 6 to 8 for whatever the page we got can answer, even when it is older than the event.
  let outcome2 = { ...summary, outcome: 'up-to-date' };
  if (stillDue.length > 0) {
    // Step 6. Development only: log the shape of a real page.
    if (deps.devDiagnostics) logInventory(deps, pageId, page.version, page.doc);
    outcome2 = await checkDueViews(stillDue, page, page.version, deps, summary);
  }

  // Step 5b. The event says version N exists, but Confluence served an older one. Reporting
  // success would leave N unchecked and silent. Do not trust a stale read: ask for a retry.
  if (page.version < version && outcome2.outcome !== 'retry') return handlePageBehindEvent(version, event, deps, outcome2);
  return outcome2;
}

/** The page we read is older than the event (11.4). Retry, or leave a warning on the last try. */
async function handlePageBehindEvent(version, event, deps, summary) {
  if (!retriesUsedUp(event)) {
    return { ...summary, outcome: 'retry', reason: 'page-behind-event', retryAfterSeconds: PAGE_BEHIND_RETRY_SECONDS };
  }
  // Re-read the views: the checks just saved are newer than the ones in memory, and an error
  // record built from an old view would overwrite them.
  const { views } = await deps.pinRepo.listViewsForPage(summary.pageId);
  const behind = views.filter((view) => !view.needsRepin && view.lastCheckedVersion < version);
  return saveErrorChecks('PAGE_FETCH_FAILED', behind, version, deps, summary);
}

/** Step 5 failure rows of 11.4. */
async function handleFetchFailure(result, due, version, event, deps, summary) {
  if (result.reason === 'not-found') return saveErrorChecks('PAGE_NOT_READABLE', due, version, deps, summary);
  if (result.reason === 'bad-body') return saveErrorChecks('PAGE_BODY_INVALID', due, version, deps, summary);
  // rate-limited or error: try again later, unless the platform has no retries left.
  if (retriesUsedUp(event)) return saveErrorChecks('PAGE_FETCH_FAILED', due, version, deps, summary);
  const wanted = result.retryAfterSeconds ?? DEFAULT_RETRY_SECONDS;
  const retryAfterSeconds = Math.min(Math.max(wanted, 1), MAX_RETRY_SECONDS);
  return { ...summary, outcome: 'retry', reason: 'confluence', retryAfterSeconds };
}

/**
 * Save the same error record for every due view. The outcome is page-unreadable, unless a
 * write failed: then the warning itself would be lost, so ask for a retry.
 */
async function saveErrorChecks(code, due, version, deps, summary) {
  const nowIso = deps.clock.now().toISOString();
  let storageFailed = false;
  for (const view of due) {
    try {
      const saved = await deps.pinRepo.saveCheck(buildErrorCheck(view, code, version, nowIso));
      if (saved !== 'saved') summary.skipped += 1;
    } catch {
      summary.failed += 1;
      storageFailed = true;
    }
  }
  if (storageFailed) return { ...summary, outcome: 'retry', reason: 'storage', retryAfterSeconds: DEFAULT_RETRY_SECONDS };
  return { ...summary, outcome: 'page-unreadable', reason: code };
}

/** Step 7: each due view, one at a time. */
async function checkDueViews(due, page, version, deps, summary) {
  let storageFailed = false;
  for (const view of due) {
    if (deps.remainingMs && deps.remainingMs() < MIN_REMAINING_MS) {
      // Pins not yet saved stay due, so the retry picks them up.
      return { ...summary, outcome: 'retry', reason: 'time-budget', retryAfterSeconds: 5 };
    }
    const outcome = await checkOneView(view, page, version, deps);
    if (outcome === 'saved') summary.checked += 1;
    else if (outcome === 'flagged') {
      summary.checked += 1;
      summary.flagged += 1;
    } else if (outcome === 'skipped') summary.skipped += 1;
    else summary.failed += 1;
    if (outcome === 'storage-failed') storageFailed = true;
  }
  if (storageFailed) return { ...summary, outcome: 'retry', reason: 'storage', retryAfterSeconds: DEFAULT_RETRY_SECONDS };
  return summary;
}

/**
 * Compare and save one view.
 * @returns {Promise<'saved'|'flagged'|'skipped'|'engine-failed'|'storage-failed'>}
 */
async function checkOneView(view, page, version, deps) {
  const nowIso = deps.clock.now().toISOString();
  let verdicts;
  try {
    verdicts = comparePage(null, page.doc, toEngineInput(view));
  } catch {
    return saveEngineError(view, version, nowIso, deps);
  }
  const check = buildCheckRecord(view, verdicts, version, nowIso);
  try {
    const saved = await deps.pinRepo.saveCheck(check);
    if (saved !== 'saved') return 'skipped'; // 'stale' or 'gone': nothing to do
    return stateOf(view, check) === 'changed' ? 'flagged' : 'saved';
  } catch {
    return 'storage-failed';
  }
}

/**
 * The engine threw for this pin: record ENGINE_ERROR and let the other pins go on.
 * If even that write fails the warning is lost, so report a storage failure (retry).
 */
async function saveEngineError(view, version, nowIso, deps) {
  try {
    await deps.pinRepo.saveCheck(buildErrorCheck(view, 'ENGINE_ERROR', version, nowIso));
  } catch {
    return 'storage-failed';
  }
  return 'engine-failed';
}

/** What the engine needs for one pin (data-model.md 5.2 step 5). Baseline hash is passed, so beforeDoc is null. */
function toEngineInput(view) {
  return view.sections.map(({ pinId, path, occurrence, hash }) => ({ pinId, path, occurrence, hash }));
}

/**
 * Check one issue's pin against the current page version. Used by the checkNow resolver.
 * Does not catch errors from Confluence: the consent error (F15) must reach the platform.
 *
 * @param {string} issueId
 * @param {CheckDeps} deps
 * @returns {Promise<{ outcome: 'checked'|'up-to-date'|'no-pin'|'page-not-accessible'|
 *                     'page-unreadable'|'rules-changed'|'rate-limited'|'failed', version: number|null }>}
 */
export async function checkIssueNow(issueId, deps) {
  const view = await deps.pinRepo.getView(issueId);
  if (!view) return { outcome: 'no-pin', version: null };
  if (view.needsRepin) return { outcome: 'rules-changed', version: null };

  const result = await deps.confluence.getPage(view.pageId);
  if (!result.ok) return { outcome: outcomeForFailure(result.reason), version: null };
  const page = result.page;

  // Nothing newer to look at, and no earlier error to clear.
  if (page.version <= view.lastCheckedVersion && view.lastError === null) {
    return { outcome: 'up-to-date', version: page.version };
  }
  let verdicts;
  try {
    verdicts = comparePage(null, page.doc, toEngineInput(view));
  } catch {
    return { outcome: 'page-unreadable', version: page.version };
  }
  try {
    await deps.pinRepo.saveCheck(buildCheckRecord(view, verdicts, page.version, deps.clock.now().toISOString()));
  } catch {
    return { outcome: 'failed', version: page.version };
  }
  return { outcome: 'checked', version: page.version }; // Any saveCheck result: the user sees the panel anyway.
}

function outcomeForFailure(reason) {
  if (reason === 'not-found') return 'page-not-accessible';
  if (reason === 'bad-body') return 'page-unreadable';
  return 'rate-limited';
}

// ---------- logging ----------

function logSummary(deps, summary, event) {
  const fields = {
    outcome: summary.outcome, pageId: summary.pageId, version: summary.version, pins: summary.pins,
    checked: summary.checked, flagged: summary.flagged, skipped: summary.skipped, failed: summary.failed,
    trigger: safeTriggerName(event?.updateTrigger),
  };
  if (summary.reason) fields.reason = summary.reason;
  safeLog(deps, `[specpin] page-check ${JSON.stringify(fields)}`);
}

/** updateTrigger comes from the event. Log it only if it looks like a plain name. */
function safeTriggerName(value) {
  return typeof value === 'string' && /^[A-Za-z_]{1,40}$/.test(value) ? value : null;
}

function logInventory(deps, pageId, version, doc) {
  try {
    safeLog(deps, formatInventoryLine(pageId, version, inventoryAdf(doc)));
  } catch {
    // A diagnostic must never stop a check.
  }
}

/** A logger that throws must not break detection. */
function safeLog(deps, line) {
  try {
    deps.log(line);
  } catch {
    // Nothing useful to do.
  }
}

function errorName(err) {
  return typeof err?.name === 'string' && /^[A-Za-z0-9_]{1,40}$/.test(err.name) ? err.name : 'Error';
}
