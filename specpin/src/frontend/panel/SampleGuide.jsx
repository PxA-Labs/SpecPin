// The sample walkthrough: three buttons that edit the sample page and check it. Stage-4 contract 11.5.

import React, { useState } from 'react';
import { Stack, Inline, Heading, Text, Button, LoadingButton, SectionMessage, Link } from '@forge/react';
import { call } from '../shared/api.js';
import { errorText, sampleGuide, sampleResultText } from '../shared/view-model.js';

/**
 * @param {Object} props
 * @param {Object} props.panel The PanelState. panel.sample is not null here.
 * @param {(state: Object) => void} props.onState Replace the whole panel state.
 * @param {boolean} props.disabled True while another action runs.
 */
export function SampleGuide({ panel, onState, disabled }) {
  const guide = sampleGuide(panel);
  const [running, setRunning] = useState(null); // step id, or null
  const [error, setError] = useState(null);
  const [failedStep, setFailedStep] = useState(null);

  if (!guide) return null;
  const result = sampleResultText(panel.sample.lastResult);
  const busy = running !== null || disabled;

  async function run(step, overwrite) {
    setRunning(step);
    setError(null);
    setFailedStep(null);
    const response = await call('sampleStep', { step, overwrite });
    setRunning(null);
    if (response.ok) {
      onState(response.data);
      return;
    }
    setError(response.error);
    setFailedStep(step);
  }

  const edited = error && error.code === 'SAMPLE_EDITED';

  return (
    <Stack space="space.100">
      <Heading size="small">Sample walkthrough</Heading>
      <Text>Each button edits the sample page for you, then checks it.</Text>
      {result && (
        <SectionMessage appearance={result.appearance}>
          <Text>{result.text}</Text>
        </SectionMessage>
      )}
      {guide.blockedText && <Text>{guide.blockedText}</Text>}
      {guide.canRun &&
        guide.steps.map((step) => (
          <Stack key={step.id} space="space.050">
            <LoadingButton isLoading={running === step.id} isDisabled={busy} onClick={() => run(step.id, false)}>
              {step.label}
            </LoadingButton>
            <Text>{step.expect}</Text>
          </Stack>
        ))}
      {edited && (
        <Stack space="space.100">
          <SectionMessage appearance="warning">
            <Text>{errorText(error)}</Text>
          </SectionMessage>
          <Inline space="space.100">
            <Button appearance="warning" isDisabled={busy} onClick={() => run(failedStep, true)}>
              Replace and continue
            </Button>
            <Button appearance="subtle" isDisabled={busy} onClick={() => setError(null)}>
              Cancel
            </Button>
          </Inline>
        </Stack>
      )}
      {error && !edited && (
        <SectionMessage appearance="error">
          <Text>{errorText(error)}</Text>
        </SectionMessage>
      )}
      {panel.page.url && (
        <Stack space="space.050">
          <Link href={panel.page.url} openNewTab>
            Open the sample page
          </Link>
          <Text>Or edit the page yourself. Publish the edit, come back and click Check now. Page events can take up to 3 minutes.</Text>
        </Stack>
      )}
      <Text size="small">
        These buttons replace the content of the sample page. SpecPin only edits sample pages that it created, and it never deletes a page.
      </Text>
    </Stack>
  );
}
