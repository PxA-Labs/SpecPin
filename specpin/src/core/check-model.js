// Builders for CheckRecord (stage-3-app.md 5.5 and 11.2).
//
// Pure functions: no I/O, no clock (the caller passes `nowIso`), arguments are never
// changed. A CheckRecord is what a check writes. The pin record (the baseline) is
// written only by user actions, so a check can never overwrite a baseline.

/** @typedef {import('./page-check.js').CheckDeps} CheckDeps */

/**
 * data-model.md 5.2 step 6, written as a new CheckRecord.
 *
 * @param {Object} view                 The PinView as it was before this check.
 * @param {Object[]} verdicts           From comparePage, one per section of the view.
 * @param {number} version              The page version that was compared.
 * @param {string} nowIso               Current time as an ISO string.
 * @returns {Object}                    CheckRecord. pinnedAt copied from the view. lastError null.
 */
export function buildCheckRecord(view, verdicts, version, nowIso) {
  const byPinId = new Map(verdicts.map((v) => [v.pinId, v]));
  return {
    schemaVersion: 1,
    issueId: view.issueId,
    pageId: view.pageId,
    pinnedAt: view.pinnedAt, // Ties this check to one baseline (5.3). A re-pin makes it unusable.
    lastCheckedVersion: version,
    checkedAt: nowIso,
    sections: view.sections.map((section) => checkSection(section, byPinId.get(section.pinId), version)),
    lastError: null,
  };
}

/**
 * One section of the new check record.
 * @param {Object} section   PinViewSection, before the check.
 * @param {Object|undefined} verdict  The engine's answer for this pin.
 * @param {number} version
 * @returns {Object}
 */
function checkSection(section, verdict, version) {
  // The engine answers every pin. If one is missing, keep what we knew rather than invent a verdict.
  if (!verdict) return observationOf(section);
  const removed = verdict.verdict === 'removed';
  const currentHash = verdict.newHash ?? null;
  const unchanged = verdict.verdict === section.verdict && currentHash === section.currentHash;
  return {
    pinId: section.pinId,
    // A removed section keeps its last place, so a section restored there later is found again.
    path: removed ? [...section.path] : [...verdict.newPath],
    occurrence: removed ? section.occurrence : verdict.newOccurrence,
    verdict: verdict.verdict,
    currentHash,
    // Moves only when the observation changes. This is "since when has it been like this".
    sinceVersion: unchanged ? section.sinceVersion : version,
  };
}

/** The section's present observation, copied into a check entry. */
function observationOf(section) {
  return {
    pinId: section.pinId,
    path: [...section.path],
    occurrence: section.occurrence,
    verdict: section.verdict,
    currentHash: section.currentHash,
    sinceVersion: section.sinceVersion,
  };
}

/**
 * A check that could not be done. Keeps the view's observations and lastCheckedVersion,
 * and records what went wrong, so the panel can warn that flags may be out of date.
 *
 * @param {Object} view     PinView.
 * @param {string} code     One of the codes in stage-3-app.md 11.4.
 * @param {number} version  The version that could not be checked.
 * @param {string} nowIso
 * @returns {Object}        CheckRecord with lastError = { code, version, at }.
 */
export function buildErrorCheck(view, code, version, nowIso) {
  return {
    schemaVersion: 1,
    issueId: view.issueId,
    pageId: view.pageId,
    pinnedAt: view.pinnedAt,
    lastCheckedVersion: view.lastCheckedVersion,
    // The observations were made then, not now. A pin never checked was observed when pinned.
    checkedAt: view.checkedAt ?? view.pinnedAt,
    sections: view.sections.map(observationOf),
    lastError: { code, version, at: nowIso },
  };
}

/**
 * State after a check, from the section fields alone. Same rule as stage-3-app.md 6.3,
 * repeated here (not imported from slice A) so the two slices stay independent.
 *
 * @param {Object} view   PinView: supplies acknowledgedHash for each section.
 * @param {Object} check  The CheckRecord that was just built.
 * @returns {'current'|'changed'|'acknowledged'}
 */
export function stateOf(view, check) {
  const acknowledgedBy = new Map(view.sections.map((s) => [s.pinId, s.acknowledgedHash]));
  const flagged = check.sections.filter((s) => s.verdict === 'changed' || s.verdict === 'removed');
  if (flagged.length === 0) return 'current';
  const allAcknowledged = flagged.every((s) => (s.currentHash ?? 'removed') === acknowledgedBy.get(s.pinId));
  return allAcknowledged ? 'acknowledged' : 'changed';
}
