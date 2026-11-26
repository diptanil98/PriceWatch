"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, qs } from "@/lib/client/api";
import type {
  AlertDTO,
  DashboardStats,
  DealAnalysis,
  DealStats,
  Paginated,
  PricePoint,
  ProductDTO,
  SourceDTO,
  UserDTO,
} from "@/types";
import type { CreateProductInput } from "@/lib/validators/product";

export interface ProductListParams {
  q?: string;
  status?: string;
  store?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
}

export interface ProductDetail {
  product: ProductDTO;
  stats: DealStats | null;
  bestSourceId: string | null;
}

export interface HistoryResponse {
  range: string;
  targetPrice: number;
  points: PricePoint[];
}

export interface TelegramStatus {
  connected: boolean;
  pendingCode: string | null;
  expiresAt: string | null;
  botUsername: string;
}

export interface TelegramCode {
  code: string;
  expiresAt: string;
  deepLink: string;
  botUsername: string;
}

export interface MarketplaceDiscoveryResult {
  added: number;
  matchedProduct: string | null;
  stores: Array<{ store: string; price: number | null; url: string }>;
}

export const useMe = () =>
  useQuery({ queryKey: ["me"], queryFn: () => api<UserDTO>("/api/auth/me"), retry: false });

export const useDashboardStats = () =>
  useQuery({ queryKey: ["dashboard-stats"], queryFn: () => api<DashboardStats>("/api/dashboard/stats") });

export const useProducts = (params: ProductListParams) =>
  useQuery({
    queryKey: ["products", params],
    queryFn: () => api<Paginated<ProductDTO>>(`/api/products${qs({ ...params })}`),
    placeholderData: keepPreviousData,
  });

export const useProduct = (id: string) =>
  useQuery({ queryKey: ["product", id], queryFn: () => api<ProductDetail>(`/api/products/${id}`) });

export const useHistory = (id: string, range: string) =>
  useQuery({
    queryKey: ["history", id, range],
    queryFn: () => api<HistoryResponse>(`/api/products/${id}/history?range=${range}`),
    placeholderData: keepPreviousData,
  });

export const useAnalysis = (id: string) =>
  useQuery({
    queryKey: ["analysis", id],
    queryFn: () => api<DealAnalysis>(`/api/products/${id}/analysis`),
    retry: false,
  });

export const useAlerts = (params: Record<string, string | number | undefined>) =>
  useQuery({
    queryKey: ["alerts", params],
    queryFn: () => api<Paginated<AlertDTO>>(`/api/alerts${qs(params)}`),
    placeholderData: keepPreviousData,
  });

export const useTelegramStatus = () =>
  useQuery({
    queryKey: ["telegram-status"],
    queryFn: () => api<TelegramStatus>("/api/settings/telegram/status"),
    refetchInterval: (q) => (q.state.data?.pendingCode ? 4000 : false),
  });

function useInvalidate() {
  const qc = useQueryClient();
  return () => {
    for (const key of ["products", "product", "dashboard-stats", "history", "analysis", "alerts"]) {
      void qc.invalidateQueries({ queryKey: [key] });
    }
  };
}

export function useCreateProduct() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: CreateProductInput) =>
      api<ProductDTO>("/api/products", { method: "POST", json: input }),
    onSuccess: invalidate,
  });
}

export function useUpdateProduct(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: Record<string, unknown>) =>
      api<ProductDTO>(`/api/products/${id}`, { method: "PATCH", json: input }),
    onSuccess: invalidate,
  });
}

export function useDeleteProduct() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => api<{ success: boolean }>(`/api/products/${id}`, { method: "DELETE" }),
    onSuccess: invalidate,
  });
}

export function useToggleProduct() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: "pause" | "resume" }) =>
      api<{ status: string }>(`/api/products/${id}/${action}`, { method: "POST" }),
    onSuccess: invalidate,
  });
}

export function useCheckProductNow() {
  return useMutation({
    mutationFn: (id: string) =>
      api<{ status: "started"; productId: string }>(`/api/products/${id}/check-now`, { method: "POST" }),
  });
}

export function useAddSource(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (url: string) =>
      api<SourceDTO>(`/api/products/${id}/sources`, { method: "POST", json: { url } }),
    onSuccess: invalidate,
  });
}

export function useDiscoverSources() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) =>
      api<MarketplaceDiscoveryResult>(`/api/products/${id}/discover`, { method: "POST" }),
    onSuccess: invalidate,
  });
}

export function useRemoveSource(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (sourceId: string) =>
      api<{ success: boolean }>(`/api/products/${id}/sources/${sourceId}`, { method: "DELETE" }),
    onSuccess: invalidate,
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; email: string }) =>
      api<UserDTO>("/api/settings/profile", { method: "PATCH", json: input }),
    onSuccess: (u) => qc.setQueryData(["me"], u),
  });
}

export function useUpdateNotifications() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      telegram: boolean;
      email: boolean;
      discord: boolean;
      discordWebhookUrl?: string;
    }) => api<UserDTO>("/api/settings/notifications", { method: "PATCH", json: input }),
    onSuccess: (u) => qc.setQueryData(["me"], u),
  });
}

export function useGenerateTelegramCode() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<TelegramCode>("/api/settings/telegram/generate-code", { method: "POST" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["telegram-status"] }),
  });
}
