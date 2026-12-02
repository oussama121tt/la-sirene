'use client';

import { DataError } from '../../../components/data-states';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <DataError reset={reset} />;
}
