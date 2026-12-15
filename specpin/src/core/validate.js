// Validation of everything that comes from outside (contract 8.4 and 10).
// `context` is trusted (Forge builds it). `payload` comes from the browser and is not.
import { AppError } from './errors.js';
import { MAX_SECTIONS } from './pin-model.js';
import { SAMPLE_STEPS } from './sample-doc.js';

const ID_RE = /^[1-9][0-9]{0,18}$/;
const ISSUE_KEY_RE = /^[A-Za-z][A-Za-z0-9_]*-[0-9]+$/;
const MAX_VERSION = 2147483647;

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function wrongContext() {
  return new AppError('WRONG_CONTEXT');
}

/**
 * @param {Object} context
 * @returns {{ accountId: string, issueId: string, issueKey: string }}
 * @throws {AppError} WRONG_CONTEXT
 */
export function readIssueContext(context) {
  const { accountId } = readUserContext(context);
  const issue = context.extension && context.extension.issue;
  if (!isPlainObject(issue)) throw wrongContext();
  const { id, key } = issue;
  if (typeof id !== 'string' || !ID_RE.test(id)) throw wrongContext();
  if (typeof key !== 'string' || key.length > 255 || !ISSUE_KEY_RE.test(key)) throw wrongContext();
  return { accountId, issueId: id, issueKey: key };
}

/**
 * @param {Object} context
 * @returns {{ accountId: string, pageId: string }}
 * @throws {AppError} WRONG_CONTEXT
 */
export function readPageContext(context) {
  const { accountId } = readUserContext(context);
  const content = context.extension && context.extension.content;
  if (!isPlainObject(content)) throw wrongContext();
  if (typeof content.id !== 'string' || !ID_RE.test(content.id)) throw wrongContext();
  return { accountId, pageId: content.id };
}

/**
 * @param {Object} context
 * @returns {{ accountId: string }}
 * @throws {AppError} WRONG_CONTEXT
 */
export function readUserContext(context) {
  if (!isPlainObject(context)) throw wrongContext();
  if (typeof context.accountId !== 'string' || context.accountId.length === 0) throw wrongContext();
  return { accountId: context.accountId };
}

/**
 * Turn what the user typed into a page id. The server does not check the host name:
 * the id is only used against this site, as the user (contract 8.4).
 * @param {any} input
 * @returns {{ ok: true, pageId: string } | { ok: false, reason: 'tiny-link'|'unrecognised' }}
 */
export function parsePageRef(input) {
  if (typeof input !== 'string') return { ok: false, reason: 'unrecognised' };
  const text = input.trim();
  if (ID_RE.test(text)) return { ok: true, pageId: text };
  let url;
  try {
    url = new URL(text);
  } catch {
    return { ok: false, reason: 'unrecognised' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { ok: false, reason: 'unrecognised' };
  if (/^\/wiki\/x\//.test(url.pathname)) return { ok: false, reason: 'tiny-link' };
  const fromQuery = url.searchParams.get('pageId');
  if (fromQuery !== null && ID_RE.test(fromQuery)) return { ok: true, pageId: fromQuery };
  const m = url.pathname.match(/\/pages\/(?:edit-v2\/)?([1-9][0-9]{0,18})(?:\/|$)/);
  if (m) return { ok: true, pageId: m[1] };
  return { ok: false, reason: 'unrecognised' };
}

/** Reject anything that is not a plain object with exactly the allowed keys. */
function checkShape(payload, allowed) {
  if (!isPlainObject(payload)) throw new AppError('VALIDATION', { field: 'payload' });
  for (const key of Object.keys(payload)) {
    if (!allowed.includes(key)) throw new AppError('VALIDATION', { field: key });
  }
  for (const key of allowed) {
    if (!(key in payload)) throw new AppError('VALIDATION', { field: key });
  }
}

function checkId(value, field) {
  if (typeof value !== 'string' || !ID_RE.test(value)) throw new AppError('VALIDATION', { field });
  return value;
}

function checkVersion(value, field) {
  if (!Number.isInteger(value) || value < 1 || value > MAX_VERSION) {
    throw new AppError('VALIDATION', { field });
  }
  return value;
}

/** @returns {{ pageRef: string }} */
export function validateListSections(payload) {
  checkShape(payload, ['pageRef']);
  const { pageRef } = payload;
  const trimmed = typeof pageRef === 'string' ? pageRef.trim() : '';
  if (trimmed.length < 1 || trimmed.length > 2000) throw new AppError('VALIDATION', { field: 'pageRef' });
  return { pageRef: trimmed };
}

/** @returns {{ pageId: string, pageVersion: number, sectionIndexes: number[] }} */
export function validateCreatePin(payload) {
  checkShape(payload, ['pageId', 'pageVersion', 'sectionIndexes']);
  const pageId = checkId(payload.pageId, 'pageId');
  const pageVersion = checkVersion(payload.pageVersion, 'pageVersion');
  const idx = payload.sectionIndexes;
  const bad =
    !Array.isArray(idx) ||
    idx.length < 1 ||
    idx.length > MAX_SECTIONS ||
    !idx.every((n) => Number.isInteger(n) && n >= 0) ||
    new Set(idx).size !== idx.length;
  if (bad) throw new AppError('VALIDATION', { field: 'sectionIndexes' });
  return { pageId, pageVersion, sectionIndexes: [...idx] };
}

/** @returns {{ seenVersion: number }} */
export function validateAcknowledge(payload) {
  checkShape(payload, ['seenVersion']);
  return { seenVersion: checkVersion(payload.seenVersion, 'seenVersion') };
}

/** @returns {{ step: string, overwrite: boolean }} */
export function validateSampleStep(payload) {
  checkShape(payload, ['step', 'overwrite']);
  if (typeof payload.step !== 'string' || !SAMPLE_STEPS.includes(payload.step)) {
    throw new AppError('VALIDATION', { field: 'step' });
  }
  if (typeof payload.overwrite !== 'boolean') throw new AppError('VALIDATION', { field: 'overwrite' });
  return { step: payload.step, overwrite: payload.overwrite };
}

/** For resolvers that take no payload: `{}` or undefined. */
export function validateEmpty(payload) {
  if (payload === undefined) return {};
  checkShape(payload, []);
  return {};
}
