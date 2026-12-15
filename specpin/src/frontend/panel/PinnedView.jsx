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
  stalenessText,
  stateBanner,
  verdictLozenge,
} from '../shared/view-model.js';

/** One section row: lozenge, label, and a quiet note for a rename or move. */
function SectionRow({ section }) {
  const lozenge = verdictLozenge(section);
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
function PageLine({ page }) {
  if (page.access === 'ok') {
    return page.url ? (
      <Link href={page.url} openNewTab>
        {page.title}
      </Link>
    ) : (
      <Text>{page.title}</Text>
    );
  }
  return (
    <Stack space="space.100">
      <Text>Confluence page {page.id}</Text>
      <SectionMessage appearance="warning">
        <Text>The page was not found, or you cannot view it, so section names are hidden.</Text>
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
export function PinnedView({ panel, onState, onReload, onChangePage }) {
  const { pin, page, canEdit } = panel;
  const [busy, setBusy] = useState(null); // name of the running action, or null
  const [error, setError] = useState(null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const banner = stateBanner(pin, page);
  const staleness = stalenessText(page, pin);
  const failedCheck = lastErrorText(pin.lastError);
  const pageOk = page.access === 'ok';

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
  const disabled = busy !== null;

  return (
    <Stack space="space.150">
      <SectionMessage appearance={banner.appearance} title={banner.title}>
        <Text>{banner.text}</Text>
      </SectionMessage>
      <PageLine page={page} />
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
      {pin.needsRepin && (
        <SectionMessage appearance="warning">
          <Text>SpecPin's comparison rules were updated. Re-pin to keep watching.</Text>
        </SectionMessage>
      )}
      <Stack space="space.100">
        {pin.sections.map((section) => (
          <SectionRow key={section.pinId} section={section} />
        ))}
      </Stack>
      {error && <ActionError error={error} />}
      {confirmRemove ? (
        <Stack space="space.100">
          <SectionMessage appearance="warning">
            <Text>Remove this pin? The baseline is deleted.</Text>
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
          {pin.state === 'changed' && canEdit && pageOk && (
            <LoadingButton
              isLoading={loadingFor('acknowledge')}
              isDisabled={disabled}
              onClick={() => run('acknowledge', { seenVersion: pin.lastCheckedVersion })}
            >
              Acknowledge
            </LoadingButton>
          )}
          {canEdit && pageOk && (
            <LoadingButton
              isLoading={loadingFor('repin')}
              isDisabled={disabled}
              onClick={() => run('repin')}
            >
              Re-pin to current version
            </LoadingButton>
          )}
          {pageOk && (
            <LoadingButton
              isLoading={loadingFor('checkNow')}
              isDisabled={disabled}
              onClick={() => run('checkNow')}
            >
              Check now
            </LoadingButton>
          )}
          {canEdit && (
            <Button isDisabled={disabled} onClick={onChangePage}>
              Change page or sections
            </Button>
          )}
          {canEdit && (
            <Button appearance="subtle" isDisabled={disabled} onClick={() => setConfirmRemove(true)}>
              Remove pin
            </Button>
          )}
        </ButtonGroup>
      )}
    </Stack>
  );
}
