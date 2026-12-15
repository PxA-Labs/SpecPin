// SpecPin comparison engine: public interface
//
// The contract is docs/contracts/README.md, section 3. The implementations live in
// sectionise.js, normalise.js and compare.js; this file re-exports them.
//
// Rules for this module (from the contract):
// - Plain ES module syntax, like the rest of specpin/src.
// - No imports from @forge/*. No network, no clock, no randomness.
// - Functions never change their arguments.
// - Functions never throw on an unknown ADF node type.


/** The five verdicts, in a fixed order. */
export const VERDICTS = ['unchanged', 'changed', 'renamed', 'moved', 'removed'];


/**
 * One section of a page.
 *
 * @typedef {Object} Section
 * @property {string[]} path
 *   Heading titles from the outermost ancestor down to this section.
 *   Each title is already normalised (see 4.3). [] for the introduction.
 * @property {string} title
 *   The last element of `path`. '' for the introduction.
 * @property {number} level
 *   Heading level, 1 to 6. 0 for the introduction.
 * @property {number} occurrence
 *   1-based position among sections with exactly the same `path`,
 *   counted in document order. 1 unless the page has duplicate headings.
 * @property {number} index
 *   0-based position of the section in document order. The introduction is always 0.
 * @property {Object[]} body
 *   The ADF block nodes that belong to the section. The section's own heading
 *   is NOT included. Sub-headings and their content ARE included (see 4.2).
 */

/**
 * One section that an issue is pinned to. Input to comparePage.
 *
 * @typedef {Object} PinnedSection
 * @property {string} pinId
 *   Any string that is unique within one comparePage call.
 * @property {string[]} path
 *   Heading path of the section at pin time.
 * @property {number} [occurrence=1]
 *   Which of several same-path sections was pinned.
 * @property {string} [hash]
 *   The baseline hash stored at pin time. If absent, the engine computes it
 *   from `beforeDoc`.
 */

/**
 * The engine's answer for one pinned section. Output of comparePage.
 *
 * @typedef {Object} PinVerdict
 * @property {string} pinId
 * @property {'unchanged'|'changed'|'renamed'|'moved'|'removed'} verdict
 * @property {boolean} flag
 *   true exactly when verdict is 'changed' or 'removed'.
 * @property {string} baselineHash
 *   The hash the comparison used as the baseline.
 * @property {string[]|null} newPath
 *   Path of the section in `afterDoc` that the pin was matched to. null when removed.
 * @property {number|null} newOccurrence
 *   Occurrence of that section in `afterDoc`. null when removed.
 * @property {string|null} newHash
 *   Hash of that section in `afterDoc`. null when removed.
 */

export { NORMALISER_VERSION, EMPTY_HASH, normalise, hashSection } from './normalise.js';
export { sectionise } from './sectionise.js';
export { comparePage, sectionKey, MIN_MOVE_MATCH_LENGTH } from './compare.js';
