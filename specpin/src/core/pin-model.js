// Pure pin model (contract 6). No I/O, no clock; arguments are never changed.
// A pin is stored as two records (pin: and check:). mergeView joins them into a PinView.
import { NORMALISER_VERSION } from '../engine/index.js';
import { AppError } from './errors.js';

export const SCHEMA_VERSION = 1;
/** Contract open question 12, default 20. */
export const MAX_SECTIONS = 20;
/** data-model.md 5.2: stands in for the hash of a removed section. */
export const REMOVED_SENTINEL = 'removed';
/** A pin record larger than this is refused. KVS allows 240 KiB per value. */
export const MAX_PIN_BYTES = 200000;

/**
 * No flagged section: 'current'. Every flagged section acknowledged: 'acknowledged'.
 * Otherwise 'changed'.
 * @param {Array<{ flagged: boolean, acknowledged: boolean }>} sections
 * @returns {'current'|'changed'|'acknowledged'}
 */
export function deriveState(sections) {
  const flagged = sections.filter((s) => s.flagged);
  if (flagged.length === 0) return 'current';
  return flagged.every((s) => s.acknowledged) ? 'acknowledged' : 'changed';
}

/** One section of the view: baseline from the pin, observation from the check (or fresh). */
function mergeSection(ps, cs, pin) {
  const observed = cs
    ? { path: cs.path, occurrence: cs.occurrence, verdict: cs.verdict, currentHash: cs.currentHash, sinceVersion: cs.sinceVersion }
    : { path: ps.pinnedPath, occurrence: ps.pinnedOccurrence, verdict: 'unchanged', currentHash: ps.hash, sinceVersion: pin.pinnedVersion };
  const flagged = observed.verdict === 'changed' || observed.verdict === 'removed';
  // A removed section has no hash, so the sentinel stands in for it (data-model.md 5.2).
  const acknowledged = flagged && (observed.currentHash ?? REMOVED_SENTINEL) === ps.acknowledgedHash;
  return {
    pinId: ps.pinId,
    pinnedPath: ps.pinnedPath,
    pinnedOccurrence: ps.pinnedOccurrence,
    hash: ps.hash,
    acknowledgedHash: ps.acknowledgedHash,
    ...observed,
    flagged,
    acknowledged,
  };
}

/**
 * Join a pin and its check into the picture the rest of the app uses.
 * A check is used only when it was computed against this very baseline
 * (same pinnedAt and pageId); otherwise the pin shows as freshly pinned.
 * @param {Object} pin    PinRecord
 * @param {Object|null|undefined} check  CheckRecord
 * @returns {Object} PinView
 */
export function mergeView(pin, check) {
  const usable = Boolean(check) && check.pinnedAt === pin.pinnedAt && check.pageId === pin.pageId;
  const byId = new Map(usable ? check.sections.map((c) => [c.pinId, c]) : []);
  const sections = pin.sections.map((ps) => mergeSection(ps, byId.get(ps.pinId), pin));
  const state = deriveState(sections);
  return {
    schemaVersion: pin.schemaVersion,
    issueId: pin.issueId,
    issueKey: pin.issueKey,
    pageId: pin.pageId,
    pinnedVersion: pin.pinnedVersion,
    normaliserVersion: pin.normaliserVersion,
    pinnedAt: pin.pinnedAt,
    pinnedBy: pin.pinnedBy,
    acknowledgedAt: pin.acknowledgedAt,
    acknowledgedBy: pin.acknowledgedBy,
    sections,
    state,
    lastCheckedVersion: usable ? check.lastCheckedVersion : pin.pinnedVersion,
    changedInVersion: changedInVersion(state, sections),
    checkedAt: usable ? check.checkedAt : null,
    lastError: usable ? check.lastError ?? null : null,
    needsRepin: pin.normaliserVersion !== NORMALISER_VERSION,
  };
}

function changedInVersion(state, sections) {
  if (state === 'current') return null;
  const wanted = sections.filter((s) => s.flagged && (state === 'acknowledged' || !s.acknowledged));
  return Math.min(...wanted.map((s) => s.sinceVersion));
}

/**
 * A new baseline. Used by pin and by re-pin.
 * @param {Object} input
 * @param {string} input.issueId
 * @param {string} input.issueKey
 * @param {string} input.pageId
 * @param {number} input.pageVersion
 * @param {string} input.accountId
 * @param {string} input.nowIso
 * @param {Array<{ pinId?: string, path: string[], occurrence: number, hash: string }>} input.sections
 * @returns {Object} PinRecord
 * @throws {AppError} VALIDATION when sections is empty or longer than MAX_SECTIONS
 * @throws {AppError} PIN_TOO_LARGE when the serialised record is over MAX_PIN_BYTES
 */
export function buildPinRecord(input) {
  const { sections } = input;
  if (!Array.isArray(sections) || sections.length < 1 || sections.length > MAX_SECTIONS) {
    throw new AppError('VALIDATION', { field: 'sections' });
  }
  const record = {
    schemaVersion: SCHEMA_VERSION,
    issueId: input.issueId,
    issueKey: input.issueKey,
    pageId: input.pageId,
    pinnedVersion: input.pageVersion,
    normaliserVersion: NORMALISER_VERSION,
    pinnedAt: input.nowIso,
    pinnedBy: input.accountId,
    // pinId is 's1', 's2', ... in page order. No randomness, so tests are exact.
    sections: sections.map((s, i) => ({
      pinId: s.pinId ?? `s${i + 1}`,
      pinnedPath: [...s.path],
      pinnedOccurrence: s.occurrence,
      hash: s.hash,
      acknowledgedHash: null,
    })),
    acknowledgedAt: null,
    acknowledgedBy: null,
  };
  if (Buffer.byteLength(JSON.stringify(record)) > MAX_PIN_BYTES) throw new AppError('PIN_TOO_LARGE');
  return record;
}

/**
 * data-model.md 5.3: every flagged section remembers the hash the person saw.
 * The baseline and pinnedAt stay, so a check for this pin still matches.
 * @param {Object} view PinView
 * @param {string} accountId
 * @param {string} nowIso
 * @returns {Object} PinRecord
 */
export function buildAcknowledgedPin(view, accountId, nowIso) {
  return {
    schemaVersion: view.schemaVersion,
    issueId: view.issueId,
    issueKey: view.issueKey,
    pageId: view.pageId,
    pinnedVersion: view.pinnedVersion,
    normaliserVersion: view.normaliserVersion,
    pinnedAt: view.pinnedAt,
    pinnedBy: view.pinnedBy,
    sections: view.sections.map((s) => ({
      pinId: s.pinId,
      pinnedPath: s.pinnedPath,
      pinnedOccurrence: s.pinnedOccurrence,
      hash: s.hash,
      acknowledgedHash: s.flagged ? s.currentHash ?? REMOVED_SENTINEL : s.acknowledgedHash,
    })),
    acknowledgedAt: nowIso,
    acknowledgedBy: accountId,
  };
}

/**
 * What the engine needs for one pin (data-model.md 5.2 step 5): the stored baseline hash
 * with the path where the section is now.
 * @param {Object} view PinView
 * @returns {Array<{ pinId: string, path: string[], occurrence: number, hash: string }>}
 */
export function toEngineInput(view) {
  return view.sections.map((s) => ({ pinId: s.pinId, path: s.path, occurrence: s.occurrence, hash: s.hash }));
}
