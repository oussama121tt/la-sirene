import type { ProductCardData } from '../catalogue/types';
import type { OrderStatus } from '../commande/types';

export type ChatRole = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
  /** Date ISO. */
  createdAt: string;
  status?: 'streaming' | 'done' | 'error';
  products?: ProductCardData[];
  order?: { number: string; status: OrderStatus; updatedAt: string } | null;
  feedback?: 'up' | 'down' | null;
}
