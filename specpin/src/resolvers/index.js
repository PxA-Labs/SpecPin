import Resolver from '@forge/resolver';
import { runSpike } from '../spike';

const resolver = new Resolver();

// Temporary: the issue panel calls this to run the day-1 checks on demand.
resolver.define('runSpike', async () => {
  try {
    return await runSpike();
  } catch (error) {
    // Return the error as data so the panel can show it instead of failing silently.
    return { steps: [{ step: 'unexpected error', ok: false, error: String(error?.message ?? error) }] };
  }
});

export const handler = resolver.getDefinitions();
