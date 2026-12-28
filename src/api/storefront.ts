// Sweetable storefront admin API (Phase 3) — backend: /admin/storefront/*, /admin/reviews, /admin/media
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

export type StorefrontOrder = {
  id: number; order_no: string; status: string; payment_method: string; payment_status: string;
  subtotal_paise: number; discount_paise: number; delivery_paise: number; cod_fee_paise: number;
  total_paise: number; total_rupees: number; coupon_code?: string | null; placed_at?: string;
  name?: string; phone?: string; email?: string; address_line?: string; landmark?: string;
  city?: string; state?: string; pincode?: string; notes?: string;
  stock_deducted?: boolean; inventory_order_id?: number | null;
  items: { sku: string; name: string; grams: number; unit_price_paise: number; quantity: number; line_total_paise: number }[];
};
export type StorefrontPack = {
  id: number; sku: string; name_en: string; name_hi?: string; grams: number; pack_count: number;
  price_paise: number; price_rupees: number; mrp_paise?: number | null;
  stock_item_id?: number | null; stock_qty_per_pack?: number;
  sort_order: number; is_active: boolean;
};
export type Review = {
  id: number; source: string; stars: number; title?: string; body?: string;
  reviewer_name?: string; city?: string; photo_urls: string[]; verified_purchase: boolean;
  is_visible: boolean; reviewed_at?: string; fetched_at?: string;
};
export type MediaAsset = { slot: string; url: string; alt_en?: string; alt_hi?: string };

export const ORDER_STATUSES = ["PENDING_PAYMENT", "CONFIRMED", "PACKED", "DISPATCHED", "DELIVERED", "RETURNED", "REFUNDED", "CANCELLED"];
export const NEXT_STATUSES: Record<string, string[]> = {
  PENDING_PAYMENT: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PACKED", "CANCELLED"],
  PACKED: ["DISPATCHED", "CANCELLED"],
  DISPATCHED: ["DELIVERED", "RETURNED"],
  DELIVERED: ["RETURNED", "REFUNDED"],
  RETURNED: ["REFUNDED"],
  CANCELLED: [], REFUNDED: [],
};
export const rupees = (paise?: number | null) => `₹${((paise || 0) / 100).toLocaleString("en-IN")}`;
export const errMsg = (e: any, fallback: string) =>
  (typeof e?.response?.data?.detail === "string" ? e.response.data.detail : null) || e?.message || fallback;

export const useWebsiteOrders = (status: string, q: string) =>
  useQuery<StorefrontOrder[], Error>({
    queryKey: ["websiteOrders", status, q],
    queryFn: async () => (await api.get("/admin/storefront/orders", { params: { ...(status ? { status } : {}), ...(q ? { q } : {}) } })).data,
  });

export const useNewWebsiteOrderCount = (enabled: boolean) =>
  useQuery<number, Error>({
    queryKey: ["websiteOrders", "newCount"],
    queryFn: async () => {
      const [a, b] = await Promise.all([
        api.get("/admin/storefront/orders", { params: { status: "PENDING_PAYMENT" } }),
        api.get("/admin/storefront/orders", { params: { status: "CONFIRMED" } }),
      ]);
      return (a.data?.length || 0) + (b.data?.length || 0);
    },
    enabled, refetchInterval: 60000,
  });

const invalidateOrders = (qc: ReturnType<typeof useQueryClient>) =>
  qc.invalidateQueries({ queryKey: ["websiteOrders"] });

export const useOrderStatus = () => {
  const qc = useQueryClient();
  return useMutation<any, Error, { id: number; status: string }>({
    mutationFn: ({ id, status }) => api.put(`/admin/storefront/orders/${id}/status`, { status }),
    onSuccess: () => invalidateOrders(qc),
  });
};
export const useOrderDispatch = () => {
  const qc = useQueryClient();
  return useMutation<any, Error, number>({
    mutationFn: (id) => api.post(`/admin/storefront/orders/${id}/dispatch`),
    onSuccess: () => invalidateOrders(qc),
  });
};
export const useOrderCancel = () => {
  const qc = useQueryClient();
  return useMutation<any, Error, number>({
    mutationFn: (id) => api.post(`/admin/storefront/orders/${id}/cancel`),
    onSuccess: () => invalidateOrders(qc),
  });
};

export const useStorefrontPacks = () =>
  useQuery<StorefrontPack[], Error>({ queryKey: ["storefrontPacks"], queryFn: async () => (await api.get("/admin/storefront/packs")).data });
export const useUpdatePack = () => {
  const qc = useQueryClient();
  return useMutation<any, Error, { id: number; payload: Partial<StorefrontPack> }>({
    mutationFn: ({ id, payload }) => api.put(`/admin/storefront/packs/${id}`, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["storefrontPacks"] }),
  });
};

export const useStorefrontSettings = () =>
  useQuery<Record<string, any>, Error>({ queryKey: ["storefrontSettings"], queryFn: async () => (await api.get("/admin/storefront/settings")).data });
export const useUpdateSetting = () => {
  const qc = useQueryClient();
  return useMutation<any, Error, { key: string; value: any }>({
    mutationFn: ({ key, value }) => api.put(`/admin/storefront/settings/${key}`, { value }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["storefrontSettings"] }),
  });
};

export const useReviews = (visible: string) =>
  useQuery<Review[], Error>({
    queryKey: ["reviews", visible],
    queryFn: async () => (await api.get("/admin/reviews", { params: visible === "all" ? {} : { visible: visible === "visible" } })).data,
  });
export const useUpdateReview = () => {
  const qc = useQueryClient();
  return useMutation<any, Error, { id: number; payload: { is_visible?: boolean; title?: string; body?: string; stars?: number } }>({
    mutationFn: ({ id, payload }) => api.put(`/admin/reviews/${id}`, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["reviews"] }),
  });
};
export const useDeleteReview = () => {
  const qc = useQueryClient();
  return useMutation<any, Error, number>({
    mutationFn: (id) => api.delete(`/admin/reviews/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["reviews"] }),
  });
};
export const useFetchReviews = () =>
  useMutation<any, Error, void>({ mutationFn: () => api.post("/admin/reviews/fetch") });

export const useMedia = () =>
  useQuery<MediaAsset[], Error>({ queryKey: ["media"], queryFn: async () => (await api.get("/admin/media")).data });
export const useUpdateMedia = () => {
  const qc = useQueryClient();
  return useMutation<any, Error, { slot: string; url: string; alt_en?: string; alt_hi?: string }>({
    mutationFn: ({ slot, ...payload }) => api.put(`/admin/media/${slot}`, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["media"] }),
  });
};

// Customer coupons (Syed, 28 Dec 2026): coupon for one customer only.
export type CustomerCoupon = {
  id: number; code: string; email?: string; phone?: string;
  discount_type: string; discount_value: number; used_count: number;
  usage_limit?: number; is_active: boolean; source: string; note?: string;
  expires_at?: string; created_at?: string;
};
export const useCustomerCoupons = () => useQuery<CustomerCoupon[]>({
  queryKey: ["customer-coupons"],
  queryFn: async () => (await api.get("/admin/storefront/customer-coupons")).data,
});
export const useCreateCustomerCoupon = () => {
  const qc = useQueryClient();
  return useMutation<any, Error, any>({
    mutationFn: (payload) => api.post("/admin/storefront/customer-coupons", payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["customer-coupons"] }),
  });
};
