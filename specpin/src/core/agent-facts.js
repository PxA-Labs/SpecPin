// What the SpecPin Rovo agent may say about one Jira issue (stage-4.md 9.2).
// Pure logic. The only awaits are on the two functions that are passed in.
// The agent gets the same facts as the issue panel, so the same privacy rule applies:
// no page title and no section name for a user who cannot view the page.
// No hash, no account id and no time stamp is ever copied into the result.

const KEY_RULE = /^[A-Za-z][A-Za-z0-9_]*-[0-9]+$/;
const ID_RULE = /^[1-9][0-9]{0,18}$/;
const MAX_KEY_LENGTH = 255;

const FAILURE_SUMMARY = {
  'need-issue': 'No Jira issue was given. Ask the user for an issue key, or to open the issue first.',
  'issue-not-visible': 'That issue was not found, or this user may not view it. SpecPin gives no details.',
  unavailable:
    'SpecPin could not read this as the current user. Ask the user to open the SpecPin panel on the issue, allow access if asked, and try again.',
};

const PAGE_UNKNOWN_CAUTION =
  'SpecPin could not reach Confluence just now. The results are from the last check, and section names are hidden.';

/** A well-formed issue key, or null. The model fills in inputs, so nothing here is trusted. */
function asKey(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length <= MAX_KEY_LENGTH && KEY_RULE.test(trimmed) ? trimmed : null;
}

/** Context values may be numbers (G9), so convert before checking. */
function asContextRef(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const text = String(value).trim();
  if (text.length <= MAX_KEY_LENGTH && KEY_RULE.test(text)) return text;
  return ID_RULE.test(text) ? text : null;
}

/**
 * Which issue the user means. Prefer a well-formed input, else the issue being viewed.
 * @param {any} payload The action payload, as received.
 * @returns {{ issueRef: string|null }}
 */
export function readAgentRequest(payload) {
  const fromInput = asKey(payload?.issueKey);
  if (fromInput) return { issueRef: fromInput };
  const jira = payload?.context?.jira;
  const fromContext = asContextRef(jira?.issueKey) ?? asContextRef(jira?.issueId);
  return { issueRef: fromContext };
}

/**
 * @param {'need-issue'|'issue-not-visible'|'unavailable'} status
 * @returns {Object} AgentFacts
 */
export function agentFailure(status) {
  return {
    status,
    summary: FAILURE_SUMMARY[status] ?? FAILURE_SUMMARY.unavailable,
    cautions: [],
    issueKey: null,
    page: null,
    pin: null,
  };
}

function overallOf(pin) {
  if (pin.state === 'changed' || pin.state === 'acknowledged') return pin.state;
  return pin.trust === 'verified' ? 'unchanged' : 'not-confirmed';
}

function noteText(note) {
  if (!note) return null;
  const word = note.kind === 'renamed' ? 'Renamed' : note.kind === 'moved' ? 'Moved' : null;
  if (!word) return null;
  return typeof note.to === 'string' && note.to !== '' ? `${word} to ${note.to}` : word;
}

function cautionsFor(pin, page) {
  switch (pin.trust) {
    case 'verified':
      return [];
    case 'page-gone':
      return [
        'The page was not found, or this user cannot view it. It may have been deleted or restricted. The results are from the last check, and section names are hidden.',
      ];
    case 'rules-changed':
      return ["SpecPin's comparison rules were updated after this pin was made. The pin is not checked until someone re-pins it."];
    case 'check-failed':
      return ["SpecPin's last check of this page did not finish. The results may be out of date."];
    case 'page-newer':
      return [
        `The page is at version ${page.currentVersion}, and SpecPin last checked version ${pin.lastCheckedVersion}. The results may be out of date. Check now in the SpecPin panel updates them.`,
      ];
    default:
      // 'page-unknown', a missing trust and an unknown trust all count as not verified.
      return [PAGE_UNKNOWN_CAUTION];
  }
}

function pinnedSummary(key, pageName, overall, pin, sections) {
  const n = sections.length;
  const isChange = (s) => s.result === 'changed' || s.result === 'removed';
  const k = sections.filter(isChange).length;
  // Sections that changed and that nobody has acknowledged yet. A pin can hold both kinds:
  // one section acknowledged earlier, another changed after that.
  const open = sections.filter((s) => isChange(s) && !s.acknowledged).length;
  const head = `${key} is pinned to ${pageName}.`;
  switch (overall) {
    case 'unchanged':
      return `${head} SpecPin checked version ${pin.lastCheckedVersion} and found no change in the ${n} pinned sections.`;
    case 'changed':
      return open === k
        ? `${head} SpecPin found that ${k} of ${n} pinned sections changed, first in version ${pin.changedInVersion}. Nobody has acknowledged it.`
        : `${head} SpecPin found that ${k} of ${n} pinned sections changed, first in version ${pin.changedInVersion}. ${open} of them ${open === 1 ? 'is' : 'are'} not acknowledged yet.`;
    case 'acknowledged':
      return `${head} ${k} of ${n} pinned sections changed, and someone has acknowledged the change.`;
    default:
      return `${head} SpecPin cannot confirm the current state of the pinned sections.`;
  }
}

/**
 * Turn the panel state into agent facts. Pure.
 * @param {Object} panel PanelState
 * @returns {Object} AgentFacts with status 'pinned' or 'not-pinned'
 */
export function toAgentFacts(panel) {
  const issueKey = panel.issue.key;
  if (!panel.pin) {
    return {
      status: 'not-pinned',
      summary: `${issueKey} is not pinned to a Confluence page in SpecPin.`,
      cautions: [],
      issueKey,
      page: null,
      pin: null,
    };
  }
  const userCanView = panel.page.access === 'ok';
  const page = {
    id: panel.page.id,
    userCanView,
    title: userCanView ? panel.page.title : null,
    url: userCanView ? panel.page.url : null,
    currentVersion: userCanView ? panel.page.currentVersion : null,
  };
  const sections = panel.pin.sections.map((s) => ({
    name: s.label,
    result: s.verdict,
    acknowledged: s.acknowledged === true,
    sinceVersion: s.sinceVersion,
    note: noteText(s.note),
  }));
  const overall = overallOf(panel.pin);
  const pin = {
    overall,
    resultIsCurrent: panel.pin.trust === 'verified',
    pinnedVersion: panel.pin.pinnedVersion,
    lastCheckedVersion: panel.pin.lastCheckedVersion,
    changedInVersion: panel.pin.changedInVersion,
    sectionNamesHidden: panel.pin.titlesRedacted === true,
    sections,
  };
  const pageName = userCanView ? page.title : `Confluence page ${page.id}`;
  return {
    status: 'pinned',
    summary: pinnedSummary(issueKey, pageName, overall, pin, sections),
    cautions: cautionsFor(panel.pin, page),
    issueKey,
    page,
    pin,
  };
}

/**
 * The whole read. Never throws: any problem becomes 'unavailable'.
 * @param {{ issueRef: string|null }} request
 * @param {{ jira: Object, getPanelState: Function }} deps
 * @returns {Promise<Object>} AgentFacts
 */
export async function getAgentFacts(request, deps) {
  try {
    const issueRef = request?.issueRef ?? null;
    if (!issueRef) return agentFailure('need-issue');
    // Jira runs this as the user and returns only issues the user may view.
    const visible = await deps.jira.getVisibleIssues([issueRef]);
    if (!visible || visible.available !== true) return agentFailure('unavailable');
    const issue = visible.issues?.[0];
    if (!issue) return agentFailure('issue-not-visible');
    const panel = await deps.getPanelState({ issueId: issue.id, issueKey: issue.key });
    return toAgentFacts(panel);
  } catch {
    return agentFailure('unavailable');
  }
}
