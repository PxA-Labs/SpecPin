// Pure helpers behind the three screens (stage-3 contract 16.1).
// No JSX and no @forge import here, so every decision the screens make can be
// unit-tested with plain Node. The screens only draw what these functions return.

const DEFAULT_ERROR = 'Something went wrong. Try again.';

/** The two sentences at the top of the empty panel. */
export const PIN_INTRO = [
  'A pin records which sections of a Confluence page this issue depends on.',
  'SpecPin flags the issue only when the meaning of a pinned section changes, not for formatting or for edits elsewhere on the page.',
];

/** Must match manifest.yml. The integration test checks it. */
export const AGENT = { key: 'specpin-agent', name: 'SpecPin', prompt: 'Has the spec for this issue changed?' };

/**
 * Which buttons the pinned view shows. One place, so texts and buttons cannot disagree.
 * @param {{ pin: Object, page: Object, canEdit: boolean }} panel A PanelState with a pin.
 * @returns {{ acknowledge: boolean, repin: boolean, checkNow: boolean, changePage: boolean, remove: boolean, reload: boolean }}
 */
export function visibleActions(panel) {
  const { pin, page, canEdit } = panel;
  const ok = page.access === 'ok';
  return {
    acknowledge: pin.state === 'changed' && canEdit && ok,
    repin: canEdit && ok,
    checkNow: ok,
    changePage: canEdit,
    remove: canEdit,
    reload: page.access === 'unknown',
  };
}

/**
 * Lozenge for one section row of the issue panel.
 * @param {{ verdict: string, flagged: boolean, acknowledged: boolean }} section A PanelSection.
 * @param {string} [trust] The pin's trust. A missing trust counts as not verified.
 * @returns {{ text: string, appearance: string, isBold: boolean }}
 */
export function verdictLozenge(section, trust) {
  const { verdict, flagged, acknowledged } = section;
  if (flagged && (verdict === 'changed' || verdict === 'removed')) {
    const word = verdict === 'changed' ? 'Changed' : 'Removed';
    // Acknowledged flags go grey and quiet: the person has already seen them.
    return acknowledged
      ? { text: `${word} (acknowledged)`, appearance: 'default', isBold: false }
      : { text: word, appearance: 'removed', isBold: true };
  }
  if (verdict === 'unchanged') {
    // Green says "SpecPin checked this and it is the same". Say it only when that is true.
    return trust === 'verified'
      ? { text: 'Unchanged', appearance: 'success', isBold: false }
      : { text: 'Unchanged at last check', appearance: 'default', isBold: false };
  }
  // Renamed and moved are shown, but they never raise a flag (decision D3).
  if (verdict === 'renamed') return { text: 'Renamed', appearance: 'moved', isBold: false };
  if (verdict === 'moved') return { text: 'Moved', appearance: 'moved', isBold: false };
  // A verdict this version does not know: show it neutrally instead of crashing.
  return { text: String(verdict), appearance: 'default', isBold: false };
}

const CHANGED_TITLE = 'A pinned section changed';

/**
 * Banner at the top of the pinned view.
 *
 * Green means "SpecPin checked, and nothing changed". It is shown only when pin.trust is
 * 'verified'. No event is sent when a page is trashed or deleted (decision D19), so trust
 * is the only way to tell the user that the stored result may be out of date.
 *
 * @param {{ state: string, trust?: string }} pin A PanelPin.
 * @param {{ access?: string }|null} page A PanelPage.
 * @param {boolean} canEdit
 * @returns {{ appearance: 'success'|'error'|'information'|'warning', title: string, text: string }}
 */
export function stateBanner(pin, page, canEdit) {
  const access = page ? page.access : 'ok';
  if (pin.state === 'changed') {
    if (access === 'none') {
      return { appearance: 'error', title: CHANGED_TITLE, text: 'You cannot view the page, so you cannot acknowledge or re-pin here.' };
    }
    if (access === 'unknown') {
      return { appearance: 'error', title: CHANGED_TITLE, text: 'SpecPin could not reach Confluence just now. Reload to see what you can do.' };
    }
    return {
      appearance: 'error',
      title: CHANGED_TITLE,
      text: canEdit
        ? 'Read the page, then choose Acknowledge or Re-pin to current version.'
        : 'Read the page. Someone who can edit this issue can acknowledge the change or re-pin.',
    };
  }
  if (pin.state === 'acknowledged') {
    return {
      appearance: 'information',
      title: 'Change acknowledged',
      text: 'SpecPin will flag this issue again if a pinned section changes again.',
    };
  }
  if (pin.state !== 'current') {
    return { appearance: 'information', title: 'Pin status unknown', text: 'Reload the panel.' };
  }
  switch (pin.trust) {
    case 'verified':
      return {
        appearance: 'success',
        title: 'Pinned sections are unchanged',
        text: 'SpecPin will flag this issue if the meaning of a pinned section changes.',
      };
    case 'page-gone':
      return {
        appearance: 'warning',
        title: 'SpecPin cannot confirm this pin',
        text: 'The page was not found, or you cannot view it. It may have been deleted, moved to the trash or restricted. The results below are from the last check.',
      };
    case 'page-unknown':
      return {
        appearance: 'warning',
        title: 'SpecPin cannot confirm this pin',
        text: 'SpecPin could not reach Confluence just now. The results below are from the last check. Reload to try again.',
      };
    case 'rules-changed':
      return {
        appearance: 'warning',
        title: 'This pin is no longer checked',
        text: canEdit
          ? "SpecPin's comparison rules were updated. Re-pin to keep watching this page."
          : "SpecPin's comparison rules were updated. Someone who can edit this issue needs to re-pin it to keep watching this page.",
      };
    case 'check-failed':
      return {
        appearance: 'warning',
        title: 'Pinned sections may have changed',
        text: 'The last check did not finish, so the results below may be out of date.',
      };
    default: // 'page-newer' and a missing trust
      return {
        appearance: 'warning',
        title: 'Pinned sections may have changed',
        text: 'The page is newer than the last check, so the results below may be out of date.',
      };
  }
}

/**
 * Text under the page line when the page cannot be read.
 * @param {{ access?: string }} page A PanelPage.
 * @returns {string|null} null when access is 'ok'.
 */
export function pageAccessText(page) {
  if (page.access === 'none') return 'The page was not found, or you cannot view it, so section names are hidden.';
  if (page.access === 'unknown') return 'SpecPin could not reach Confluence just now, so section names are hidden.';
  return null;
}

/** True when the sample offer may be shown. */
export function canOfferSample(panel) {
  return Boolean(panel.canEdit) && panel.pin === null;
}

const STEP_TEXT = {
  formatting: {
    label: 'Make a formatting-only edit',
    expect: 'Adds bold and italic text and an empty line inside the pinned sections. Expect no flag.',
  },
  'other-section': {
    label: 'Edit a section that is not pinned',
    expect: 'Changes a sentence under "Gift cards". Expect no flag.',
  },
  requirement: {
    label: 'Change a requirement',
    expect: 'Changes the refund window in the pinned "Refunds" section. Expect a flag on Refunds only.',
  },
};

/** @returns {{ label: string, expect: string }|null} null for an unknown step id. */
export function sampleStepText(stepId) {
  return Object.prototype.hasOwnProperty.call(STEP_TEXT, stepId) ? { ...STEP_TEXT[stepId] } : null;
}

const SAMPLE_PINNED = 'This issue is pinned to its "Refunds" and "Delivery" sections at version';
const DIRECT_CHECK = 'SpecPin checked it straight away, without waiting for the page event.';

/**
 * Sentence for the result of createSample or sampleStep.
 * @param {Object|null} result A SampleResult.
 * @returns {{ appearance: 'success'|'warning'|'information', text: string }|null}
 */
export function sampleResultText(result) {
  if (!result) return null;
  const n = result.pageVersion;
  if (result.action === 'created') {
    return { appearance: 'information', text: `Sample page created. ${SAMPLE_PINNED} ${n}.` };
  }
  if (result.action === 'reused') {
    return { appearance: 'information', text: `Your sample page was used again. ${SAMPLE_PINNED} ${n}.` };
  }
  if (result.check === 'checked') {
    const head = `Version ${n} was published. ${DIRECT_CHECK}`;
    const changed = Number(result.changed) || 0;
    const earlier = Number(result.earlier) || 0;
    const flagged = Number(result.flagged) || 0;
    if (changed > 0) {
      return {
        appearance: 'warning',
        text: `${head} ${changed} of ${result.pinned} pinned sections changed in this edit, so the issue is flagged.`,
      };
    }
    // This edit changed nothing that is pinned. Say so first, then mention older flags.
    let text = `${head} This edit changed no pinned section.`;
    if (earlier > 0) {
      const which = earlier === 1 ? 'One pinned section is' : `${earlier} pinned sections are`;
      text += ` ${which} still marked changed from an earlier edit.`;
    } else {
      text += ' The issue is not flagged.';
    }
    return { appearance: flagged > 0 ? 'warning' : 'success', text };
  }
  if (result.check === 'page-behind') {
    return { appearance: 'warning', text: `Version ${n} was published, but Confluence has not served it yet. Click Check now in a few seconds.` };
  }
  return { appearance: 'warning', text: `Version ${n} was published, but SpecPin could not check it. Click Check now.` };
}

/**
 * What the sample guide shows.
 * @param {{ canEdit: boolean, page: Object, sample: { steps: string[] }|null }} panel
 * @returns {{ canRun: boolean, blockedText: string|null, steps: Array<{ id: string, label: string, expect: string }> }|null}
 */
export function sampleGuide(panel) {
  if (!panel.sample) return null;
  const canRun = Boolean(panel.canEdit) && panel.page.access === 'ok';
  let blockedText = null;
  if (!canRun) {
    blockedText = panel.canEdit
      ? 'SpecPin cannot read the sample page right now, so the steps are off.'
      : 'You need edit permission on this issue to run these steps.';
  }
  const steps = panel.sample.steps
    .map((id) => ({ id, text: sampleStepText(id) }))
    .filter((s) => s.text)
    .map((s) => ({ id: s.id, ...s.text }));
  return { canRun, blockedText, steps };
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
