import { api } from '../api';
import type { ModerationReview, ReviewStatus } from '../../components/moderation/types';

const ROOT = '/api/admin/reviews';

export interface ModerationList {
  items: ModerationReview[];
  counts: Partial<Record<ReviewStatus, number>>;
}

export const moderationApi = {
  list: (status?: ReviewStatus) =>
    api<ModerationList>(`${ROOT}${status ? `?status=${status}` : ''}`),
  approve: (id: string) =>
    api<void>(`${ROOT}/${encodeURIComponent(id)}/approve`, { method: 'PATCH' }),
  reject: (id: string, reason: string) =>
    api<void>(`${ROOT}/${encodeURIComponent(id)}/reject`, {
      method: 'PATCH',
      body: { reason },
    }),
};
