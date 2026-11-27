export const STORES = ["Amazon", "Flipkart", "Croma", "Reliance", "Other"] as const;
export type Store = string;

export const FREQUENCIES = [1, 6, 12, 24] as const;
export type Frequency = (typeof FREQUENCIES)[number];

export const CHANNELS = ["telegram", "email", "discord"] as const;
export type Channel = (typeof CHANNELS)[number];

export type ProductStatus = "active" | "paused";
export type SourceCheckStatus = "pending" | "checking" | "updated" | "failed";
export type Plan = "free" | "premium";
export type Verdict = "Good Deal" | "Wait" | "Overpriced";
export type Confidence = "low" | "medium" | "high";

export interface Conditions {
  priceBelow?: number;
  discountAbove?: number;
  lowestEver: boolean;
}

export interface UserDTO {
  id: string;
  name: string;
  email: string;
  plan: Plan;
  telegramConnected: boolean;
  notificationPrefs: { telegram: boolean; email: boolean; discord: boolean };
  discordWebhookUrl: string;
  createdAt: string;
}

export interface SourceDTO {
  id: string;
  productId: string;
  store: Store;
  url: string;
  currentPrice: number | null;
  checkStatus: SourceCheckStatus;
  lastAttemptAt: string | null;
  lastCheckedAt: string | null;
  nextCheckAt: string | null;
  lastErrorCode: string | null;
  lastErrorMessage: string | null;
  lastErrorStatus: number | null;
}

export interface ProductDTO {
  id: string;
  name: string;
  brand: string;
  model: string;
  variant: string;
  gtin: string;
  mpn: string;
  imageUrl: string;
  category: string;
  targetPrice: number;
  checkFrequencyHours: Frequency;
  status: ProductStatus;
  currentPrice: number | null;
  lowestPrice: number | null;
  highestPrice: number | null;
  lastCheckedAt: string | null;
  nextCheckAt: string | null;
  alertChannels: Channel[];
  conditions: Conditions;
  lastAlertedPrice: number | null;
  createdAt: string;
  sources: SourceDTO[];
  /** Drop vs. previous distinct price, in percent (positive = price fell). */
  dropPercent: number;
  /** Last ~30 price points for sparklines. */
  sparkline: number[];
}

export interface PricePoint {
  price: number;
  checkedAt: string;
}

export interface AlertDTO {
  id: string;
  productId: string;
  productName: string;
  productImageUrl: string;
  oldPrice: number;
  newPrice: number;
  savings: number;
  dropPercent: number;
  channel: Channel;
  message: string;
  sentAt: string;
}

export interface DealStats {
  currentPrice: number;
  average30d: number;
  lowest: number;
  highest: number;
  discountVsAvgPercent: number;
  dropVsPreviousPercent: number;
  dataPoints: number;
}

export interface DealAnalysis {
  verdict: Verdict;
  explanation: string;
  confidence: Confidence;
  stats: DealStats;
  disclaimer: string;
}

export interface DashboardStats {
  productsTracked: number;
  activeProducts: number;
  pausedProducts: number;
  activeAlerts: number;
  totalPotentialSavings: number;
  dealsThisWeek: number;
  lastCheckedAt: string | null;
  nextCheckAt: string | null;
  stores: { store: string; count: number }[];
}

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
