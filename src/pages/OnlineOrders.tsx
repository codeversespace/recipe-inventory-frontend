import { useEffect, useState } from "react";
import {
  Alert, Box, Button, Card, CardContent, Chip, CircularProgress, MenuItem, Paper,
  Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, Typography,
} from "@mui/material";
import { PageHeader } from "../components/ui";
import { useAuth } from "../auth/AuthContext";
import {
  useAddReturnLoss, useDeleteReturnLoss, useOnlineRates, useOnlineSummary,
  useReportConfirm, useReportPreview, useReturnLoss, useSaveOnlineRates,
  useSettledSummary, useUpcomingSummary, useLabelsUndo, useLabelsIngest, useReportHistory, useReportRecords,
} from "../api/onlineOrders";
import { parseLabelPdf, buildLabelSheet } from "../utils/labelPrepare";

const inr = (n?: number) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
const VARIANT_LABEL: Record<string, string> = {
  "250": "250g", "350": "350g", "500": "2×250g", "700": "2×350g",
  "0": "Ads / service fees (deducted from settlement)",
};
const RL_PRESETS = [
  { key: "default", label: "All good (default)", product: "full", box: "yes", carton: "partial" },
  { key: "poora_kharab", label: "Full package damaged, nothing reusable", product: "missing", box: "no", carton: "no" },
  { key: "product_missing", label: "Product missing, box/carton received", product: "missing", box: "yes", carton: "yes" },
  { key: "aadha", label: "Product half received, box/carton received", product: "half", box: "yes", carton: "partial" },
  { key: "carton_nahi", label: "Carton missing", product: "full", box: "yes", carton: "no" },
];
const PRESETS = [
  { label: "Aug–Dec 2026", from: "2026-08-01", to: "2026-12-31" },
  { label: "Full year 2026", from: "2026-01-01", to: "2026-12-31" },
  { label: "December 2026", from: "2026-12-01", to: "2026-12-31" },
  { label: "November 2026", from: "2026-11-01", to: "2026-11-30" },
];

export const OnlineOrders = () => {
  const { user } = useAuth();
  const canWrite = user?.role === "super_admin" || user?.role === "admin";
  const [from, setFrom] = useState("2026-08-01");
  const [to, setTo] = useState("2026-12-31");
  const [channel, setChannel] = useState("all");
  const [msg, setMsg] = useState("");
  const { data, isLoading, error } = useSettledSummary(from, to, channel);
  const { data: oldSummary } = useOnlineSummary();
  const { data: rates } = useOnlineRates();
  const saveRates = useSaveOnlineRates();
  const { data: returnLoss } = useReturnLoss();
  const addReturnLoss = useAddReturnLoss();
  const deleteReturnLoss = useDeleteReturnLoss();
  const [rlDate, setRlDate] = useState(new Date().toISOString().slice(0, 10));
  const [rlChannel, setRlChannel] = useState("flipkart");
  const [rlVariant, setRlVariant] = useState(250);
  const [rlQty, setRlQty] = useState("1");
  const [rlPreset, setRlPreset] = useState("poora_kharab");
  const [rlProduct, setRlProduct] = useState("missing");
  const [rlBox, setRlBox] = useState("no");
  const [rlCarton, setRlCarton] = useState("no");
  const reportPreview = useReportPreview();
  const { data: upcoming } = useUpcomingSummary();
  const labelsIngest = useLabelsIngest();
  const labelsUndo = useLabelsUndo();
  const [labelBusy, setLabelBusy] = useState("");
  const [labelPreview, setLabelPreview] = useState<any>(null);
  const [lastBatch, setLastBatchState] = useState(
    () => localStorage.getItem("lastLabelBatch") || "");
  const setLastBatch = (b: string) => {
    setLastBatchState(b);
    if (b) localStorage.setItem("lastLabelBatch", b);
    else localStorage.removeItem("lastLabelBatch");
  };
  const [labelFile, setLabelFile] = useState<File | null>(null);
  const [perSheet, setPerSheet] = useState(4);
  const reportConfirm = useReportConfirm();
  const { data: reportHistory } = useReportHistory();
  const [selReport, setSelReport] = useState<any>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [openSection, setOpenSection] = useState<string>("");
  const { data: reportRecords } = useReportRecords(selReport);
  const [reportFile, setReportFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<any>(null);
  const [costKg, setCostKg] = useState("");
  const [packing, setPacking] = useState<Record<string, string>>({});
  const [skuSettle, setSkuSettle] = useState<Record<string, string>>({});
  const [offerPct, setOfferPct] = useState("0");
  const [meeshoSettle, setMeeshoSettle] = useState("185");
  useEffect(() => {
    if (rates) {
      setCostKg(String(rates.product_cost_per_kg));
      setPacking(Object.fromEntries(Object.entries(rates.packing).map(([k, v]) => [k, String(v)])));
      setSkuSettle(Object.fromEntries(Object.entries(rates.sku_settlements || {}).map(([k, v]) => [k, String(v)])));
      setOfferPct(String(rates.offer_deduct_pct ?? 0));
      setMeeshoSettle(String(rates.meesho_settlement_250 ?? 185));
    }
  }, [rates]);
  const rlDefault = rates?.return_packing_loss ?? 6.4;
  const rlProductFull = rlVariant * (rates?.product_cost_per_kg ?? 450) / 1000;
  const rlLossPerOrder = Math.round((
    (rlProduct === "missing" ? rlProductFull : rlProduct === "half" ? rlProductFull / 2 : 0)
    + (rlBox === "yes" ? 0 : rlVariant >= 500 ? 30 : 15)
    + (rlCarton === "yes" ? 0 : rlCarton === "partial" ? 2.4 : 8) + 3 + 1) * 100) / 100;
  const rlExtraTotal = Math.round(Math.max(rlLossPerOrder - rlDefault, 0) * (Number(rlQty) || 0) * 100) / 100;
  const t = data?.totals;
  const g = oldSummary?.goal;
  return (
    <Box>
      <PageHeader title="Online Orders — Settled Profit"
        subtitle="Settled accounts only: Flipkart and Meesho in one place. Select a period to view profit, product sold and returns." />
      {msg && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMsg("")}>{msg}</Alert>}
      {g && <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Goal ₹1,00,000 · Cycle {g.start} to {g.end} · {g.days_elapsed} days elapsed, {g.days_remaining} days remaining
      </Typography>}
      <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1, mb: 2 }}>
        {[
          ["Settled profit (selected period)", t ? inr(t.profit) : "—"],
          ["Upcoming expected profit", upcoming ? inr(upcoming.total.profit) : "—"],
          ["Upcoming expected payment", upcoming ? inr(upcoming.total.expected) : "—"],
          ["Goal", "₹1,00,000 / month"],
        ].map(([label, value]) => (
          <Box key={label} sx={{ border: "1px solid", borderColor: "divider",
            borderRadius: 2, px: 1.5, py: 0.75, minWidth: 150, flex: 1 }}>
            <Typography variant="caption" color="text.secondary">{label}</Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
              {value}
            </Typography>
          </Box>
        ))}
      </Stack>
      <Paper sx={{ p: 2, mb: 2 }}>
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
            {PRESETS.map((p) => (
              <Chip key={p.label} label={p.label} clickable
                color={from === p.from && to === p.to ? "primary" : "default"}
                onClick={() => { setFrom(p.from); setTo(p.to); }} />
            ))}
          </Stack>
          <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.2fr", gap: 1 }}>
            <TextField label="From" type="date" size="small" value={from}
              onChange={(e) => setFrom(e.target.value)} />
            <TextField label="To" type="date" size="small" value={to}
              onChange={(e) => setTo(e.target.value)} />
            <TextField label="Channel" select size="small" value={channel}
              onChange={(e) => setChannel(e.target.value)}>
              <MenuItem value="all">All channels</MenuItem>
              <MenuItem value="flipkart">Flipkart</MenuItem>
              <MenuItem value="meesho">Meesho</MenuItem>
            </TextField>
          </Box>
        </Stack>
      </Paper>
      {isLoading && <Box sx={{ display: "grid", placeItems: "center", minHeight: 200 }}><CircularProgress /></Box>}
      {error && <Alert severity="error">Could not load settled data. Please try again.</Alert>}
      {t && (<>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ mb: 2 }}>
          <Card sx={{ flex: 1 }}><CardContent>
            <Typography variant="overline">Settlement (received in bank)</Typography>
            <Typography variant="h4">{inr(t.settlement)}</Typography>
            <Typography color="text.secondary">Product cost {inr(t.product_cost)} · Packing {inr(t.packing_cost)}</Typography>
          </CardContent></Card>
          <Card sx={{ flex: 1 }}><CardContent>
            <Typography variant="overline">Profit (settled)</Typography>
            <Typography variant="h4" color={t.profit >= 0 ? "success.main" : "error.main"}>{inr(t.profit)}</Typography>
            <Typography color="text.secondary">Settlement − product − packing{(t.return_loss_extra || 0) > 0 ? ` − return extra loss ${inr(t.return_loss_extra)}` : ""}</Typography>
          </CardContent></Card>
          <Card sx={{ flex: 1 }}><CardContent>
            <Typography variant="overline">Product sold</Typography>
            <Typography variant="h4">{t.delivered.toLocaleString("en-IN")} orders</Typography>
            <Typography color="text.secondary">{t.kg} kg delivered</Typography>
          </CardContent></Card>
          <Card sx={{ flex: 1 }}><CardContent>
            <Typography variant="overline">Returns</Typography>
            <Typography variant="h4">{t.returns.toLocaleString("en-IN")}</Typography>
            <Typography color="text.secondary">{t.return_pct}% of dispatched</Typography>
          </CardContent></Card>
        </Stack>
        {channel === "all" && data && (
          <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ mb: 2 }}>
            {(Object.entries(data.by_channel) as [string, any][]).map(([c, b]) => (
              <Card key={c} sx={{ flex: 1 }}><CardContent>
                <Chip label={c.toUpperCase()} size="small" sx={{ mb: 1,
                  bgcolor: c === "flipkart" ? "#2874F0" : "#F43397",
                  color: "#fff", fontWeight: 700 }} />
                <Typography variant="h6">{inr(b.settlement)} settlement · profit {inr(b.profit)}</Typography>
                <Typography color="text.secondary">{b.delivered} delivered · {b.kg} kg · {b.returns} returns</Typography>
              </CardContent></Card>
            ))}
          </Stack>
        )}
        <Paper sx={{ p: 2, mb: 2 }}>
          <Typography variant="h6" sx={{ mb: 1 }}>Month-wise profit</Typography>
          {data && data.by_month.length > 0 && (
            <Box sx={{ mb: 2 }}>
              {data.by_month.map((m) => {
                const max = Math.max(...data.by_month.map((x) => Math.abs(x.profit)), 1);
                const pct = Math.round(Math.abs(m.profit) / max * 100);
                return (
                  <Stack key={m.month} direction="row" spacing={1}
                    sx={{ alignItems: "center", mb: 0.5 }}>
                    <Typography variant="body2" sx={{ width: 76 }}>{m.month}</Typography>
                    <Box sx={{ flex: 1, bgcolor: "action.hover", borderRadius: 1, height: 16 }}>
                      <Box sx={{ width: `${pct}%`, height: 16, borderRadius: 1,
                        bgcolor: m.profit >= 0 ? "success.main" : "error.main" }} />
                    </Box>
                    <Typography variant="body2" sx={{ width: 96, textAlign: "right",
                      fontWeight: 600 }}>{inr(m.profit)}</Typography>
                  </Stack>
                );
              })}
            </Box>
          )}
          <TableContainer><Table size="small">
            <TableHead><TableRow>
              <TableCell>Month</TableCell><TableCell align="right">Settlement</TableCell>
              <TableCell align="right">Profit</TableCell><TableCell align="right">Delivered</TableCell>
              <TableCell align="right">Kg</TableCell><TableCell align="right">Returns</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {data?.by_month.map((m) => (
                <TableRow key={m.month}>
                  <TableCell>{m.month}</TableCell>
                  <TableCell align="right">{inr(m.settlement)}</TableCell>
                  <TableCell align="right">{inr(m.profit)}</TableCell>
                  <TableCell align="right">{m.delivered}</TableCell>
                  <TableCell align="right">{m.kg}</TableCell>
                  <TableCell align="right">{m.returns}</TableCell>
                </TableRow>
              ))}
              {data?.by_month.length === 0 && (
                <TableRow><TableCell colSpan={6}>No settled entries in this period.</TableCell></TableRow>
              )}
            </TableBody>
          </Table></TableContainer>
        </Paper>
        <Paper sx={{ p: 2, mb: 2 }}>
          <Typography variant="h6" sx={{ mb: 1 }}>Variant-wise</Typography>
          <TableContainer><Table size="small">
            <TableHead><TableRow>
              <TableCell>Variant</TableCell><TableCell align="right">Settlement</TableCell>
              <TableCell align="right">Profit</TableCell><TableCell align="right">Delivered</TableCell>
              <TableCell align="right">Returns</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {(Object.entries(data?.by_variant || {}) as [string, any][]).map(([v, b]) => (
                <TableRow key={v}>
                  <TableCell>{VARIANT_LABEL[v] || `${v}g`}</TableCell>
                  <TableCell align="right">{inr(b.settlement)}</TableCell>
                  <TableCell align="right">{inr(b.profit)}</TableCell>
                  <TableCell align="right">{b.delivered}</TableCell>
                  <TableCell align="right">
                    {b.returns}
                    {b.delivered + b.returns > 0 &&
                      b.returns / (b.delivered + b.returns) * 100 > 15 && (
                      <Chip label={`${Math.round(b.returns / (b.delivered + b.returns) * 100)}% returns`}
                        size="small" color="error" sx={{ ml: 1 }} />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table></TableContainer>
        </Paper>
      </>)}

      {canWrite && (
      <Paper sx={{ p: 2, mb: 2 }}>
        <Typography variant="h6" sx={{ mb: 1 }}>Report Upload (Flipkart / Meesho)</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Upload the Flipkart Settled Transactions report (XLSX) or the Meesho
          Previous Payment report (ZIP/XLSX). Data is saved by payment date, so any
          date range works exactly. You will see a preview first; on confirm, older
          overlapping entries for that channel are replaced, so nothing is double-counted.
        </Typography>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ mb: 2, alignItems: "center" }}>
          <Button variant="outlined" component="label">
            {reportFile ? reportFile.name : "Choose report file"}
            <input type="file" hidden accept=".xlsx,.xlsm,.zip"
              onChange={(e) => { setReportFile(e.target.files?.[0] || null); setPreview(null); }} />
          </Button>
          <Button variant="contained" disabled={!reportFile || reportPreview.isPending}
            onClick={() => reportFile && reportPreview.mutate(reportFile, {
              onSuccess: (d) => setPreview(d),
              onError: (e: any) => setMsg(e?.response?.data?.detail || "Could not read this report — please upload the correct report file."),
            })}>
            {reportPreview.isPending ? "Reading…" : "Preview"}
          </Button>
        </Stack>
        {preview && (
          <Alert severity="info" sx={{ mb: 2 }}>
            <b>{preview.channel === "flipkart" ? "Flipkart" : "Meesho"}</b> report:{" "}
            {preview.date_from} to {preview.date_to} · Settlement {inr(preview.settlement)} ·{" "}
            Delivered {preview.delivered} · Returns {preview.returns} ·{" "}
            {preview.rows} date-wise rows
            {preview.skipped ? ` · ${preview.skipped} rows skipped (unknown SKU/date)` : ""}.
            On confirm, {preview.replace_existing} older overlapping entries
            will be replaced.
            <Stack direction="row" spacing={2} sx={{ mt: 2 }}>
              <Button variant="contained" color="success" disabled={reportConfirm.isPending}
                onClick={() => reportFile && reportConfirm.mutate(reportFile, {
                  onSuccess: (d) => { setPreview(null); setReportFile(null);
                    setMsg(`Report saved: ${d.channel}, ${d.date_from} to ${d.date_to}, settlement ${inr(d.settlement)}, ${d.saved_rows} date-wise rows. Adjust the date range above to verify.`); },
                  onError: (e: any) => setMsg(e?.response?.data?.detail || "Could not save. Please try again."),
                })}>
                {reportConfirm.isPending ? "Saving…" : "Confirm and save"}
              </Button>
              <Button variant="text" onClick={() => setPreview(null)}>Cancel</Button>
            </Stack>
          </Alert>
        )}
      </Paper>
      )}

      <Paper sx={{ p: 2, mb: 2 }}>
        <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between" }}>
          <Typography variant="h6">Report History</Typography>
          <Button size="small" onClick={() => setHistoryOpen(!historyOpen)}>
            {historyOpen ? "Collapse ▲" : `View (${reportHistory?.reports?.length || 0} reports) ▼`}
          </Button>
        </Stack>
        {historyOpen && (
          <Box sx={{ mt: 1 }}>
            {!reportHistory?.reports?.length && (
              <Typography color="text.secondary" variant="body2">
                No uploaded reports yet.
              </Typography>
            )}
            {Object.entries(
              (reportHistory?.reports || []).reduce((acc: any, r: any) => {
                const m = (r.period_start || "").slice(0, 7);
                (acc[m] = acc[m] || []).push(r);
                return acc;
              }, {})
            ).sort((a, b) => b[0].localeCompare(a[0])).map(([month, reports]: any) => (
              <Box key={month} sx={{ mb: 1 }}>
                <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 0.5 }}>
                  {new Date(month + "-02").toLocaleDateString("en-IN",
                    { month: "long", year: "numeric" })}
                </Typography>
                <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
                  {reports.map((r: any) => (
                    <Chip key={r.key} clickable
                      color={selReport?.key === r.key ? "primary" : "default"}
                      label={`${r.channel === "flipkart" ? "Flipkart" : "Meesho"} · ${r.period_start.slice(8)}–${r.period_end.slice(8)} · ${inr(r.settlement)}`}
                      onClick={() => setSelReport(selReport?.key === r.key ? null : r)} />
                  ))}
                </Stack>
              </Box>
            ))}
            {selReport && reportRecords && (
              <Box sx={{ mt: 2 }}>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {selReport.channel === "flipkart" ? "Flipkart" : "Meesho"} ·{" "}
                  {selReport.period_start} to {selReport.period_end}
                  {selReport.filename ? ` · ${selReport.filename}` : ""} ·{" "}
                  {selReport.rows} records · Delivered {selReport.delivered} ·
                  Returns {selReport.returns} · Settlement {inr(selReport.settlement)} ·
                  Upload {(selReport.uploaded_at || "").slice(0, 10)}
                </Typography>
                <TableContainer sx={{ maxHeight: 360 }}><Table size="small" stickyHeader>
                  <TableHead><TableRow>
                    <TableCell>Date</TableCell><TableCell>Variant</TableCell>
                    <TableCell align="right">Delivered</TableCell>
                    <TableCell align="right">Returns</TableCell>
                    <TableCell align="right">Settlement</TableCell>
                    <TableCell align="right">Product cost</TableCell>
                    <TableCell align="right">Packing</TableCell>
                    <TableCell align="right">Profit</TableCell>
                  </TableRow></TableHead>
                  <TableBody>
                    {reportRecords.rows.map((x: any, i: number) => (
                      <TableRow key={i}>
                        <TableCell>{x.date}</TableCell>
                        <TableCell>{x.variant_grams === 0 ? "Ads/service" : `${x.variant_grams}g`}</TableCell>
                        <TableCell align="right">{x.delivered}</TableCell>
                        <TableCell align="right">{x.returns}</TableCell>
                        <TableCell align="right">{inr(x.settlement)}</TableCell>
                        <TableCell align="right">{inr(x.product_cost)}</TableCell>
                        <TableCell align="right">{inr(x.packing_cost)}</TableCell>
                        <TableCell align="right">{inr(x.profit)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table></TableContainer>
                {reportRecords.orders?.length > 0 && (
                  <>
                    <Typography variant="subtitle2" sx={{ mt: 2, mb: 1 }}>
                      Order IDs in this report ({reportRecords.orders.length})
                    </Typography>
                    <TableContainer sx={{ maxHeight: 280 }}><Table size="small" stickyHeader>
                      <TableHead><TableRow>
                        <TableCell>Payment date</TableCell><TableCell>Order ID</TableCell>
                        <TableCell>Status</TableCell>
                      </TableRow></TableHead>
                      <TableBody>
                        {reportRecords.orders.map((o: any) => (
                          <TableRow key={o.order_ref}>
                            <TableCell>{o.payment_date}</TableCell>
                            <TableCell>{o.order_ref}</TableCell>
                            <TableCell>{o.status === "return" ? "Return" : "Delivered"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table></TableContainer>
                  </>
                )}
              </Box>
            )}
          </Box>
        )}
      </Paper>

      <Paper sx={{ p: 2, mb: 2 }}>
        <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between" }}>
          <Typography variant="h6">Return Loss Entry</Typography>
          <Button size="small" onClick={() => setOpenSection(openSection === "returnloss" ? "" : "returnloss")}>
            {openSection === "returnloss" ? "Collapse ▲" : "Open ▼"}
          </Button>
        </Stack>
        {openSection === "returnloss" && (<>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          The default calculation already deducts ₹{rlDefault} per return
          (box reused, carton 70% reused). Enter only returns with a higher loss —
          product missing, half or damaged, or packaging not reusable.
          Only the extra loss is deducted from profit, so nothing is double-counted.
        </Typography>
        <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1, mb: 2 }}>
          {RL_PRESETS.map((pr) => (
            <Chip key={pr.key} label={pr.label} clickable
              sx={{ width: "100%", justifyContent: "flex-start", height: "auto",
                py: 0.75, "& .MuiChip-label": { whiteSpace: "normal" } }}
              color={rlPreset === pr.key ? "primary" : "default"}
              onClick={() => { setRlPreset(pr.key); setRlProduct(pr.product); setRlBox(pr.box); setRlCarton(pr.carton); }} />
          ))}
        </Box>
        <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5, mb: 2 }}>
          <TextField label="Date" type="date" size="small" value={rlDate}
            onChange={(e) => setRlDate(e.target.value)} />
          <TextField label="Channel" select size="small" value={rlChannel}
            onChange={(e) => setRlChannel(e.target.value)}>
            <MenuItem value="flipkart">Flipkart</MenuItem>
            <MenuItem value="meesho">Meesho</MenuItem>
          </TextField>
          <TextField label="Variant" select size="small" value={rlVariant}
            onChange={(e) => setRlVariant(Number(e.target.value))}>
            {[250, 350, 500, 700].map((v) => (
              <MenuItem key={v} value={v}>{VARIANT_LABEL[String(v)]}</MenuItem>
            ))}
          </TextField>
          <TextField label="Number of orders" size="small" type="number" value={rlQty}
            onChange={(e) => setRlQty(e.target.value)} />
          <TextField label="Product" select size="small" value={rlProduct}
            onChange={(e) => { setRlProduct(e.target.value); setRlPreset("custom"); }}>
            <MenuItem value="full">Received in full</MenuItem>
            <MenuItem value="half">Half received</MenuItem>
            <MenuItem value="missing">Missing / damaged</MenuItem>
          </TextField>
          <TextField label="Box reuse" select size="small" value={rlBox}
            onChange={(e) => { setRlBox(e.target.value); setRlPreset("custom"); }}>
            <MenuItem value="yes">Yes</MenuItem>
            <MenuItem value="no">No</MenuItem>
          </TextField>
          <TextField label="Carton reuse" select size="small" value={rlCarton}
            onChange={(e) => { setRlCarton(e.target.value); setRlPreset("custom"); }}>
            <MenuItem value="yes">Yes</MenuItem>
            <MenuItem value="partial">70% (default)</MenuItem>
            <MenuItem value="no">No</MenuItem>
          </TextField>
        </Box>
        <Alert severity="info" sx={{ mb: 2 }}>
          Loss per order: <b>₹{rlLossPerOrder.toLocaleString("en-IN")}</b> ·
          ₹{rlDefault} is already deducted, so the extra amount deducted from profit is:
          <b> ₹{rlExtraTotal.toLocaleString("en-IN")}</b> ({rlQty || 0} orders)
        </Alert>
        {canWrite && (
          <Button variant="contained" disabled={addReturnLoss.isPending || rlExtraTotal <= 0}
            onClick={() => addReturnLoss.mutate({
              entry_date: rlDate, channel: rlChannel, variant_grams: rlVariant,
              qty: Number(rlQty) || 1, preset: rlPreset, product_status: rlProduct,
              box_reuse: rlBox, carton_reuse: rlCarton,
            }, { onSuccess: () => setMsg("Return loss entry saved. Profit has been updated.") })}>
            Save return loss
          </Button>
        )}
        {returnLoss && returnLoss.length > 0 && (
          <TableContainer sx={{ mt: 2 }}><Table size="small">
            <TableHead><TableRow>
              <TableCell>Date</TableCell><TableCell>Channel</TableCell><TableCell>Variant</TableCell>
              <TableCell align="right">Orders</TableCell><TableCell>Condition</TableCell>
              <TableCell align="right">Loss/order</TableCell><TableCell align="right">Extra deducted</TableCell>
              <TableCell />
            </TableRow></TableHead>
            <TableBody>
              {returnLoss.map((e) => (
                <TableRow key={e.id}>
                  <TableCell>{e.entry_date}</TableCell>
                  <TableCell>{e.channel}</TableCell>
                  <TableCell>{VARIANT_LABEL[String(e.variant_grams)] || `${e.variant_grams}g`}</TableCell>
                  <TableCell align="right">{e.qty}</TableCell>
                  <TableCell>{e.product_status === "missing" ? "Product missing" : e.product_status === "half" ? "Product half" : "Product in full"}
                    {e.box_reuse === "no" ? ", box lost" : ""}{e.carton_reuse === "no" ? ", carton lost" : ""}</TableCell>
                  <TableCell align="right">₹{e.loss_per_order}</TableCell>
                  <TableCell align="right">{inr(e.extra_loss_total)}</TableCell>
                  <TableCell align="right">{canWrite && (
                    <Button size="small" color="error" onClick={() => deleteReturnLoss.mutate(e.id)}>Delete</Button>
                  )}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table></TableContainer>
        )}
        </>)}
      </Paper>
      <Paper sx={{ p: 2, mb: 2 }}>
        <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between" }}>
          <Typography variant="h6">Rates (cost settings)</Typography>
          <Button size="small" onClick={() => setOpenSection(openSection === "rates" ? "" : "rates")}>
            {openSection === "rates" ? "Collapse ▲" : "Open ▼"}
          </Button>
        </Stack>
        {openSection === "rates" && (<>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Rate changes apply only to future settlements. Past profit is stored in the
          database and does not change when rates are updated.
        </Typography>
        <Typography variant="subtitle2" sx={{ mb: 1 }}>
          SKU-wise settlement amount (for upcoming estimates)
        </Typography>
        <Stack direction="row" spacing={2} sx={{ flexWrap: "wrap", gap: 2, mb: 2 }}>
          {["HNHS250", "DSTHS250", "HNHS350", "HNHS250_2", "HNHS350_2"].map((sku) => (
            <TextField key={sku} label={`${sku} settlement ₹`} size="small" type="number"
              value={skuSettle[sku] || ""} disabled={!canWrite} sx={{ width: 170 }}
              onChange={(e) => setSkuSettle({ ...skuSettle, [sku]: e.target.value })} />
          ))}
          <TextField label="Meesho 250g settlement ₹" size="small" type="number"
            value={meeshoSettle} disabled={!canWrite} sx={{ width: 190 }}
            onChange={(e) => setMeeshoSettle(e.target.value)} />
          <TextField label="Average offer deduct %" size="small" type="number"
            value={offerPct} disabled={!canWrite} sx={{ width: 190 }}
            helperText="Default 0% — settlement used as-is"
            onChange={(e) => setOfferPct(e.target.value)} />
        </Stack>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
          <TextField label="Product cost ₹/kg" size="small" type="number" value={costKg}
            onChange={(e) => setCostKg(e.target.value)} disabled={!canWrite} />
          {["250", "500", "350", "700"].map((v) => (
            <TextField key={v} label={`Packing ${VARIANT_LABEL[v]} ₹`} size="small" type="number"
              value={packing[v] || ""} disabled={!canWrite}
              onChange={(e) => setPacking({ ...packing, [v]: e.target.value })} />
          ))}
          {canWrite && (
            <Button variant="contained" disabled={saveRates.isPending}
              onClick={() => saveRates.mutate({
                product_cost_per_kg: Number(costKg) || 0,
                packing: Object.fromEntries(Object.entries(packing).map(([k, v]) => [k, Number(v) || 0])),
                sku_settlements: Object.fromEntries(Object.entries(skuSettle).map(([k, v]) => [k, Number(v) || 0])),
                offer_deduct_pct: Number(offerPct) || 0,
                meesho_settlement_250: Number(meeshoSettle) || 185,
              }, { onSuccess: () => setMsg("Rates saved. The new rates apply to future settlements.") })}>
              Save rates
            </Button>
          )}
        </Stack>
        </>)}
      </Paper>
      {canWrite && (
      <Paper sx={{ p: 2, mb: 2 }}>
        <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between" }}>
          <Typography variant="h6">Label Prepare (crop + sheet)</Typography>
          <Button size="small" onClick={() => setOpenSection(openSection === "labels" ? "" : "labels")}>
            {openSection === "labels" ? "Collapse ▲" : "Open ▼"}
          </Button>
        </Stack>
        {openSection === "labels" && (<>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Upload the label PDF downloaded from Flipkart or Meesho. Flipkart labels
          are cropped (invoice removed); Meesho labels stay as they are. A print-ready
          PDF with 2 or 4 labels per sheet will download. Orders are added to Upcoming
          by Order ID — duplicates and settled orders are never counted again.
        </Typography>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ alignItems: "center" }}>
          <Button variant="outlined" component="label">
            {labelFile ? labelFile.name : "Choose label PDF"}
            <input type="file" hidden accept=".pdf"
              onChange={(e) => { setLabelFile(e.target.files?.[0] || null);
                setLabelPreview(null); }} />
          </Button>
          <TextField label="Labels per sheet" select size="small" value={perSheet}
            onChange={(e) => setPerSheet(Number(e.target.value))} sx={{ minWidth: 150 }}>
            <MenuItem value={4}>4 labels / sheet</MenuItem>
            <MenuItem value={2}>2 labels / sheet</MenuItem>
          </TextField>
          <Button variant="outlined" disabled={!labelFile || !!labelBusy}
            onClick={async () => {
              if (!labelFile) return;
              setLabelBusy("preview");
              try {
                const { orders, unparsed } = await parseLabelPdf(labelFile);
                if (!orders.length) {
                  setMsg("No Flipkart/Meesho labels found in this PDF — please choose the correct label PDF.");
                } else {
                  setLabelPreview({ labels: orders.length, unparsed, orders });
                }
              } catch {
                setMsg("Could not read this label PDF — please choose the correct label PDF.");
              } finally { setLabelBusy(""); }
            }}>
            {labelBusy === "preview" ? "Checking…" : "Preview first"}
          </Button>
          <Button variant="contained"
            disabled={!labelFile || !labelPreview || !!labelBusy}
            onClick={async () => {
              if (!labelFile || !labelPreview) return;
              setLabelBusy("confirm");
              try {
                const batch = Math.random().toString(16).slice(2, 10);
                const entries = labelPreview.orders.map((o: any) => ({
                  channel: o.channel, order_ref: o.order_ref, sku: o.sku,
                  grams_per_order: o.grams, status: "PRINTED",
                  source: `label-upload:${batch}`,
                }));
                const res: any = await labelsIngest.mutateAsync(entries);
                const blob = await buildLabelSheet(labelFile, labelPreview.orders, perSheet);
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url; a.download = "labels-prepared.pdf"; a.click();
                URL.revokeObjectURL(url);
                setLastBatch(batch);
                setMsg(`Labels ready: ${labelPreview.labels} labels, ` +
                  `${res.added || 0} new orders added to Upcoming, ` +
                  `${res.skipped_duplicates || 0} duplicates skipped. Print PDF downloaded ` +
                  `(${(blob.size / 1024).toFixed(0)} KB, made in your browser). ` +
                  `Use Undo below if this was a mistake.`);
                setLabelPreview(null);
              } catch {
                setMsg("Could not process this label PDF — please try again.");
              } finally { setLabelBusy(""); }
            }}>
            {labelBusy === "confirm" ? "Preparing…" : "Confirm — crop and build sheet"}
          </Button>
          {labelPreview && (
            <Button variant="outlined" color="inherit"
              onClick={() => { setLabelPreview(null); setLabelFile(null);
                setMsg("Cancelled — nothing was added and nothing was downloaded."); }}>
              Cancel
            </Button>
          )}
          {lastBatch && (
            <Button variant="outlined" color="error" disabled={labelsUndo.isPending}
              onClick={() => labelsUndo.mutate(lastBatch, {
                onSuccess: (d: any) => { setLastBatch("");
                  setMsg(`Undone — ${d.removed} orders from this upload were removed from Upcoming.`); },
              })}>
              Undo this upload
            </Button>
          )}
        </Stack>
        {labelPreview && (
          <Alert severity="info" sx={{ mt: 2 }}>
            Preview: {labelPreview.labels} labels found in your browser
            {labelPreview.unparsed ? `, ${labelPreview.unparsed} pages could not be read` : ""}.
            Nothing has been added yet, and the PDF has not been uploaded anywhere.
            Duplicates are skipped automatically on Confirm.
            {labelPreview.orders?.length > 0 && (
              <Box sx={{ mt: 1 }}>
                {labelPreview.orders.map((o: any) => (
                  <Typography key={o.order_ref} variant="body2">
                    {o.channel} · {o.order_ref} · {o.sku || "?"} · {o.grams}g
                  </Typography>
                ))}
              </Box>
            )}
          </Alert>
        )}
        </>)}
      </Paper>
      )}

      {upcoming && (
        <Paper sx={{ p: 2 }}>
          <Typography variant="h6" sx={{ mb: 1 }}>Upcoming Payments</Typography>
          <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1, mb: 1 }}>
            {[
              ["Orders", `${upcoming.total.orders}`],
              ["Weight", `${upcoming.total.kg} kg`],
              ["Cost", inr(upcoming.total.cost)],
              ["Expected payment", inr(upcoming.total.expected)],
              ["Expected profit", inr(upcoming.total.profit)],
            ].map(([label, value]) => (
              <Box key={label} sx={{ border: "1px solid", borderColor: "divider",
                borderRadius: 2, px: 1.5, py: 0.75, minWidth: 96 }}>
                <Typography variant="caption" color="text.secondary">{label}</Typography>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                  {value}
                </Typography>
              </Box>
            ))}
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            This is an estimate only, not settled — orders may still be cancelled
            or returned. Estimated settlement uses the SKU-wise rates set in the
            Rates section below. Offer deduction defaults to 0%. Once a report is
            uploaded, confirmed amounts move to Settled.
          </Typography>
          {upcoming.by_day.length > 0 && (
          <TableContainer><Table size="small">
            <TableHead><TableRow>
              <TableCell>Dispatch date</TableCell><TableCell align="right">Orders</TableCell>
              <TableCell align="right">Flipkart</TableCell><TableCell align="right">Meesho</TableCell>
              <TableCell align="right">Weight (kg)</TableCell><TableCell align="right">Cost</TableCell>
              <TableCell align="right">Expected payment</TableCell><TableCell align="right">Expected profit</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {upcoming.by_day.map((d) => (
                <TableRow key={d.date}>
                  <TableCell>{d.date}</TableCell>
                  <TableCell align="right">{d.orders}</TableCell>
                  <TableCell align="right">{d.flipkart}</TableCell>
                  <TableCell align="right">{d.meesho}</TableCell>
                  <TableCell align="right">{d.kg}</TableCell>
                  <TableCell align="right">{inr(d.cost)}</TableCell>
                  <TableCell align="right">{inr(d.expected)}</TableCell>
                  <TableCell align="right">{inr(d.profit)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table></TableContainer>
          )}
        </Paper>
      )}
    </Box>
  );
};
