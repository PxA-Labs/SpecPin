// Confluence byline popup (stage-3 contract 16.3): Jira issues pinned to this page.
// The page id comes from the trusted context on the backend, so no payload is sent.

import React, { useCallback, useEffect, useState } from 'react';
import ForgeReconciler, {
  Stack,
  Inline,
  Heading,
  Text,
  Lozenge,
  Link,
  SectionMessage,
  Spinner,
  Button,
  useProductContext,
} from '@forge/react';
import { call } from '../shared/api.js';
import {
  errorText,
  flaggedSectionsText,
  issueStateLozenge,
  issueUrl,
  pluralise,
  summaryHeading,
} from '../shared/view-model.js';

function IssueRow({ issue, siteUrl }) {
  const lozenge = issueStateLozenge(issue.state);
  const flagged = issue.state === 'changed' ? flaggedSectionsText(issue.flaggedSections) : null;
  return (
    <Stack space="space.025">
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Link href={issueUrl(siteUrl, issue.issueKey)} openNewTab>
          {issue.issueKey}
        </Link>
        <Text>{issue.summary}</Text>
        <Lozenge appearance={lozenge.appearance} isBold={lozenge.isBold}>
          {lozenge.text}
        </Lozenge>
      </Inline>
      {flagged && <Text>{flagged}</Text>}
    </Stack>
  );
}

const App = () => {
  const context = useProductContext();
  const siteUrl = context ? context.siteUrl : undefined;
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [summary, setSummary] = useState(null);

  const load = useCallback(async () => {
    setStatus('loading');
    const result = await call('getPageSummary');
    if (result.ok) {
      setSummary(result.data);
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

  if (summary.pinned === 0) {
    return <Text>No Jira issue is pinned to this page.</Text>;
  }

  return (
    <Stack space="space.150">
      <Heading size="small">{summaryHeading(summary)}</Heading>
      {summary.issues.map((issue) => (
        <IssueRow key={issue.issueId} issue={issue} siteUrl={siteUrl} />
      ))}
      {summary.hidden > 0 && (
        <Text>{pluralise(summary.hidden, 'more issue')} that you cannot view.</Text>
      )}
      {!summary.jiraAvailable && (
        <SectionMessage appearance="information">
          <Text>Jira could not be reached, so issues are not listed.</Text>
        </SectionMessage>
      )}
      <Text size="small">Flags follow page updates by up to 3 minutes.</Text>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
