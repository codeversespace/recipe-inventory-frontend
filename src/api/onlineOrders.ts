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

export type SettledBucket = { settlement: number; product_cost: number; packing_cost: number;
  profit: number; delivered: number; returns: number; kg: number; return_pct?: number;
  return_loss_extra?: number };
export type SettledSummary = { from: string; to: string; channel: string; totals: SettledBucket;
  by_channel: Record<string, SettledBucket>;
  by_month: ({ month: string } & SettledBucket)[];
  by_variant: Record<string, SettledBucket>; entries: number };
export type OnlineRates = { product_cost_per_kg: number; packing: Record<string, number>; return_packing_loss?: number; sku_settlements?: Record<string, number>; offer_deduct_pct?: number; meesho_settlement_250?: number };
export const useSettledSummary = (from: string, to: string, channel: string) =>
  useQuery<SettledSummary, Error>({ queryKey: ["settledSummary", from, to, channel],
    queryFn: async () => (await api.get("/online-orders/settled-summary",
      { params: { from, to, channel } })).data });
export const useOnlineRates = () =>
  useQuery<OnlineRates, Error>({ queryKey: ["onlineRates"],
    queryFn: async () => (await api.get("/online-orders/rates")).data });
export const useSaveOnlineRates = () => {
  const qc = useQueryClient();
  return useMutation({ mutationFn: async (body: OnlineRates) =>
      (await api.put("/online-orders/rates", body)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["onlineRates"] }) });
};

export type ReturnLossEntry = { id: number; entry_date: string; channel: string;
  variant_grams: number; qty: number; preset?: string | null; product_status: string;
  box_reuse: string; carton_reuse: string; loss_per_order: number;
  extra_loss_total: number; note?: string | null };
export const useReturnLoss = () =>
  useQuery<ReturnLossEntry[], Error>({ queryKey: ["returnLoss"],
    queryFn: async () => (await api.get("/online-orders/return-loss")).data });
export const useAddReturnLoss = () => {
  const qc = useQueryClient();
  return useMutation({ mutationFn: async (body: any) =>
      (await api.post("/online-orders/return-loss", body)).data,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["returnLoss"] });
      qc.invalidateQueries({ queryKey: ["settledSummary"] }); } });
};
export const useDeleteReturnLoss = () => {
  const qc = useQueryClient();
  return useMutation({ mutationFn: async (id: number) =>
      (await api.delete(`/online-orders/return-loss/${id}`)).data,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["returnLoss"] });
      qc.invalidateQueries({ queryKey: ["settledSummary"] }); } });
};

export type ReportPreview = { channel: string; date_from: string; date_to: string;
  rows: number; skipped: number; settlement: number; delivered: number;
  returns: number; replace_existing: number; saved_rows?: number };
const reportForm = (file: File) => { const fd = new FormData(); fd.append("file", file); return fd; };
export const useReportPreview = () =>
  useMutation<ReportPreview, Error, File>({ mutationFn: async (file) =>
    (await api.post("/online-orders/report-preview", reportForm(file),
      { headers: { "Content-Type": "multipart/form-data" } })).data });
export const useReportConfirm = () => {
  const qc = useQueryClient();
  return useMutation<ReportPreview, Error, File>({ mutationFn: async (file) =>
      (await api.post("/online-orders/report-confirm", reportForm(file),
        { headers: { "Content-Type": "multipart/form-data" } })).data,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["settledSummary"] }); qc.invalidateQueries({ queryKey: ["reportHistory"] }); qc.invalidateQueries({ queryKey: ["upcomingSummary"] }); } });
};

export type UpcomingSummary = {
  total: { orders: number; kg: number; cost: number; expected: number; profit: number };
  by_day: { date: string; orders: number; kg: number; cost: number;
            expected: number; profit: number; flipkart: number; meesho: number }[];
};
export const useUpcomingSummary = () =>
  useQuery<UpcomingSummary, Error>({ queryKey: ["upcomingSummary"],
    queryFn: async () => (await api.get("/online-orders/upcoming-summary")).data });
export type LabelsPreview = {
  dry_run: boolean; labels: number; would_add: number;
  skipped_duplicate: number; skipped_settled: number; unparsed: number;
  orders: { order_ref: string; channel: string; sku: string | null;
            grams: number; action: string }[];
};
export const useLabelsPreview = () =>
  useMutation<LabelsPreview, Error, File>({ mutationFn: async (file) => {
    const fd = new FormData();
    fd.append("file", file); fd.append("dry_run", "1");
    return (await api.post("/online-orders/labels-process", fd)).data;
  } });
export const useLabelsProcess = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ file, perSheet }: { file: File; perSheet: number }) => {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("per_sheet", String(perSheet));
      const res = await api.post("/online-orders/labels-process", fd,
        { responseType: "blob" });
      return { blob: res.data as Blob, headers: res.headers as Record<string, string> };
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["upcomingSummary"] });
      qc.invalidateQueries({ queryKey: ["onlineSummary"] }); },
  });
};
export const useLabelsUndo = () => {
  const qc = useQueryClient();
  return useMutation({ mutationFn: async (batch: string) =>
      (await api.delete(`/online-orders/labels-batch/${batch}`)).data,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["upcomingSummary"] });
      qc.invalidateQueries({ queryKey: ["onlineSummary"] }); } });
};

export type ReportHistoryItem = { key: string; channel: string;
  filename?: string | null; period_start: string; period_end: string;
  rows: number; delivered: number; returns: number; settlement: number;
  uploaded_at?: string | null };
export const useReportHistory = () =>
  useQuery<{ reports: ReportHistoryItem[] }, Error>({
    queryKey: ["reportHistory"],
    queryFn: async () => (await api.get("/online-orders/report-history")).data });
export const useReportRecords = (sel: ReportHistoryItem | null) =>
  useQuery<any, Error>({
    queryKey: ["reportRecords", sel?.key],
    enabled: !!sel,
    queryFn: async () => (await api.get("/online-orders/report-records", {
      params: { channel: sel!.channel, period_start: sel!.period_start,
                period_end: sel!.period_end } })).data });

export const useLabelsIngest = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (entries: any[]) =>
      (await api.post("/online-orders/ingest", { entries })).data,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["upcomingSummary"] });
      qc.invalidateQueries({ queryKey: ["onlineSummary"] }); },
  });
};
