// The one place the front end talks to the backend (stage-3 contract 16.1).
// Every resolver answers { ok, data } or { ok: false, error } (contract 8.2).
// This wrapper makes a failed network call look the same, so screens handle one shape.

import { invoke } from '@forge/bridge';

/** Shown when the call itself fails (offline, timeout, platform error). */
const NETWORK_ERROR = {
  code: 'NETWORK',
  message: 'SpecPin could not reach its backend. Try again.',
};

/**
 * Call a resolver.
 * @param {string} name Resolver name from contract 8.1, for example 'getPanel'.
 * @param {Object} [payload] Sent as the request payload. Never put an issue id here:
 *   the backend takes the issue from the trusted context (contract 10.1).
 * @returns {Promise<{ ok: true, data: any } | { ok: false, error: { code: string, message: string, details?: Object } }>}
 */
export async function call(name, payload) {
  try {
    return await invoke(name, payload ?? {});
  } catch {
    // The error text is dropped on purpose: it could quote page or issue text.
    return { ok: false, error: NETWORK_ERROR };
  }
}
