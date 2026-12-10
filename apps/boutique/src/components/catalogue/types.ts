export type ImageUrls = { "400": string; "800": string; "1600": string };
export type StockStatus = "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK" | "INCOMING" | "ON_ORDER";
export interface ProductImage { urls: ImageUrls; alt: string; width: number; height: number }
export interface ProductCardData {
  href: string;
  name: string;
  brand?: string | null;
  image?: ProductImage | null;
  price: string;            // prix minimum, chaîne à 3 décimales : "189.900"
  priceMax?: string | null; // prix maximum si les variantes ont des prix différents
  compareAtPrice?: string | null;
  stockStatus: StockStatus;
  // Présente seulement s'il existe au moins un avis publié.
  rating?: { average: number; count: number } | null;
}
