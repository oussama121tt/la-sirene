import { api } from './api';

export interface FailedJob {
  id: string;
  task: string | null;
  attempts: number | null;
  message: string;
  failedAt: string;
}

export interface FailedJobDetail extends FailedJob {
  /** Les clés de la charge de la tâche, jamais leurs valeurs. */
  dataKeys: string[];
}

const ROOT = '/api/admin/jobs/failed';

export const failedJobsApi = {
  list: () => api<{ items: FailedJob[] }>(ROOT),
  detail: (id: string) => api<FailedJobDetail>(`${ROOT}/${encodeURIComponent(id)}`),
  retry: (id: string) =>
    api(`${ROOT}/${encodeURIComponent(id)}/relancer`, { method: 'POST' }),
};
