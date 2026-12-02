export type ReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ModerationReview {
  id: string;
  productId: string;
  productName: string;
  authorName: string;
  /** Note de 1 à 5. */
  rating: number;
  title: string;
  text: string;
  createdAt: string;
  status: ReviewStatus;
  /** Réponse du conseiller après une publication. */
  reply?: string | null;
}
