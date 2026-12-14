import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Text, CodeBlock, Spinner } from '@forge/react';
import { invoke } from '@forge/bridge';

// Temporary panel for the day-1 technical checks.
// It asks the backend to run the checks and prints the report as JSON.
const App = () => {
  const [report, setReport] = useState(null);

  useEffect(() => {
    invoke('runSpike').then(setReport);
  }, []);

  if (!report) {
    return <Spinner label="Running SpecPin checks" />;
  }

  return (
    <>
      <Text>SpecPin day-1 checks (temporary)</Text>
      <CodeBlock language="json" text={JSON.stringify(report, null, 2)} />
    </>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
