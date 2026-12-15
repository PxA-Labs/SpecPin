// One error convention for every resolver (contract 8.2).
// Core code throws AppError for an expected failure; the resolver wrapper turns it into
// { ok: false, error }. Nothing here imports a Forge package.

/** Code to the sentence shown to the user. Every code the app can raise is listed here. */
export const ERROR_MESSAGES = {
  VALIDATION: 'That request was not valid. Reload the panel and try again.',
  WRONG_CONTEXT: 'This action is not available here.',
  FORBIDDEN: 'You need permission to edit this issue to change its pin.',
  NO_PIN: 'This issue is not pinned to a page.',
  PAGE_REF_INVALID: 'Enter a Confluence page address from this site, or a page id.',
  PAGE_NOT_ACCESSIBLE: 'The page was not found, or you do not have permission to view it.',
  PAGE_UNREADABLE: 'The page could not be read as sections. SpecPin supports regular Confluence pages.',
  PAGE_CHANGED: 'The page was edited while you were choosing. Load the sections again.',
  SECTION_GONE: 'Some pinned sections no longer exist on the page. Choose sections again.',
  STALE_VIEW: 'The page changed again since you opened this panel. Review the latest state first.',
  RULES_CHANGED: "SpecPin's comparison rules were updated. Re-pin to keep watching this page.",
  PIN_TOO_LARGE: 'These sections have headings too long to store. Choose fewer sections.',
  RATE_LIMITED: 'Confluence is busy. Try again in a minute.',
  UPSTREAM: 'Confluence or Jira did not answer. Try again.',
  INTERNAL: 'Something went wrong in SpecPin. Try again.',
  SAMPLE_PIN_EXISTS: 'This issue already has a pin. Remove the pin first if you want to try the sample page.',
  SAMPLE_NO_CONFLUENCE:
    'SpecPin could not reach Confluence. Check that this site has Confluence and that SpecPin is installed in Confluence too.',
  SAMPLE_NO_SPACE: 'SpecPin found no Confluence space where you can add a page. Create a space in Confluence, then try again.',
  SAMPLE_CREATE_FAILED: 'Confluence did not accept the sample page. Try again, or pin a page of your own.',
  SAMPLE_NOT_SAMPLE: 'This issue is not pinned to a SpecPin sample page. SpecPin only edits sample pages that it created.',
  SAMPLE_EDITED: 'The sample page was edited outside SpecPin. This step replaces the page content.',
  SAMPLE_CONFLICT: 'The sample page was edited at the same moment. Try again.',
  SAMPLE_EDIT_REFUSED: 'Confluence did not accept the edit. You may not have permission to edit the sample page.',
};

/** An expected failure. `code` is one of the keys of ERROR_MESSAGES. */
export class AppError extends Error {
  /**
   * @param {string} code
   * @param {Object} [details] Never put page text in details, except for SECTION_GONE.
   */
  constructor(code, details) {
    super(ERROR_MESSAGES[code] ?? ERROR_MESSAGES.INTERNAL);
    this.name = 'AppError';
    this.code = code;
    this.details = details;
  }
}

/**
 * @param {any} data
 * @returns {{ ok: true, data: any }}
 */
export function ok(data) {
  return { ok: true, data };
}

/**
 * @param {string} code
 * @param {Object} [details]
 * @returns {{ ok: false, error: { code: string, message: string, details?: Object } }}
 */
export function fail(code, details) {
  const error = { code, message: ERROR_MESSAGES[code] ?? ERROR_MESSAGES.INTERNAL };
  if (details !== undefined) error.details = details;
  return { ok: false, error };
}

const OUTCOME_TO_CODE = {
  'no-pin': 'NO_PIN',
  'page-not-accessible': 'PAGE_NOT_ACCESSIBLE',
  'page-unreadable': 'PAGE_UNREADABLE',
  'rules-changed': 'RULES_CHANGED',
  'rate-limited': 'RATE_LIMITED',
  failed: 'INTERNAL',
};

/**
 * Turn the outcome of checkIssueNow into an error, or null when the check worked.
 * An outcome we do not know is treated as INTERNAL: failing closed is safer than
 * showing a stale panel as if the check had worked.
 * @param {{ outcome: string }} result
 * @returns {AppError|null}
 */
export function checkOutcomeToError(result) {
  const outcome = result && result.outcome;
  if (outcome === 'checked' || outcome === 'up-to-date') return null;
  return new AppError(OUTCOME_TO_CODE[outcome] ?? 'INTERNAL');
}
