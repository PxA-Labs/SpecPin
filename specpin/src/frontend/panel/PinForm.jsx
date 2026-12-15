// Pin form: choose a Confluence page, load its sections, tick some, pin them.
// Contract 16.2 steps 4 to 10. All decisions come from shared/view-model.js.

import React, { useState } from 'react';
import {
  Stack,
  Heading,
  Text,
  Label,
  Textfield,
  HelperMessage,
  ErrorMessage,
  Button,
  LoadingButton,
  Checkbox,
  SectionMessage,
} from '@forge/react';
import { call } from '../shared/api.js';
import { PIN_INTRO, canOfferSample, errorText, isOtherSite, toggleIndex } from '../shared/view-model.js';
import { SampleOffer } from './SampleOffer.jsx';

/**
 * @param {Object} props
 * @param {Object} props.panel The PanelState (uses canEdit and limits).
 * @param {string|undefined} props.siteUrl From useProductContext(); undefined while loading.
 * @param {(state: Object) => void} props.onPinned Called with the PanelState after a pin.
 * @param {(() => void)|null} props.onCancel Shown only when the form was opened from a pin.
 */
export function PinForm({ panel, siteUrl, onPinned, onCancel }) {
  const max = panel.limits.maxSections;
  const [pageRef, setPageRef] = useState('');
  const [list, setList] = useState(null); // SectionList, once loaded
  const [selected, setSelected] = useState([]);
  const [loadError, setLoadError] = useState(null);
  const [pinError, setPinError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [pinning, setPinning] = useState(false);
  const [sampling, setSampling] = useState(false); // the sample button is running

  const otherSite = isOtherSite(pageRef, siteUrl);
  const canLoad = pageRef.trim().length > 0 && !otherSite;

  async function loadSections() {
    setLoading(true);
    setLoadError(null);
    setPinError(null);
    const result = await call('listSections', { pageRef });
    setLoading(false);
    if (!result.ok) {
      setLoadError(result.error);
      return;
    }
    setList(result.data);
    setSelected([]); // A fresh list means fresh indexes: start with nothing ticked.
  }

  async function pin() {
    setPinning(true);
    setPinError(null);
    const result = await call('createPin', {
      pageId: list.page.id,
      pageVersion: list.page.version,
      sectionIndexes: selected,
    });
    setPinning(false);
    if (!result.ok) {
      setPinError(result.error);
      return;
    }
    onPinned(result.data);
  }

  function toggle(index, checked) {
    // Ignore a click that would not change anything (for example ticking when full).
    if (checked === selected.includes(index)) return;
    setSelected(toggleIndex(selected, index, max).selected);
  }

  const full = selected.length >= max;
  const firstPin = panel.pin === null; // false when opened from "Change page or sections"

  // A viewer cannot pin: say so once and show nothing they cannot use.
  if (!panel.canEdit) {
    return (
      <Stack space="space.150">
        {firstPin && PIN_INTRO.map((line) => <Text key={line}>{line}</Text>)}
        <SectionMessage appearance="information">
          <Text>You need edit permission on this issue to pin it.</Text>
        </SectionMessage>
      </Stack>
    );
  }

  return (
    <Stack space="space.150">
      {firstPin && PIN_INTRO.map((line) => <Text key={line}>{line}</Text>)}
      {canOfferSample(panel) && <SampleOffer siteUrl={siteUrl} onPinned={onPinned} onBusy={setSampling} />}
      <Heading size="small">{firstPin ? 'Pin a page of your own' : 'Pin this issue to a Confluence page'}</Heading>
      <Stack space="space.050">
        <Label labelFor="specpin-page-ref">Confluence page</Label>
        <Textfield
          id="specpin-page-ref"
          placeholder="Paste the page address or id"
          value={pageRef}
          isDisabled={sampling}
          onChange={(event) => setPageRef(event.target.value)}
        />
        <HelperMessage>Regular pages only. Live docs are not supported.</HelperMessage>
        {otherSite && <ErrorMessage>That address is for another site.</ErrorMessage>}
      </Stack>
      <LoadingButton isLoading={loading} isDisabled={!canLoad || pinning || sampling} onClick={loadSections}>
        Load sections
      </LoadingButton>
      {loadError && <ErrorMessage>{errorText(loadError)}</ErrorMessage>}
      {list && (
        <Stack space="space.100">
          <Heading size="small">{list.page.title}</Heading>
          <Text>Version {list.page.version}</Text>
          {list.sections.length === 0 && <Text>This page has no sections to pin.</Text>}
          {list.sections.map((section) => (
            <Checkbox
              key={section.index}
              label={section.isEmpty ? `${section.label} (empty)` : section.label}
              isChecked={selected.includes(section.index)}
              isDisabled={full && !selected.includes(section.index)}
              onChange={(event) => toggle(section.index, event.target.checked)}
            />
          ))}
          <Text>
            {selected.length} of {max} selected
          </Text>
          {list.truncated && (
            <SectionMessage appearance="warning">
              <Text>Only the first 300 sections are shown.</Text>
            </SectionMessage>
          )}
          <LoadingButton
            appearance="primary"
            isLoading={pinning}
            isDisabled={selected.length === 0 || loading || sampling}
            onClick={pin}
          >
            {selected.length === 1 ? 'Pin 1 section' : `Pin ${selected.length} sections`}
          </LoadingButton>
          {pinError && (
            <Stack space="space.100">
              <ErrorMessage>{errorText(pinError)}</ErrorMessage>
              {pinError.code === 'PAGE_CHANGED' && (
                <Button onClick={loadSections}>Load sections again</Button>
              )}
            </Stack>
          )}
        </Stack>
      )}
      {onCancel && (
        <Button appearance="subtle" onClick={onCancel}>
          Cancel
        </Button>
      )}
    </Stack>
  );
}
