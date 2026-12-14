// SpecPin comparison: decide what happened to each pinned section (contract 6.2).
// Pure functions. No I/O, no Forge imports.

import { sectionise } from './sectionise.js';
import { normalise, hashSection } from './normalise.js';

/**
 * Step 4 of the matching (6.2) accepts a hash match only if the canonical text
 * has at least this many characters (UTF-16 code units). See contract 7.14.
 * Changing it does not change any hash, so it needs no NORMALISER_VERSION bump.
 */
export const MIN_MOVE_MATCH_LENGTH = 20;

/** True when two string arrays hold the same strings in the same order. */
function samePath(a, b) {
  return a.length === b.length && a.every((s, i) => s === b[i]);
}

/** Section with this exact path and occurrence, or undefined. */
function findSection(sections, path, occurrence) {
  return sections.find((s) => samePath(s.path, path) && s.occurrence === occurrence);
}

/**
 * Baseline hash for one pin: the stored hash, else computed from beforeDoc (3.4).
 * @throws {Error} 'pin not found in beforeDoc: <pinId>'
 */
function baselineFor(pin, occurrence, beforeSections) {
  if (typeof pin.hash === 'string') return pin.hash;
  const found = beforeSections ? findSection(beforeSections, pin.path, occurrence) : undefined;
  if (!found) throw new Error(`pin not found in beforeDoc: ${pin.pinId}`);
  return hashSection(found);
}

/** Build a PinVerdict. `section` is the matched afterDoc section or null. */
function verdictFor(pin, baselineHash, verdict, section) {
  return {
    pinId: pin.pinId,
    verdict,
    flag: verdict === 'changed' || verdict === 'removed',
    baselineHash,
    newPath: section ? [...section.path] : null,
    newOccurrence: section ? section.occurrence : null,
    newHash: section ? hashSection(section) : null,
  };
}

/** Steps 1 to 3 of 6.2: match by path first, then by hash within the path. */
function matchByPath(afterSections, pin, occurrence, hash) {
  const candidates = afterSections.filter((s) => samePath(s.path, pin.path));
  // Step 2: a same-path section with the baseline hash means unchanged.
  const equal = candidates.filter((s) => hashSection(s) === hash);
  if (equal.length > 0) {
    const exact = equal.find((s) => s.occurrence === occurrence);
    return { verdict: 'unchanged', section: exact ?? equal[0] };
  }
  // Step 3: the pinned slot still exists but its content differs.
  if (candidates.length >= occurrence) return { verdict: 'changed', section: candidates[occurrence - 1] };
  return null;
}

/** Step 4 of 6.2: look elsewhere for the baseline hash (rename or move). */
function matchByHash(afterSections, pin, hash) {
  const hits = afterSections.filter((s) => hashSection(s) === hash);
  // Length floor (7.14): short or empty texts repeat on a page, so they prove nothing.
  // All hits share the hash, hence the same text, so checking the first is enough.
  if (hits.length === 0 || normalise(hits[0]).length < MIN_MOVE_MATCH_LENGTH) return null;
  const sibling = hits.find(
    (s) =>
      pin.path.length > 0 && // the introduction has no title, so it cannot be renamed (6.2)
      s.path.length === pin.path.length &&
      samePath(s.path.slice(0, -1), pin.path.slice(0, -1))
  );
  if (sibling) return { verdict: 'renamed', section: sibling };
  return { verdict: 'moved', section: hits[0] };
}

/**
 * Decide, for each pinned section, what happened between two versions of a page
 * (contract 3.3 and 6.2). Does not change its arguments.
 *
 * @param {Object|null} beforeDoc  Page at pin time. May be null if every pin has a `hash`.
 * @param {Object} afterDoc        Page being checked.
 * @param {import('./index.js').PinnedSection[]} pinnedSections
 * @returns {import('./index.js').PinVerdict[]}  One per pin, in input order (6.3).
 * @throws {TypeError} If afterDoc, or a non-null beforeDoc, is not a valid doc.
 * @throws {Error}     'pin not found in beforeDoc: <pinId>'
 */
export function comparePage(beforeDoc, afterDoc, pinnedSections) {
  const afterSections = sectionise(afterDoc); // throws TypeError when invalid
  const beforeSections = beforeDoc === null || beforeDoc === undefined ? null : sectionise(beforeDoc);
  return pinnedSections.map((pin) => {
    const occurrence = pin.occurrence ?? 1;
    const hash = baselineFor(pin, occurrence, beforeSections);
    const found = matchByPath(afterSections, pin, occurrence, hash) ?? matchByHash(afterSections, pin, hash);
    // Step 5: anything not matched above is removed.
    return found ? verdictFor(pin, hash, found.verdict, found.section) : verdictFor(pin, hash, 'removed', null);
  });
}

/**
 * A display label for a section. For logs and the UI only. Never parse it back.
 * ([], 1) -> '(Introduction)'; (['Checkout','Refunds'], 1) -> 'Checkout > Refunds';
 * (['Edge cases','Example'], 2) -> 'Edge cases > Example (2)'
 *
 * @param {string[]} path
 * @param {number} [occurrence=1]
 * @returns {string}
 */
export function sectionKey(path, occurrence = 1) {
  if (path.length === 0) return '(Introduction)';
  const label = path.join(' > ');
  return occurrence > 1 ? `${label} (${occurrence})` : label;
}
