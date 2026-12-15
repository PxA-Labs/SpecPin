// A link into Rovo chat. It is not a second action: the agent only reads what SpecPin stored.
// Stage-4 contract 11.6.

import React, { useEffect, useState } from 'react';
import { Stack, Text, Button } from '@forge/react';
import { rovo } from '@forge/bridge';
import { AGENT } from '../shared/view-model.js';

export function AgentButton() {
  const [enabled, setEnabled] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const on = await rovo.isEnabled();
        if (alive) setEnabled(on === true);
      } catch {
        // Rovo is not available here: show nothing.
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (!enabled) return null;

  async function open() {
    setFailed(false);
    try {
      await rovo.open({ type: 'forge', agentName: AGENT.name, agentKey: AGENT.key, prompt: AGENT.prompt });
    } catch {
      setFailed(true);
    }
  }

  return (
    <Stack space="space.050">
      <Button appearance="subtle" onClick={open}>
        Ask the SpecPin agent
      </Button>
      {failed && <Text>Open Rovo chat and choose the SpecPin agent.</Text>}
    </Stack>
  );
}
