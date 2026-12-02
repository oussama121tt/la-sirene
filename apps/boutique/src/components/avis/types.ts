export interface Review {
  id: string;
  authorName: string;
  /** Note de 1 à 5. */
  rating: number;
  title?: string | null;
  body: string;
  createdAt: string;
  verifiedPurchase: boolean;
}
