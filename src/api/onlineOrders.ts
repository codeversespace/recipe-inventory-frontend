import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

export type OnlineEntry = {
  id: number; entry_date: string; channel: string; order_ref?: string | null;
  sku?: string | null; quantity: number; grams_per_order: number;
  settlement_per_order: number; cost_per_order: number; profit_per_order: number;
  profit_total: number; status: string; source?: string | null;
};
export type OnlineSummary = {
  goal: { target: number; start: string; end: string; days_elapsed: number; days_remaining: number;
    online_profit_cycle: number; online_orders_cycle: number; note: string };
  settled: { orders: number; settlement: number; cost: number; profit: number; kg: number };
  upcoming: { orders: number; settlement: number; cost: number; profit: number; kg: number };
  today: { date: string; orders: number; profit: number };
  by_channel: Record<string, { orders: number; profit: number; kg: number }>;
  by_day: { date: string; orders: number; profit: number }[];
};
export const useOnlineSummary = () =>
  useQuery<OnlineSummary, Error>({ queryKey: ["onlineSummary"],
    queryFn: async () => (await api.get("/online-orders/summary")).data });
export const useOnlineEntries = () =>
  useQuery<OnlineEntry[], Error>({ queryKey: ["onlineEntries"],
    queryFn: async () => (await api.get("/online-orders/entries", { params: { days: 31 } })).data });
export const useAddOnlineEntry = () => {
  const qc = useQueryClient();
  return useMutation({ mutationFn: async (body: any) => (await api.post("/online-orders/entries", body)).data,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["onlineSummary"] }); qc.invalidateQueries({ queryKey: ["onlineEntries"] }); } });
};
export const useDeleteOnlineEntry = () => {
  const qc = useQueryClient();
  return useMutation({ mutationFn: async (id: number) => (await api.delete(`/online-orders/entries/${id}`)).data,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["onlineSummary"] }); qc.invalidateQueries({ queryKey: ["onlineEntries"] }); } });
};
