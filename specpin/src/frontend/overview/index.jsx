// Jira global page (stage-3 contract 16.4): every flagged issue the viewer may see.
// It shows no section names. Page titles come from Confluence as the viewer, so a page the
// viewer cannot see (or that Confluence does not return) shows "Page not available".

import React, { useCallback, useEffect, useState } from 'react';
import ForgeReconciler, {
  Stack,
  Heading,
  Text,
  DynamicTable,
  Lozenge,
  Link,
  SectionMessage,
  Spinner,
  EmptyState,
  Button,
  useProductContext,
} from '@forge/react';
import { call } from '../shared/api.js';
import { errorText, issueStateLozenge, issueUrl, pluralise } from '../shared/view-model.js';

const HEAD = {
  cells: [
    { key: 'issue', content: 'Issue' },
    { key: 'summary', content: 'Summary' },
    { key: 'state', content: 'State' },
    { key: 'page', content: 'Page' },
    { key: 'changed', content: 'Changed in version' },
    { key: 'checked', content: 'Last checked version' },
  ],
};

/** One DynamicTable row for a FlaggedList item. */
function toRow(item, siteUrl) {
  const lozenge = issueStateLozenge(item.state);
  return {
    key: item.issueId,
    cells: [
      {
        key: 'issue',
        content: (
          <Link href={issueUrl(siteUrl, item.issueKey)} openNewTab>
            {item.issueKey}
          </Link>
        ),
      },
      { key: 'summary', content: item.summary },
      {
        key: 'state',
        content: (
          <Lozenge appearance={lozenge.appearance} isBold={lozenge.isBold}>
            {lozenge.text}
          </Lozenge>
        ),
      },
      {
        key: 'page',
        content: item.pageTitle ? (
          item.pageUrl ? (
            <Link href={item.pageUrl} openNewTab>
              {item.pageTitle}
            </Link>
          ) : (
            item.pageTitle
          )
        ) : (
          'Page not available'
        ),
      },
      { key: 'changed', content: item.changedInVersion == null ? '' : String(item.changedInVersion) },
      { key: 'checked', content: String(item.lastCheckedVersion) },
    ],
  };
}

const App = () => {
  const context = useProductContext();
  const siteUrl = context ? context.siteUrl : undefined;
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [list, setList] = useState(null);

  const load = useCallback(async () => {
    setStatus('loading');
    const result = await call('listFlagged');
    if (result.ok) {
      setList(result.data);
      setStatus('ready');
    } else {
      setError(result.error);
      setStatus('error');
    }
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

  const notes = (
    <>
      {list.hidden > 0 && <Text>{pluralise(list.hidden, 'more issue')} that you cannot view.</Text>}
      {list.truncated && <Text>Only the first pins were scanned, so this list may be incomplete.</Text>}
      {!list.jiraAvailable && <Text>Jira could not be reached, so issues are not listed.</Text>}
    </>
  );

  if (list.items.length === 0 && list.jiraAvailable) {
    return (
      <Stack space="space.100">
        <EmptyState
          header="No flagged issues"
          description="Issues appear here when a pinned section of their page changes."
        />
        {notes}
      </Stack>
    );
  }

  return (
    <Stack space="space.150">
      <Heading size="medium">Flagged issues</Heading>
      <DynamicTable head={HEAD} rows={list.items.map((item) => toRow(item, siteUrl))} />
      {notes}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
