// Pinned view: state banner, page, facts, one row per section, and the actions.
// Contract 16.2 steps 11 to 20.

import React, { useState } from 'react';
import {
  Stack,
  Inline,
  Text,
  Button,
  LoadingButton,
  ButtonGroup,
  SectionMessage,
  Lozenge,
  Link,
  User,
} from '@forge/react';
import { call } from '../shared/api.js';
import {
  errorText,
  lastErrorText,
  noteText,
  pageAccessText,
  stalenessText,
  stateBanner,
  verdictLozenge,
  visibleActions,
} from '../shared/view-model.js';
import { SampleGuide } from './SampleGuide.jsx';
import { AgentButton } from './AgentButton.jsx';

/** One section row: lozenge, label, and a quiet note for a rename or move. */
function SectionRow({ section, trust }) {
  const lozenge = verdictLozenge(section, trust);
  const note = noteText(section.note);
  return (
    <Stack space="space.025">
      <Inline space="space.100" alignBlock="center">
        <Lozenge appearance={lozenge.appearance} isBold={lozenge.isBold}>
          {lozenge.text}
        </Lozenge>
        <Text>{section.label}</Text>
      </Inline>
      {note && (
        <Text size="small">
          {note} (pinned as {section.pinnedLabel})
        </Text>
      )}
    </Stack>
  );
}

/** The line that says which page this is, or why its name is hidden. */
function PageLine({ page, isSample }) {
  if (page.access === 'ok') {
    return (
      <Inline space="space.100" alignBlock="center">
        {page.url ? (
          <Link href={page.url} openNewTab>
            {page.title}
          </Link>
        ) : (
          <Text>{page.title}</Text>
        )}
        {isSample && <Lozenge appearance="new">Sample</Lozenge>}
      </Inline>
    );
  }
  return (
    <Stack space="space.100">
      <Inline space="space.100" alignBlock="center">
        <Text>Confluence page {page.id}</Text>
        {isSample && <Lozenge appearance="new">Sample</Lozenge>}
      </Inline>
      <SectionMessage appearance="warning">
        <Text>{pageAccessText(page)}</Text>
      </SectionMessage>
    </Stack>
  );
}

/** Explain a failed action. SECTION_GONE also lists the missing sections. */
function ActionError({ error }) {
  const missing = error.code === 'SECTION_GONE' && error.details ? error.details.missing : null;
  return (
    <SectionMessage appearance="error">
      <Text>{errorText(error)}</Text>
      {Array.isArray(missing) &&
        missing.map((label) => <Text key={label}>Missing: {label}</Text>)}
      {error.code === 'SECTION_GONE' && (
        <Text>Use "Change page or sections" to choose again.</Text>
      )}
    </SectionMessage>
  );
}

/**
 * @param {Object} props
 * @param {Object} props.panel The PanelState. panel.pin is not null here.
 * @param {(state: Object) => void} props.onState Replace the whole panel state.
 * @param {() => void} props.onReload Load the panel again from the backend.
 * @param {() => void} props.onChangePage Open the pin form.
 */
export function PinnedView({ panel, onState, onReload, refreshing, onChangePage }) {
  const { pin, page, canEdit } = panel;
  const [busy, setBusy] = useState(null); // name of the running action, or null
  const [error, setError] = useState(null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const banner = stateBanner(pin, page, canEdit);
  const actions = visibleActions(panel);
  const staleness = stalenessText(page, pin);
  const failedCheck = lastErrorText(pin.lastError);

  /** Run one action. Success replaces the state; failure keeps it and shows the error. */
  async function run(name, payload) {
    setBusy(name);
    setError(null);
    const result = await call(name, payload);
    setBusy(null);
    if (result.ok) {
      setConfirmRemove(false);
      onState(result.data);
      return;
    }
    setError(result.error);
    // Someone else moved the state on: fetch the latest so the next click is informed.
    if (result.error.code === 'STALE_VIEW') onReload();
  }

  const loadingFor = (name) => busy === name;
  const disabled = busy !== null || Boolean(refreshing);

  return (
    <Stack space="space.150">
      <SectionMessage appearance={banner.appearance} title={banner.title}>
        <Text>{banner.text}</Text>
      </SectionMessage>
      <PageLine page={page} isSample={panel.sample !== null} />
      <Inline space="space.050" alignBlock="center" shouldWrap>
        <Text>Pinned at version {pin.pinnedVersion} by</Text>
        <User accountId={pin.pinnedBy} />
        <Text>. Last checked: version {pin.lastCheckedVersion}.</Text>
        {pin.changedInVersion != null && <Text> Changed in version {pin.changedInVersion}.</Text>}
      </Inline>
      {staleness && (
        <SectionMessage appearance="information">
          <Text>{staleness}</Text>
        </SectionMessage>
      )}
      {failedCheck && (
        <SectionMessage appearance="warning">
          <Text>{failedCheck}</Text>
        </SectionMessage>
      )}
      <Stack space="space.100">
        {pin.sections.map((section) => (
          <SectionRow key={section.pinId} section={section} trust={pin.trust} />
        ))}
      </Stack>
      {error && <ActionError error={error} />}
      <SampleGuide panel={panel} onState={onState} disabled={disabled} />
      <AgentButton />
      {confirmRemove ? (
        <Stack space="space.100">
          <SectionMessage appearance="warning">
            <Text>Remove this pin? SpecPin stops checking this issue and forgets the pinned version. The Confluence page is not changed.</Text>
          </SectionMessage>
          <ButtonGroup>
            <LoadingButton
              appearance="danger"
              isLoading={loadingFor('unpin')}
              isDisabled={disabled}
              onClick={() => run('unpin')}
            >
              Remove
            </LoadingButton>
            <Button appearance="subtle" isDisabled={disabled} onClick={() => setConfirmRemove(false)}>
              Cancel
            </Button>
          </ButtonGroup>
        </Stack>
      ) : (
        <ButtonGroup>
          {actions.acknowledge && (
            <LoadingButton
              isLoading={loadingFor('acknowledge')}
              isDisabled={disabled}
              onClick={() => run('acknowledge', { seenVersion: pin.lastCheckedVersion })}
            >
              Acknowledge
            </LoadingButton>
          )}
          {actions.repin && (
            <LoadingButton
              isLoading={loadingFor('repin')}
              isDisabled={disabled}
              onClick={() => run('repin')}
            >
              Re-pin to current version
            </LoadingButton>
          )}
          {actions.checkNow && (
            <LoadingButton
              isLoading={loadingFor('checkNow')}
              isDisabled={disabled}
              onClick={() => run('checkNow')}
            >
              Check now
            </LoadingButton>
          )}
          {actions.changePage && (
            <Button isDisabled={disabled} onClick={onChangePage}>
              Change page or sections
            </Button>
          )}
          {actions.remove && (
            <Button appearance="subtle" isDisabled={disabled} onClick={() => setConfirmRemove(true)}>
              Remove pin
            </Button>
          )}
          {actions.reload && (
            <Button isDisabled={disabled} onClick={onReload}>
              Reload
            </Button>
          )}
        </ButtonGroup>
      )}
    </Stack>
  );
}
