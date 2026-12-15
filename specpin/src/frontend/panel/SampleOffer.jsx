// The "Try it with a sample page" offer in the empty panel. Stage-4 contract 11.3.

import React, { useState } from 'react';
import { Stack, Heading, Text, LoadingButton, ErrorMessage, Link } from '@forge/react';
import { call } from '../shared/api.js';
import { errorText } from '../shared/view-model.js';

/**
 * @param {Object} props
 * @param {string|undefined} props.siteUrl From useProductContext().
 * @param {(state: Object) => void} props.onPinned Called with the PanelState after the sample is made.
 * @param {(busy: boolean) => void} props.onBusy Tells the pin form to disable itself while this runs.
 */
export function SampleOffer({ siteUrl, onPinned, onBusy }) {
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);

  async function create() {
    setRunning(true);
    onBusy(true);
    setError(null);
    const result = await call('createSample', {});
    setRunning(false);
    onBusy(false);
    if (result.ok) {
      onPinned(result.data);
      return;
    }
    setError(result.error);
  }

  const noConfluence = error && (error.code === 'SAMPLE_NO_SPACE' || error.code === 'SAMPLE_NO_CONFLUENCE');

  return (
    <Stack space="space.100">
      <Heading size="small">New to SpecPin?</Heading>
      <Text>
        Creates one page, 'SpecPin sample: Checkout specification', in your personal space or in the first space where you can add pages. Then pins this issue to two of its sections.
      </Text>
      <LoadingButton appearance="primary" isLoading={running} onClick={create}>
        Try it with a sample page
      </LoadingButton>
      {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
      {noConfluence && siteUrl && (
        <Link href={`${siteUrl.replace(/\/+$/, '')}/wiki`} openNewTab>
          Open Confluence
        </Link>
      )}
    </Stack>
  );
}
