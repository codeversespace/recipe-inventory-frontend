import { useState } from "react";
import {
  Alert, Box, Button, Card, CardContent, Chip, CircularProgress, Divider, Drawer,
  FormControl, InputLabel, MenuItem, Paper, Select, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Typography,
} from "@mui/material";
import { PageHeader, StatusChip, EmptyState, ErrorState, TableSkeleton, ConfirmDialog } from "../components/ui";
import type { StatusKind } from "../components/ui";
import { useAuth } from "../auth/AuthContext";
import { formatDate } from "../utils/formatDate";
import {
  NEXT_STATUSES, ORDER_STATUSES, errMsg, rupees, useOrderCancel, useOrderDispatch,
  useOrderStatus, useWebsiteOrders, type StorefrontOrder,
} from "../api/storefront";

const kind = (s: string): StatusKind =>
  s === "DELIVERED" || s === "CONFIRMED" ? "success"
  : s === "CANCELLED" || s === "RETURNED" ? "error"
  : s === "DISPATCHED" || s === "PACKED" ? "info" : "warning";

export const WebsiteOrders = () => {
  const { user } = useAuth();
  const canWrite = user?.role === "super_admin" || user?.role === "admin";
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [detail, setDetail] = useState<StorefrontOrder | null>(null);
  const [cancelAsk, setCancelAsk] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const { data: orders = [], isLoading, error: loadError, refetch } = useWebsiteOrders(status, q);
  const setStatusMut = useOrderStatus();
  const dispatchMut = useOrderDispatch();
  const cancelMut = useOrderCancel();
  const busy = setStatusMut.isPending || dispatchMut.isPending || cancelMut.isPending;

  const act = async (fn: () => Promise<any>, ok: string) => {
    setError(""); setMsg("");
    try { const r = await fn(); setMsg(ok); if (r?.data) setDetail(r.data); }
    catch (e: any) { setError(errMsg(e, "Action failed.")); }
  };

  const printAddress = (o: StorefrontOrder) => {
    const w = window.open("", "_blank", "width=500,height=600");
    if (!w) return;
    w.document.write(`<pre style="font:16px sans-serif">${o.name || ""}\n${o.address_line || ""}\n${o.landmark || ""}\n${o.city || ""}, ${o.state || ""} - ${o.pincode || ""}\nPhone: ${o.phone || ""}\nOrder: ${o.order_no}  ${o.payment_method}  ${rupees(o.total_paise)}</pre>`);
    w.document.close(); w.print();
  };

  const actions = (o: StorefrontOrder) => (
    <Stack direction="row" spacing={0.5} sx={{ flexWrap: "wrap" }}>
      <Button size="small" onClick={() => setDetail(o)}>View</Button>
      {canWrite && NEXT_STATUSES[o.status]?.filter((s) => s !== "CANCELLED").map((s) =>
        s === "DISPATCHED" ? (
          <Button key={s} size="small" variant="contained" disabled={busy}
            onClick={() => act(() => dispatchMut.mutateAsync(o.id), `${o.order_no} dispatched.`)}>Dispatch</Button>
        ) : (
          <Button key={s} size="small" variant="outlined" disabled={busy}
            onClick={() => act(() => setStatusMut.mutateAsync({ id: o.id, status: s }), `${o.order_no} → ${s}.`)}>{s}</Button>
        ))}
      {canWrite && NEXT_STATUSES[o.status]?.includes("CANCELLED") && (
        <Button size="small" color="error" disabled={busy}
          onClick={() => { setDetail(o); setCancelAsk(true); }}>Cancel</Button>
      )}
    </Stack>
  );

  return (
    <Box>
      <PageHeader title="Website Orders" subtitle="Sweetable storefront orders. Stock deducts on confirm; confirmed orders mirror into inventory Orders." />
      {!canWrite && <Alert severity="info" sx={{ mb: 2 }}>Read-only for your role. Status changes need admin.</Alert>}
      {msg && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMsg("")}>{msg}</Alert>}
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>{error}</Alert>}

      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mb: 2 }}>
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel>Status</InputLabel>
          <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <MenuItem value="">All statuses</MenuItem>
            {ORDER_STATUSES.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
          </Select>
        </FormControl>
        <TextField size="small" label="Search order no / phone" value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") setQ(search.trim()); }} sx={{ flexGrow: 1 }} />
        <Button variant="outlined" onClick={() => setQ(search.trim())}>Search</Button>
        <Button onClick={() => { setSearch(""); setQ(""); setStatus(""); }}>Clear</Button>
      </Stack>

      <Box sx={{ display: { xs: "none", md: "block" } }}>
        <TableContainer component={Paper} sx={{ overflowX: "auto" }}>
          <Table size="small" sx={{ minWidth: 860 }}>
            <TableHead><TableRow>
              {["Order", "Customer", "Items", "Total", "Payment", "Status", "Placed", "Actions"].map((h) =>
                <TableCell key={h} sx={{ fontWeight: 700 }}>{h}</TableCell>)}
            </TableRow></TableHead>
            <TableBody>
              {isLoading ? <TableSkeleton rows={5} colSpan={8} />
              : loadError ? <TableRow><TableCell colSpan={8} align="center"><ErrorState message={errMsg(loadError, "Could not load website orders. Is the Phase 3 backend deployed?")} onRetry={() => refetch()} /></TableCell></TableRow>
              : orders.length ? orders.map((o) => (
                <TableRow key={o.id} hover>
                  <TableCell sx={{ fontWeight: 600 }}>{o.order_no}</TableCell>
                  <TableCell>{o.name}<br /><Typography variant="caption" color="text.secondary">{o.phone} · {o.city}</Typography></TableCell>
                  <TableCell>{o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>{rupees(o.total_paise)}</TableCell>
                  <TableCell>{o.payment_method}<br /><Typography variant="caption" color="text.secondary">{o.payment_status}</Typography></TableCell>
                  <TableCell><StatusChip status={kind(o.status)} label={o.status} /></TableCell>
                  <TableCell>{o.placed_at ? formatDate(o.placed_at) : "—"}</TableCell>
                  <TableCell>{actions(o)}</TableCell>
                </TableRow>
              )) : <TableRow><TableCell colSpan={8}><EmptyState title="No website orders yet" /></TableCell></TableRow>}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>

      <Stack spacing={1.5} sx={{ display: { xs: "flex", md: "none" } }}>
        {isLoading ? <CircularProgress />
        : loadError ? <ErrorState message={errMsg(loadError, "Could not load website orders.")} onRetry={() => refetch()} />
        : orders.length ? orders.map((o) => (
          <Card key={o.id}><CardContent>
            <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
              <Typography sx={{ fontWeight: 700 }}>{o.order_no}</Typography>
              <StatusChip status={kind(o.status)} label={o.status} />
            </Stack>
            <Typography variant="body2">{o.name} · {o.phone}</Typography>
            <Typography variant="body2" color="text.secondary">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</Typography>
            <Typography sx={{ fontWeight: 700 }}>{rupees(o.total_paise)} · {o.payment_method} ({o.payment_status})</Typography>
            <Box sx={{ mt: 1 }}>{actions(o)}</Box>
          </CardContent></Card>
        )) : <EmptyState title="No website orders yet" />}
      </Stack>

      <Drawer anchor="right" open={!!detail} onClose={() => setDetail(null)}>
        {detail && (
          <Box sx={{ width: { xs: "92vw", sm: 420 }, p: 2.5 }}>
            <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>{detail.order_no}</Typography>
              <StatusChip status={kind(detail.status)} label={detail.status} />
            </Stack>
            <Typography variant="body2" color="text.secondary">
              {detail.payment_method} · {detail.payment_status}
              {detail.stock_deducted ? " · stock deducted" : ""}
              {detail.inventory_order_id ? ` · inventory order #${detail.inventory_order_id}` : ""}
            </Typography>
            <Divider sx={{ my: 2 }} />
            <Typography sx={{ fontWeight: 700 }}>{detail.name}</Typography>
            <Typography variant="body2">{detail.phone}{detail.email ? ` · ${detail.email}` : ""}</Typography>
            <Typography variant="body2">{detail.address_line}{detail.landmark ? `, ${detail.landmark}` : ""}</Typography>
            <Typography variant="body2">{detail.city}, {detail.state} - {detail.pincode}</Typography>
            {detail.notes && <Typography variant="body2" color="text.secondary">Note: {detail.notes}</Typography>}
            <Button size="small" variant="outlined" sx={{ mt: 1 }} onClick={() => printAddress(detail)}>Print address</Button>
            <Divider sx={{ my: 2 }} />
            {detail.items.map((i, idx) => (
              <Stack key={idx} direction="row" sx={{ justifyContent: "space-between" }}>
                <Typography variant="body2">{i.quantity}× {i.name} ({i.sku})</Typography>
                <Typography variant="body2">{rupees(i.line_total_paise)}</Typography>
              </Stack>
            ))}
            <Divider sx={{ my: 1.5 }} />
            {([["Subtotal", detail.subtotal_paise], ["Discount", -detail.discount_paise], ["Delivery", detail.delivery_paise], ["COD fee", detail.cod_fee_paise]] as [string, number][])
              .filter(([, v]) => v !== 0).map(([label, v]) => (
                <Stack key={label} direction="row" sx={{ justifyContent: "space-between" }}>
                  <Typography variant="body2" color="text.secondary">{label}{label === "Discount" && detail.coupon_code ? ` (${detail.coupon_code})` : ""}</Typography>
                  <Typography variant="body2">{rupees(v)}</Typography>
                </Stack>
              ))}
            <Stack direction="row" sx={{ justifyContent: "space-between", mt: 0.5 }}>
              <Typography sx={{ fontWeight: 700 }}>Total</Typography>
              <Typography sx={{ fontWeight: 700 }}>{rupees(detail.total_paise)}</Typography>
            </Stack>
            <Divider sx={{ my: 2 }} />
            <Typography variant="subtitle2" sx={{ mb: 1 }}>Move to</Typography>
            {actions(detail)}
            <Chip size="small" sx={{ mt: 2 }} label={`Placed ${detail.placed_at ? formatDate(detail.placed_at) : "—"}`} />
          </Box>
        )}
      </Drawer>

      <ConfirmDialog open={cancelAsk} title="Cancel this website order?"
        message={detail ? `${detail.order_no} will be cancelled and deducted stock restored.` : ""}
        onCancel={() => setCancelAsk(false)} danger confirmLabel="Cancel order"
        onConfirm={async () => { setCancelAsk(false); if (detail) await act(() => cancelMut.mutateAsync(detail.id), `${detail.order_no} cancelled.`); }} />
    </Box>
  );
};
