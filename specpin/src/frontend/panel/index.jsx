// Jira issue panel (stage-3 contract 16.2).
// This file only decides which screen to show: loading, error, pin form or pinned view.

import React, { useCallback, useEffect, useState } from 'react';
import ForgeReconciler, { Stack, Button, SectionMessage, Text, Spinner, useProductContext } from '@forge/react';
import { call } from '../shared/api.js';
import { errorText } from '../shared/view-model.js';
import { PinForm } from './PinForm.jsx';
import { PinnedView } from './PinnedView.jsx';

const App = () => {
  const context = useProductContext();
  const siteUrl = context ? context.siteUrl : undefined;
  const [status, setStatus] = useState('loading'); // 'loading' | 'error' | 'ready'
  const [error, setError] = useState(null);
  const [panel, setPanel] = useState(null);
  // True after "Change page or sections": show the form even though a pin exists.
  const [editing, setEditing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setStatus('loading');
    const result = await call('getPanel');
    if (result.ok) {
      setPanel(result.data);
      setStatus('ready');
    } else {
      setError(result.error);
      setStatus('error');
    }
  }, []);

  // Reload without the spinner: the pinned view stays mounted and keeps its messages.
  // On failure nothing changes.
  const refresh = useCallback(async () => {
    setRefreshing(true);
    const result = await call('getPanel');
    if (result.ok) setPanel(result.data);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (status === 'loading') return <Spinner label="Loading SpecPin" />;

  if (status === 'error') {
    return (
      <Stack space="space.100">
        <SectionMessage appearance="error">
          <Text>{errorText(error)}</Text>
        </SectionMessage>
        <Button onClick={load}>Try again</Button>
      </Stack>
    );
  }

  const showForm = panel.pin === null || editing;
  if (showForm) {
    return (
      <PinForm
        panel={panel}
        siteUrl={siteUrl}
        onCancel={panel.pin ? () => setEditing(false) : null}
        onPinned={(state) => {
          setPanel(state);
          setEditing(false);
        }}
      />
    );
  }

  return (
    <PinnedView
      panel={panel}
      onState={setPanel}
      onReload={refresh}
      refreshing={refreshing}
      onChangePage={() => setEditing(true)}
    />
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
