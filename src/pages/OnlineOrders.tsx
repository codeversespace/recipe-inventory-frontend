import { useEffect, useState } from "react";
import {
  Alert, Box, Button, Card, CardContent, Chip, CircularProgress, MenuItem, Paper,
  Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, Typography,
} from "@mui/material";
import { PageHeader } from "../components/ui";
import { useAuth } from "../auth/AuthContext";
import {
  useOnlineRates, useOnlineSummary, useSaveOnlineRates, useSettledSummary,
} from "../api/onlineOrders";

const inr = (n?: number) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
const VARIANT_LABEL: Record<string, string> = {
  "250": "250g", "350": "350g", "500": "2×250g", "700": "2×350g",
  "0": "Ads / service fees (settlement se kata)",
};
const PRESETS = [
  { label: "Aug–Dec 2026", from: "2026-08-01", to: "2026-12-31" },
  { label: "2026 poora saal", from: "2026-01-01", to: "2026-12-31" },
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
  const [costKg, setCostKg] = useState("");
  const [packing, setPacking] = useState<Record<string, string>>({});
  useEffect(() => {
    if (rates) {
      setCostKg(String(rates.product_cost_per_kg));
      setPacking(Object.fromEntries(Object.entries(rates.packing).map(([k, v]) => [k, String(v)])));
    }
  }, [rates]);
  const t = data?.totals;
  const g = oldSummary?.goal;
  return (
    <Box>
      <PageHeader title="Online Orders — Settled Profit"
        subtitle="Sirf settled amount par hisaab: Flipkart + Meesho ek jagah. Period chuno, profit / product / return dekho." />
      {msg && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMsg("")}>{msg}</Alert>}
      {g && <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Goal ₹1,00,000 · cycle {g.start} se {g.end} · {g.days_elapsed} din hue, {g.days_remaining} din baaki
      </Typography>}
      <Paper sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems={{ md: "center" }}>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {PRESETS.map((p) => (
              <Chip key={p.label} label={p.label} clickable
                color={from === p.from && to === p.to ? "primary" : "default"}
                onClick={() => { setFrom(p.from); setTo(p.to); }} />
            ))}
          </Stack>
          <TextField label="From" type="date" size="small" value={from}
            onChange={(e) => setFrom(e.target.value)} InputLabelProps={{ shrink: true }} />
          <TextField label="To" type="date" size="small" value={to}
            onChange={(e) => setTo(e.target.value)} InputLabelProps={{ shrink: true }} />
          <TextField label="Channel" select size="small" value={channel}
            onChange={(e) => setChannel(e.target.value)} sx={{ minWidth: 170 }}>
            <MenuItem value="all">All (Flipkart + Meesho)</MenuItem>
            <MenuItem value="flipkart">Flipkart</MenuItem>
            <MenuItem value="meesho">Meesho</MenuItem>
          </TextField>
        </Stack>
      </Paper>
      {isLoading && <Box sx={{ display: "grid", placeItems: "center", minHeight: 200 }}><CircularProgress /></Box>}
      {error && <Alert severity="error">Settled data load nahi hua. Dobara try karein.</Alert>}
      {t && (<>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ mb: 2 }}>
          <Card sx={{ flex: 1 }}><CardContent>
            <Typography variant="overline">Settlement (bank me aaya)</Typography>
            <Typography variant="h4">{inr(t.settlement)}</Typography>
            <Typography color="text.secondary">Product cost {inr(t.product_cost)} · Packing {inr(t.packing_cost)}</Typography>
          </CardContent></Card>
          <Card sx={{ flex: 1 }}><CardContent>
            <Typography variant="overline">Profit (settled)</Typography>
            <Typography variant="h4" color={t.profit >= 0 ? "success.main" : "error.main"}>{inr(t.profit)}</Typography>
            <Typography color="text.secondary">Settlement − product − packing</Typography>
          </CardContent></Card>
          <Card sx={{ flex: 1 }}><CardContent>
            <Typography variant="overline">Product bika</Typography>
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
            {Object.entries(data.by_channel).map(([c, b]) => (
              <Card key={c} sx={{ flex: 1 }}><CardContent>
                <Chip label={c.toUpperCase()} size="small" sx={{ mb: 1 }} />
                <Typography variant="h6">{inr(b.settlement)} settlement · profit {inr(b.profit)}</Typography>
                <Typography color="text.secondary">{b.delivered} delivered · {b.kg} kg · {b.returns} returns</Typography>
              </CardContent></Card>
            ))}
          </Stack>
        )}
        <Paper sx={{ p: 2, mb: 2 }}>
          <Typography variant="h6" sx={{ mb: 1 }}>Month-wise</Typography>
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
                <TableRow><TableCell colSpan={6}>Is period me koi settled entry nahi hai.</TableCell></TableRow>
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
              {Object.entries(data?.by_variant || {}).map(([v, b]) => (
                <TableRow key={v}>
                  <TableCell>{VARIANT_LABEL[v] || `${v}g`}</TableCell>
                  <TableCell align="right">{inr(b.settlement)}</TableCell>
                  <TableCell align="right">{inr(b.profit)}</TableCell>
                  <TableCell align="right">{b.delivered}</TableCell>
                  <TableCell align="right">{b.returns}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table></TableContainer>
        </Paper>
      </>)}
      <Paper sx={{ p: 2, mb: 2 }}>
        <Typography variant="h6" sx={{ mb: 1 }}>Rates (cost settings)</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Rate badalne par sirf aage ke settlements par naya rate lagega. Purana profit
          database me stored hai, rate change se purani values nahi badlengi.
        </Typography>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems={{ md: "center" }}>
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
              }, { onSuccess: () => setMsg("Rates save ho gaye. Aage ke settlements par naya rate lagega.") })}>
              Rates save karo
            </Button>
          )}
        </Stack>
      </Paper>
      {oldSummary && (
        <Paper sx={{ p: 2 }}>
          <Typography variant="h6" sx={{ mb: 1 }}>Upcoming (estimate, settled nahi)</Typography>
          <Typography color="text.secondary">
            Printed orders jinka settlement abhi nahi aaya: {oldSummary.upcoming.orders} orders ·
            expected settlement {inr(oldSummary.upcoming.settlement)} ·
            expected profit {inr(oldSummary.upcoming.profit)}. Ye sirf estimate hai,
            upar wale settled profit me shamil nahi.
          </Typography>
        </Paper>
      )}
    </Box>
  );
};
