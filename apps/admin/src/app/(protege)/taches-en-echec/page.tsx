import type { Metadata } from 'next';
import { FailedJobsList } from '../../../components/failed-jobs-list';

export const metadata: Metadata = { title: 'Tâches en échec' };

export default function FailedJobsPage() {
  return <FailedJobsList />;
}
