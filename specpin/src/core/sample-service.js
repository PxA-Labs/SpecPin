// One-click sample data (stage-4.md 7). Two use cases:
//   createSample    makes one sample page as the user and pins the issue to two sections.
//   applySampleStep edits that page as the user, then runs the same check as "Check now".
//
// The rule this file keeps: SpecPin edits only sample pages it created. updatePage is called
// from one place (applySampleStep step 6), and only after a `sample:<pageId>` record was found.
// SpecPin never deletes a page and has no delete call.
//
// Plain module: everything outside arrives in `deps`. Logging: ids, versions and codes only,
// never a title, a heading or page text.

import { sectionise } from '../engine/index.js';
import { AppError } from './errors.js';
import { createPin, getPanelState } from './pin-service.js';
import { checkIssueNow } from './page-check.js';
import {
  SAMPLE_TITLE, SAMPLE_STEPS, INITIAL_VARIANT, buildSampleDoc, nextVariant, stepMessage,
  findSampleSections, sampleTitleWithTime, rankSpaces,
} from './sample-doc.js';

const READ_BACK_TRIES = 3;
const CHECK_TRIES = 3;
const WAIT_MS = 700;

/** Same mapping as pin-service.js: a failed page read becomes the matching error. */
function pageError(result) {
  const code = { 'not-found': 'PAGE_NOT_ACCESSIBLE', 'bad-body': 'PAGE_UNREADABLE', 'rate-limited': 'RATE_LIMITED' }[result.reason];
  return new AppError(code ?? 'UPSTREAM');
}

const isConsentError = (error) => Boolean(error) && error.name === 'NEEDS_AUTHENTICATION_ERR';

function safeLog(deps, line) {
  try {
    deps.log(line);
  } catch {
    // A broken logger must never stop the user's action.
  }
}

/** sectionise can throw on odd input. null means "not a usable sample page". */
function sampleSectionsOf(doc) {
  try {
    return findSampleSections(sectionise(doc));
  } catch {
    return null;
  }
}

/** Attach the result to the panel. Builds the `sample` object when the register read failed. */
function withResult(panel, lastResult) {
  const sample = panel.sample ?? { steps: [...SAMPLE_STEPS], lastResult: null };
  return { ...panel, sample: { ...sample, lastResult } };
}

/**
 * Step 3: an earlier sample page of this user. Returns the page to pin, or null when a new
 * page is needed. A page that is gone or no longer looks like the sample is let go.
 */
async function findReusablePage(ctx, deps) {
  const record = await deps.sampleRepo.findForUser(ctx.accountId);
  if (!record) return null;
  const result = await deps.confluence.getPage(record.pageId);
  if (result.ok && sampleSectionsOf(result.page.doc) !== null) return result.page;
  if (result.ok || result.reason === 'not-found' || result.reason === 'bad-body') {
    // The user deleted the page or turned it into something else. SpecPin lets go of it.
    await deps.sampleRepo.remove(record.pageId);
    return null;
  }
  throw pageError(result);
}

/** Step 4: the spaces to try, best first. */
async function chooseSpaces(ctx, deps) {
  let result;
  try {
    result = await deps.writer.listSpaces();
  } catch (error) {
    if (isConsentError(error)) throw error;
    throw new AppError('SAMPLE_NO_CONFLUENCE');
  }
  if (!result.ok) throw new AppError(result.reason === 'rate-limited' ? 'RATE_LIMITED' : 'SAMPLE_NO_CONFLUENCE');
  const ids = rankSpaces(result.spaces, ctx.accountId);
  if (ids.length === 0) throw new AppError('SAMPLE_NO_SPACE');
  return ids;
}

/** One create call, with a second try under a new title when the title is taken. */
async function createInSpace(spaceId, nowIso, deps) {
  const doc = buildSampleDoc(INITIAL_VARIANT);
  let result = await deps.writer.createPage({ spaceId, title: SAMPLE_TITLE, doc });
  if (!result.ok && result.reason === 'invalid') {
    result = await deps.writer.createPage({ spaceId, title: sampleTitleWithTime(nowIso), doc });
    if (!result.ok) throw new AppError('SAMPLE_CREATE_FAILED');
  }
  return result;
}

/** Read the new page back. Confluence may need a moment to show it. */
async function readBack(pageId, deps) {
  let result;
  for (let attempt = 1; attempt <= READ_BACK_TRIES; attempt += 1) {
    result = await deps.confluence.getPage(pageId);
    if (result.ok || result.reason !== 'not-found') break;
    if (attempt < READ_BACK_TRIES) await deps.wait(WAIT_MS);
  }
  if (!result.ok) throw pageError(result);
  return result.page;
}

/** Step 4 and 5: make the page, save the register record at once, read the page back. */
async function createNewPage(ctx, deps) {
  const nowIso = deps.clock.now().toISOString();
  const spaceIds = await chooseSpaces(ctx, deps);
  for (const spaceId of spaceIds) {
    const result = await createInSpace(spaceId, nowIso, deps);
    if (!result.ok) {
      if (result.reason === 'not-allowed') continue;
      throw new AppError(result.reason === 'rate-limited' ? 'RATE_LIMITED' : 'SAMPLE_CREATE_FAILED');
    }
    // Before anything else: this record is the only proof that SpecPin made the page.
    await deps.sampleRepo.save({
      schemaVersion: 1,
      pageId: result.pageId,
      spaceId,
      createdBy: ctx.accountId,
      createdAt: nowIso,
      variant: { ...INITIAL_VARIANT },
      lastWrittenVersion: result.version,
    });
    safeLog(deps, `[specpin] sample-created ${JSON.stringify({ pageId: result.pageId, version: result.version })}`);
    return readBack(result.pageId, deps);
  }
  throw new AppError('SAMPLE_NO_SPACE');
}

/**
 * Make (or reuse) the sample page and pin the issue to its two sections.
 * @param {{ accountId: string, issueId: string, issueKey: string }} ctx
 * @param {Object} deps SampleDeps
 * @returns {Promise<Object>} PanelState with sample.lastResult
 */
export async function createSample(ctx, deps) {
  // 1. Before any Confluence call: a viewer must not create a page.
  if (!(await deps.jira.canEditIssue(ctx.issueId))) throw new AppError('FORBIDDEN');
  // 2. A sample never replaces a real pin.
  if (await deps.pinRepo.getView(ctx.issueId)) throw new AppError('SAMPLE_PIN_EXISTS');
  // 3. One sample page per user.
  let page = await findReusablePage(ctx, deps);
  let action = 'reused';
  if (!page) {
    page = await createNewPage(ctx, deps);
    action = 'created';
  }
  // 6. Pin through the normal path, the same function the pin form calls.
  const indexes = sampleSectionsOf(page.doc);
  if (indexes === null) throw new AppError('SAMPLE_CREATE_FAILED');
  const panel = await createPin(ctx, { pageId: page.id, pageVersion: page.version, sectionIndexes: indexes }, deps);
  return withResult(panel, {
    action, pageVersion: page.version, checkedDirectly: false, check: null, flagged: 0, changed: 0, earlier: 0, pinned: indexes.length,
  });
}

/** Step 8: the same check as "Check now". A failed check is not an error: the edit happened. */
async function checkAfterEdit(ctx, newVersion, deps) {
  for (let attempt = 1; attempt <= CHECK_TRIES; attempt += 1) {
    let result;
    try {
      result = await checkIssueNow(ctx.issueId, {
        pinRepo: deps.pinRepo, confluence: deps.confluence, clock: deps.clock, log: deps.log,
      });
    } catch (error) {
      if (isConsentError(error)) throw error;
      return 'failed'; // The edit already happened: the panel offers "Check now".
    }
    if (result.outcome !== 'checked' && result.outcome !== 'up-to-date') return 'failed';
    if (Number.isInteger(result.version) && result.version >= newVersion) return 'checked';
    if (attempt < CHECK_TRIES) await deps.wait(WAIT_MS);
  }
  return 'page-behind';
}

/**
 * Edit the sample page as the user, then check the issue.
 * @param {{ accountId: string, issueId: string, issueKey: string }} ctx
 * @param {{ step: string, overwrite: boolean }} payload validated
 * @param {Object} deps SampleDeps
 * @returns {Promise<Object>} PanelState with sample.lastResult
 */
export async function applySampleStep(ctx, payload, deps) {
  const { pinRepo, sampleRepo, confluence, writer, jira } = deps;
  const view = await pinRepo.getView(ctx.issueId);
  if (!view) throw new AppError('NO_PIN');
  if (!(await jira.canEditIssue(ctx.issueId))) throw new AppError('FORBIDDEN');

  // 3. The line that keeps SpecPin from editing a page it did not create. No Confluence call before it.
  const record = await sampleRepo.get(view.pageId);
  if (!record) throw new AppError('SAMPLE_NOT_SAMPLE');

  // 4. Read first. The update call can restore a trashed page, so it is never sent for a page
  // that cannot be read as current.
  const current = await confluence.getPage(view.pageId, { withBody: false });
  if (!current.ok) throw pageError(current);
  const { page } = current;

  // 5. Somebody edited the page by hand. The step replaces the whole body, so the user confirms.
  if (page.version !== record.lastWrittenVersion && !payload.overwrite) throw new AppError('SAMPLE_EDITED');

  // 6. The only updatePage call in SpecPin.
  const variant = nextVariant(record.variant, payload.step);
  const written = await writer.updatePage({
    pageId: view.pageId,
    title: page.title,
    version: page.version + 1,
    doc: buildSampleDoc(variant),
    message: stepMessage(payload.step),
  });
  if (!written.ok) {
    if (written.reason === 'conflict') throw new AppError('SAMPLE_CONFLICT');
    if (written.reason === 'not-allowed' || written.reason === 'invalid') throw new AppError('SAMPLE_EDIT_REFUSED');
    if (written.reason === 'rate-limited') throw new AppError('RATE_LIMITED');
    throw new AppError('UPSTREAM');
  }
  const newVersion = written.version;
  safeLog(deps, `[specpin] sample-step ${JSON.stringify({ pageId: view.pageId, step: payload.step, version: newVersion })}`);

  // 7. The edit is published. If the register write fails the user must still see the result.
  try {
    await sampleRepo.save({ ...record, variant, lastWrittenVersion: newVersion });
  } catch (error) {
    if (isConsentError(error)) throw error;
    safeLog(deps, `[specpin] sample-register-error ${JSON.stringify({ pageId: view.pageId })}`);
  }

  // 8 and 9.
  const check = await checkAfterEdit(ctx, newVersion, deps);
  const panel = await getPanelState(ctx, deps);
  const sections = panel.pin ? panel.pin.sections : [];
  return withResult(panel, {
    action: payload.step,
    pageVersion: newVersion,
    checkedDirectly: true,
    check,
    flagged: sections.filter((s) => s.flagged && !s.acknowledged).length,
    // What this edit did: sections whose change was first seen at this version.
    changed: sections.filter((s) => s.flagged && !s.acknowledged && s.sinceVersion === newVersion).length,
    // Sections still marked changed from an earlier edit (acknowledged or not).
    earlier: sections.filter((s) => s.flagged && s.sinceVersion < newVersion).length,
    pinned: sections.length,
  });
}
