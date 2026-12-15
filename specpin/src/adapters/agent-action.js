// The Rovo action behind the SpecPin agent (stage-4.md 9.3). Read-only.
// It builds no writer and calls nothing that saves. Reads run as the user, never as the app.
import { getAgentFacts, readAgentRequest, agentFailure } from '../core/agent-facts.js';
import { getPanelState } from '../core/pin-service.js';
import { createPinRepo } from '../core/pin-store.js';
import { createKvsStorage } from './kvs-storage.js';
import { confluenceAsUser } from './confluence-client.js';
import { jiraAsUser } from './jira-client.js';

/** An error name that is safe to log, or 'Error'. */
function safeName(error) {
  const name = error && error.name;
  return typeof name === 'string' && /^[A-Za-z0-9_]{1,40}$/.test(name) ? name : 'Error';
}

/**
 * Forge calls this when the Rovo agent uses the get-pin-status action.
 * @param {Object} payload The action inputs, and sometimes payload.context.
 * @param {Object} context Forge function context. context.principal.accountId is the user.
 * @returns {Promise<Object>} AgentFacts
 */
export async function agentPinStatus(payload, context) {
  try {
    const pinDeps = {
      pinRepo: createPinRepo(createKvsStorage()),
      confluence: confluenceAsUser(),
      jira: jiraAsUser(),
      clock: { now: () => new Date() },
    };
    // getPanelState does not read accountId. It is passed so the context has its usual shape.
    const accountId = context?.principal?.accountId ?? '';
    return await getAgentFacts(readAgentRequest(payload), {
      jira: pinDeps.jira,
      getPanelState: (issue) => getPanelState({ accountId, ...issue }, pinDeps),
    });
  } catch (error) {
    // The consent error is NOT re-thrown here: what Rovo does with it is not documented.
    // Never log the payload, the context or the result: they hold an account id and section names.
    console.error('[specpin] agent-action-error', JSON.stringify({ name: safeName(error) }));
    return agentFailure('unavailable');
  }
}
