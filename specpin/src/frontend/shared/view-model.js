// Pure helpers behind the three screens (stage-3 contract 16.1).
// No JSX and no @forge import here, so every decision the screens make can be
// unit-tested with plain Node. The screens only draw what these functions return.

const DEFAULT_ERROR = 'Something went wrong. Try again.';

/**
 * Lozenge for one section row of the issue panel.
 * @param {{ verdict: string, flagged: boolean, acknowledged: boolean }} section A PanelSection.
 * @returns {{ text: string, appearance: string, isBold: boolean }}
 */
export function verdictLozenge(section) {
  const { verdict, flagged, acknowledged } = section;
  if (flagged && (verdict === 'changed' || verdict === 'removed')) {
    const word = verdict === 'changed' ? 'Changed' : 'Removed';
    // Acknowledged flags go grey and quiet: the person has already seen them.
    return acknowledged
      ? { text: `${word} (acknowledged)`, appearance: 'default', isBold: false }
      : { text: word, appearance: 'removed', isBold: true };
  }
  if (verdict === 'unchanged') return { text: 'Unchanged', appearance: 'success', isBold: false };
  // Renamed and moved are shown, but they never raise a flag (decision D3).
  if (verdict === 'renamed') return { text: 'Renamed', appearance: 'moved', isBold: false };
  if (verdict === 'moved') return { text: 'Moved', appearance: 'moved', isBold: false };
  // A verdict this version does not know: show it neutrally instead of crashing.
  return { text: String(verdict), appearance: 'default', isBold: false };
}

/**
 * Banner at the top of the pinned view.
 *
 * A green "unchanged" is a claim about the page, so it is shown only when SpecPin can
 * back it up: the page can be read, the last check had no error and is not older than the page.
 * No event is sent when a page is trashed or deleted (decision D19), so this is the only
 * place the user can be told that the state may be out of date.
 *
 * @param {{ state: string, lastError?: Object|null, lastCheckedVersion?: number }} pin A PanelPin.
 * @param {{ access?: string, currentVersion?: number|null }|null} [page] A PanelPage.
 * @returns {{ appearance: 'success'|'error'|'information'|'warning', title: string, text: string }}
 */
export function stateBanner(pin, page = null) {
  if (pin.state === 'current' && isUnverified(pin, page)) {
    return {
      appearance: 'warning',
      title: 'Pinned sections may have changed',
      text: page && page.access !== 'ok'
        ? 'SpecPin cannot read this page any more. It may have been deleted or restricted, so the state below may be out of date.'
        : 'The last check did not finish, or the page is newer than the last check. The state below may be out of date.',
    };
  }
  switch (pin.state) {
    case 'current':
      return {
        appearance: 'success',
        title: 'Pinned sections are unchanged',
        text: 'SpecPin will flag this issue if the meaning of a pinned section changes.',
      };
    case 'changed':
      return {
        appearance: 'error',
        title: 'A pinned section changed',
        text: 'Read the page, then choose Acknowledge or Re-pin to current version.',
      };
    case 'acknowledged':
      return {
        appearance: 'information',
        title: 'Change acknowledged',
        text: 'SpecPin will flag this issue again if a pinned section changes again.',
      };
    default:
      return { appearance: 'information', title: 'Pin status unknown', text: 'Reload the panel.' };
  }
}

/** True when "unchanged" cannot be trusted right now. */
function isUnverified(pin, page) {
  if (pin.lastError) return true;
  if (!page) return false;
  if (page.access !== 'ok') return true;
  return typeof page.currentVersion === 'number' && page.currentVersion > pin.lastCheckedVersion;
}

/**
 * The quiet line under a renamed or moved section.
 * @param {{ kind: 'renamed'|'moved', to: string|null }|null|undefined} note
 * @returns {string|null} Without the name when titles are hidden (`to` is null).
 */
export function noteText(note) {
  if (!note) return null;
  const verb = note.kind === 'moved' ? 'moved' : 'renamed';
  return note.to ? `Section ${verb} to ${note.to}` : `Section ${verb}`;
}

/**
 * Hint shown when the page is newer than the last check.
 * @param {{ currentVersion: number|null }|null} page A PanelPage.
 * @param {{ lastCheckedVersion: number }|null} pin A PanelPin.
 * @returns {string|null}
 */
export function stalenessText(page, pin) {
  if (!page || !pin) return null;
  if (typeof page.currentVersion !== 'number') return null;
  if (page.currentVersion <= pin.lastCheckedVersion) return null;
  return (
    `The page is at version ${page.currentVersion}. ` +
    `SpecPin last checked version ${pin.lastCheckedVersion}. ` +
    'Page events can take up to 3 minutes.'
  );
}

/**
 * Text for a failed check. It names only a version number, never page text.
 * @param {{ code: string, version: number }|null|undefined} lastError
 * @returns {string|null}
 */
export function lastErrorText(lastError) {
  if (!lastError) return null;
  return (
    `SpecPin could not read version ${lastError.version} of the page ` +
    '(deleted, restricted, or Confluence was unavailable). ' +
    'The state below may be out of date.'
  );
}

/**
 * Add or remove a section index in the selection, never going past `max`.
 * @param {number[]} selected Current selection. Not changed.
 * @param {number} index The section index that was ticked or unticked.
 * @param {number} max The most sections one pin may hold.
 * @returns {{ selected: number[], limitReached: boolean }}
 *   limitReached is true when the list is full, or when an add was refused.
 */
export function toggleIndex(selected, index, max) {
  if (selected.includes(index)) {
    return { selected: selected.filter((i) => i !== index), limitReached: false };
  }
  if (selected.length >= max) return { selected: [...selected], limitReached: true };
  const next = [...selected, index].sort((a, b) => a - b);
  return { selected: next, limitReached: next.length >= max };
}

/**
 * Soft check for the pin form. The server does not check the host (contract 8.4),
 * so the form warns early when the person pastes an address from another site.
 * @param {string} input What the person typed.
 * @param {string|undefined} siteUrl From useProductContext(). Undefined while loading.
 * @returns {boolean} true when `input` is an http(s) URL whose host differs from siteUrl's.
 */
export function isOtherSite(input, siteUrl) {
  if (!siteUrl) return false;
  let page;
  let site;
  try {
    page = new URL(String(input).trim());
    site = new URL(siteUrl);
  } catch {
    return false; // A bare id or plain words: nothing to compare.
  }
  if (page.protocol !== 'http:' && page.protocol !== 'https:') return false;
  return page.host !== site.host;
}

/**
 * Address of an issue on this site.
 * @param {string|undefined} siteUrl For example https://example.atlassian.net
 * @param {string} issueKey
 * @returns {string} A relative path when siteUrl is not known yet.
 */
export function issueUrl(siteUrl, issueKey) {
  const base = siteUrl ? siteUrl.replace(/\/+$/, '') : '';
  return `${base}/browse/${issueKey}`;
}

/**
 * Text to show for a failed call.
 * @param {{ message?: string }|null|undefined} error
 * @returns {string} error.message, or a default sentence when it is missing.
 */
export function errorText(error) {
  const message = error && typeof error.message === 'string' ? error.message.trim() : '';
  return message || DEFAULT_ERROR;
}

/**
 * Lozenge for an issue row in the byline and the overview.
 * @param {'current'|'changed'|'acknowledged'} state
 * @returns {{ text: string, appearance: string, isBold: boolean }}
 */
export function issueStateLozenge(state) {
  if (state === 'changed') return { text: 'Changed', appearance: 'removed', isBold: true };
  if (state === 'acknowledged') return { text: 'Acknowledged', appearance: 'default', isBold: false };
  return { text: 'Unchanged', appearance: 'success', isBold: false };
}

/**
 * "1 issue", "3 issues".
 * @param {number} count
 * @param {string} noun Singular form.
 * @returns {string}
 */
export function pluralise(count, noun) {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

/**
 * Heading of the byline popup.
 * @param {{ pinned: number, flagged: number }} summary A PageSummary.
 * @returns {string}
 */
export function summaryHeading(summary) {
  return `${pluralise(summary.pinned, 'issue')} pinned, ${summary.flagged} flagged`;
}

/**
 * The "Changed: A, B" line under a flagged issue in the byline.
 * @param {string[]|undefined} flaggedSections
 * @returns {string|null} null when there is nothing to list.
 */
export function flaggedSectionsText(flaggedSections) {
  if (!flaggedSections || flaggedSections.length === 0) return null;
  return `Changed: ${flaggedSections.join(', ')}`;
}
