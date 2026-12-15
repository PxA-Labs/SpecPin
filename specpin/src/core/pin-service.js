// Pin use cases behind the issue panel (contract 9).
// Every function takes the trusted context first and the dependencies last. `confluence`
// and `jira` are the as-user clients, so Confluence and Jira apply the user's permissions.
import { sectionise, hashSection, EMPTY_HASH, comparePage, sectionKey } from '../engine/index.js';
import { displayLabel } from './display.js';
import { AppError } from './errors.js';
import { parsePageRef } from './validate.js';
import { SAMPLE_STEPS } from './sample-doc.js';
import { MAX_SECTIONS, buildPinRecord, buildAcknowledgedPin, toEngineInput } from './pin-model.js';

const MAX_LISTED_SECTIONS = 300;

/** Turn a failed PageResult into the matching error. */
function pageError(result) {
  const code = { 'not-found': 'PAGE_NOT_ACCESSIBLE', 'bad-body': 'PAGE_UNREADABLE', 'rate-limited': 'RATE_LIMITED' }[result.reason];
  return new AppError(code ?? 'UPSTREAM');
}

/** Fetch a page with its body as the user, or throw the mapped error. */
async function fetchPage(confluence, pageId) {
  const result = await confluence.getPage(pageId);
  if (!result.ok) throw pageError(result);
  return result.page;
}

/** sectionise can throw on odd input; the user sees PAGE_UNREADABLE, not a crash. */
function safeSectionise(doc) {
  try {
    return sectionise(doc);
  } catch {
    throw new AppError('PAGE_UNREADABLE');
  }
}

/** Changing actions need EDIT_ISSUES on the issue (contract 10.3). */
async function requireEdit(ctx, jira) {
  if (!(await jira.canEditIssue(ctx.issueId))) throw new AppError('FORBIDDEN');
}

async function requireView(ctx, pinRepo) {
  const view = await pinRepo.getView(ctx.issueId);
  if (!view) throw new AppError('NO_PIN');
  return view;
}

/** Acknowledge, re-pin and check need the user to be able to see the page (contract 10.2). */
async function requirePageAccess(confluence, pageId) {
  const result = await confluence.getPage(pageId, { withBody: false });
  if (!result.ok) throw pageError(result);
}

// ---- panel state --------------------------------------------------------

/** 'renamed' when only the last element differs, otherwise 'moved'; null when the path is unchanged. */
function sectionNote(section, redacted) {
  const { path, pinnedPath } = section;
  if (path.length === pinnedPath.length && path.every((p, i) => p === pinnedPath[i])) return null;
  const sameParents = path.length === pinnedPath.length && path.slice(0, -1).every((p, i) => p === pinnedPath[i]);
  const kind = sameParents ? 'renamed' : 'moved';
  if (redacted) return { kind, to: null };
  return { kind, to: kind === 'renamed' ? path[path.length - 1] : path.join(' > ') };
}

function toPanelSection(s, index, redacted) {
  return {
    pinId: s.pinId,
    label: redacted ? `Section ${index + 1}` : displayLabel(sectionKey(s.path, s.occurrence)),
    pinnedLabel: redacted ? `Section ${index + 1}` : sectionKey(s.pinnedPath, s.pinnedOccurrence),
    verdict: s.verdict,
    flagged: s.flagged,
    acknowledged: s.acknowledged,
    sinceVersion: s.sinceVersion,
    note: sectionNote(s, redacted),
  };
}

/** Ask Confluence about the page. Never throws, except the consent error Forge must see. */
async function readPageInfo(confluence, pageId) {
  let result;
  try {
    result = await confluence.getPage(pageId, { withBody: false });
  } catch (error) {
    if (error && error.name === 'NEEDS_AUTHENTICATION_ERR') throw error;
    return { id: pageId, access: 'unknown', title: null, url: null, currentVersion: null };
  }
  if (result.ok) {
    const { page } = result;
    return { id: pageId, access: 'ok', title: page.title, url: page.url, currentVersion: page.version };
  }
  const access = result.reason === 'not-found' ? 'none' : 'unknown';
  return { id: pageId, access, title: null, url: null, currentVersion: null };
}

/**
 * Whether the results of a pin can be shown as current (stage-4.md 8.1). The first rule that matches.
 * @param {Object} view PinView
 * @param {Object} page PanelPage
 * @returns {'verified'|'page-gone'|'page-unknown'|'rules-changed'|'check-failed'|'page-newer'}
 */
export function pinTrust(view, page) {
  if (page.access === 'none') return 'page-gone';
  if (page.access === 'unknown') return 'page-unknown';
  if (view.needsRepin) return 'rules-changed';
  if (view.lastError !== null) return 'check-failed';
  if (page.currentVersion > view.lastCheckedVersion) return 'page-newer';
  return 'verified';
}

/** Is the page of this pin a sample SpecPin made? Never throws, except the consent error. */
async function readSample(sampleRepo, pageId) {
  if (!sampleRepo) return null;
  try {
    const record = await sampleRepo.get(pageId);
    return record ? { steps: [...SAMPLE_STEPS], lastResult: null } : null;
  } catch (error) {
    if (error && error.name === 'NEEDS_AUTHENTICATION_ERR') throw error;
    return null;
  }
}

/**
 * The state the issue panel shows. No hash is ever included.
 * @param {{ accountId: string, issueId: string, issueKey: string }} ctx
 * @param {Object} deps PinDeps
 * @returns {Promise<Object>} PanelState
 */
export async function getPanelState(ctx, deps) {
  const { pinRepo, confluence, jira } = deps;
  const [view, canEdit] = await Promise.all([pinRepo.getView(ctx.issueId), jira.canEditIssue(ctx.issueId)]);
  const base = { issue: { id: ctx.issueId, key: ctx.issueKey }, canEdit, limits: { maxSections: MAX_SECTIONS } };
  if (!view) return { ...base, page: null, pin: null, sample: null };

  const page = await readPageInfo(confluence, view.pageId);
  // When in doubt, hide titles (contract 10.2): 'unknown' is treated like 'none'.
  const redacted = page.access !== 'ok';
  const pin = {
    state: view.state,
    pinnedVersion: view.pinnedVersion,
    pinnedAt: view.pinnedAt,
    pinnedBy: view.pinnedBy,
    lastCheckedVersion: view.lastCheckedVersion,
    checkedAt: view.checkedAt,
    changedInVersion: view.changedInVersion,
    acknowledgedAt: view.acknowledgedAt,
    acknowledgedBy: view.acknowledgedBy,
    needsRepin: view.needsRepin,
    lastError: view.lastError ? { code: view.lastError.code, version: view.lastError.version } : null,
    trust: pinTrust(view, page),
    titlesRedacted: redacted,
    sections: view.sections.map((s, i) => toPanelSection(s, i, redacted)),
  };
  return { ...base, page, pin, sample: await readSample(deps.sampleRepo, view.pageId) };
}

// ---- use cases ----------------------------------------------------------

/**
 * List the sections of a page so the user can pick some. Needs no edit permission.
 * @param {Object} ctx
 * @param {{ pageRef: string }} payload validated
 * @param {Object} deps
 * @returns {Promise<Object>} SectionList
 */
export async function listSections(ctx, payload, deps) {
  const ref = parsePageRef(payload.pageRef);
  if (!ref.ok) throw new AppError('PAGE_REF_INVALID', { reason: ref.reason });
  const page = await fetchPage(deps.confluence, ref.pageId);
  const sections = safeSectionise(page.doc);
  return {
    page: { id: page.id, title: page.title, version: page.version, url: page.url },
    sections: sections.slice(0, MAX_LISTED_SECTIONS).map((s) => ({
      index: s.index,
      label: displayLabel(sectionKey(s.path, s.occurrence)),
      level: s.level,
      isEmpty: hashSection(s) === EMPTY_HASH,
    })),
    maxSections: MAX_SECTIONS,
    truncated: sections.length > MAX_LISTED_SECTIONS,
  };
}

/**
 * Create a pin, or replace the pin the issue already has (one page per issue).
 * @param {Object} ctx
 * @param {{ pageId: string, pageVersion: number, sectionIndexes: number[] }} payload validated
 * @param {Object} deps
 * @returns {Promise<Object>} PanelState
 */
export async function createPin(ctx, payload, deps) {
  const { pinRepo, confluence, jira, clock } = deps;
  await requireEdit(ctx, jira);
  const page = await fetchPage(confluence, payload.pageId);
  // The browser sends indexes, valid only for the version the user saw (contract 8.4).
  if (page.version !== payload.pageVersion) throw new AppError('PAGE_CHANGED');
  const sections = safeSectionise(page.doc);
  const chosen = [...payload.sectionIndexes].sort((a, b) => a - b).map((i) => {
    if (i >= sections.length) throw new AppError('VALIDATION', { field: 'sectionIndexes' });
    const s = sections[i];
    return { path: s.path, occurrence: s.occurrence, hash: hashSection(s) };
  });
  const record = buildPinRecord({
    issueId: ctx.issueId,
    issueKey: ctx.issueKey,
    pageId: payload.pageId,
    pageVersion: page.version,
    accountId: ctx.accountId,
    nowIso: clock.now().toISOString(),
    sections: chosen,
  });
  const previous = await pinRepo.getView(ctx.issueId);
  await pinRepo.savePin(record, { previousPageId: previous ? previous.pageId : null });
  return getPanelState(ctx, deps);
}

/**
 * Accept the current state of every flagged section. Does not move the baseline.
 * @param {Object} ctx
 * @param {{ seenVersion: number }} payload validated
 * @param {Object} deps
 * @returns {Promise<Object>} PanelState
 */
export async function acknowledgePin(ctx, payload, deps) {
  const { pinRepo, confluence, jira, clock } = deps;
  const view = await requireView(ctx, pinRepo);
  await requireEdit(ctx, jira);
  // Acknowledging means "I have seen this", so the user must be able to open the page.
  await requirePageAccess(confluence, view.pageId);
  if (view.state === 'changed') {
    if (payload.seenVersion !== view.lastCheckedVersion) throw new AppError('STALE_VIEW');
    const pin = buildAcknowledgedPin(view, ctx.accountId, clock.now().toISOString());
    // 'gone': the pin was removed or re-pinned while we worked. Do not bring it back.
    const saved = await pinRepo.saveAcknowledgement({ ...pin, issueKey: ctx.issueKey });
    if (saved === 'gone') throw new AppError('STALE_VIEW');
  }
  return getPanelState(ctx, deps);
}

/**
 * Same page, same sections, new baseline from the page as it is now.
 * @param {Object} ctx
 * @param {Object} deps
 * @returns {Promise<Object>} PanelState
 */
export async function repin(ctx, deps) {
  const { pinRepo, confluence, jira, clock } = deps;
  const view = await requireView(ctx, pinRepo);
  await requireEdit(ctx, jira);
  const page = await fetchPage(confluence, view.pageId);
  let verdicts;
  try {
    // comparePage, not a lookup by path: the stored path may lag behind the page, and
    // the engine follows renames and moves.
    verdicts = comparePage(null, page.doc, toEngineInput(view));
  } catch {
    throw new AppError('PAGE_UNREADABLE');
  }
  const byId = new Map(verdicts.map((v) => [v.pinId, v]));
  const gone = view.sections.filter((s) => byId.get(s.pinId).verdict === 'removed');
  if (gone.length > 0) {
    // The user can read the page, so labels may be shown (contract 9.5).
    throw new AppError('SECTION_GONE', { missing: gone.map((s) => displayLabel(sectionKey(s.path, s.occurrence))) });
  }
  const sections = view.sections.map((s) => {
    const v = byId.get(s.pinId);
    return { pinId: s.pinId, path: v.newPath, occurrence: v.newOccurrence, hash: v.newHash };
  });
  const record = buildPinRecord({
    issueId: ctx.issueId,
    issueKey: ctx.issueKey,
    pageId: view.pageId,
    pageVersion: page.version,
    accountId: ctx.accountId,
    nowIso: clock.now().toISOString(),
    sections,
  });
  await pinRepo.savePin(record, { previousPageId: view.pageId });
  return getPanelState(ctx, deps);
}

/**
 * Remove the pin. Needs no page access. Already unpinned counts as success.
 * @param {Object} ctx
 * @param {Object} deps
 * @returns {Promise<Object>} PanelState
 */
export async function unpin(ctx, deps) {
  const { pinRepo, jira } = deps;
  const view = await pinRepo.getView(ctx.issueId);
  if (view) {
    await requireEdit(ctx, jira);
    await pinRepo.deletePin(view.issueId, view.pageId);
  }
  return getPanelState(ctx, deps);
}
