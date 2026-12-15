// SpecPin comparison engine: public interface (STAGE 1 STUBS).
//
// The contract is docs/contracts/README.md, section 3. Every function here
// throws Error('not implemented') until stage 2. The acceptance runner in
// specpin/test/acceptance/run.test.js relies on that exact message to tell
// "engine not written yet" apart from a real bug.
//
// Rules for this module (from the contract):
// - Plain ES module syntax, like the rest of specpin/src.
// - No imports from @forge/*. No network, no clock, no randomness.
// - Functions never change their arguments.
// - Functions never throw on an unknown ADF node type.

/** Version of the normalisation rules in section 5. Add 1 whenever a rule changes. */
export const NORMALISER_VERSION = 1;

/** The five verdicts, in a fixed order. */
export const VERDICTS = ['unchanged', 'changed', 'renamed', 'moved', 'removed'];

/** SHA-256 of the empty string. The hash of a section with no meaning-bearing content. */
export const EMPTY_HASH = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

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

/**
 * Split a page into sections.
 *
 * @param {Object} adfDoc  A parsed ADF document: { version: 1, type: 'doc', content: [...] }.
 * @returns {Section[]}    In document order. Never empty: element 0 is always the
 *                         introduction, even when it has no content.
 * @throws {TypeError}     If adfDoc is not an object with type 'doc' and an array `content`.
 */
export function sectionise(adfDoc) {
  throw new Error('not implemented');
}

/**
 * Reduce a section to its canonical text (contract section 5).
 * Reads only `section.body`. The section's own heading is not part of the result.
 *
 * @param {Section} section
 * @returns {string}  Canonical text. '' when the section has no meaning-bearing content.
 */
export function normalise(section) {
  throw new Error('not implemented');
}

/**
 * Hash a section.
 * Defined as: SHA-256 of the UTF-8 bytes of normalise(section), as 64 lowercase hex characters.
 *
 * @param {Section} section
 * @returns {string}
 */
export function hashSection(section) {
  throw new Error('not implemented');
}

/**
 * Decide, for each pinned section, what happened to it between two versions of a page.
 *
 * @param {Object|null} beforeDoc
 *   The page at the pinned version. May be null if every pin carries a `hash`.
 * @param {Object} afterDoc
 *   The page at the version being checked.
 * @param {PinnedSection[]} pinnedSections
 * @returns {PinVerdict[]}
 *   One entry per pinned section, in the same order as the input.
 * @throws {TypeError}  If afterDoc is not a valid doc, or beforeDoc is neither null nor a valid doc.
 * @throws {Error}      'pin not found in beforeDoc: <pinId>' if a pin has no `hash` and
 *                      its path and occurrence do not exist in beforeDoc (or beforeDoc is null).
 */
export function comparePage(beforeDoc, afterDoc, pinnedSections) {
  throw new Error('not implemented');
}

/**
 * A display label for a section. For logs and the UI only. Never parse it back.
 * ([], 1) -> '(Introduction)'
 * (['Checkout', 'Refunds'], 1) -> 'Checkout > Refunds'
 * (['Edge cases', 'Example'], 2) -> 'Edge cases > Example (2)'
 *
 * @param {string[]} path
 * @param {number} [occurrence=1]
 * @returns {string}
 */
export function sectionKey(path, occurrence) {
  throw new Error('not implemented');
}
