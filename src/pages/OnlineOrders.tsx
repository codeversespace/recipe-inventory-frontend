import { useState } from "react";
import {
  Alert, Box, Button, Card, CardContent, Chip, CircularProgress, LinearProgress,
  MenuItem, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, TextField, Typography,
} from "@mui/material";
import { PageHeader } from "../components/ui";
import { useAuth } from "../auth/AuthContext";
import { useAddOnlineEntry, useDeleteOnlineEntry, useOnlineEntries, useOnlineSummary } from "../api/onlineOrders";

const inr = (n?: number) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
const CHANNELS = ["flipkart", "meesho", "website", "amazon", "local"];
const GRAMS = [250, 350, 500, 700];

export const OnlineOrders = () => {
  const { user } = useAuth();
  const canWrite = user?.role === "super_admin" || user?.role === "admin";
  const { data: summary, isLoading, error } = useOnlineSummary();
  const { data: entries = [] } = useOnlineEntries();
  const add = useAddOnlineEntry();
  const del = useDeleteOnlineEntry();
  const [channel, setChannel] = useState("flipkart");
  const [grams, setGrams] = useState(250);
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState("");

  if (isLoading) return <Box sx={{ display: "grid", placeItems: "center", minHeight: 300 }}><CircularProgress /></Box>;
  if (error || !summary) return <Alert severity="error">Online orders data load nahi hua. Dobara try karein.</Alert>;

  const g = summary.goal;
  const pct = Math.min(100, (g.online_profit_cycle / g.target) * 100);
  const perDayNeeded = g.days_remaining > 0 ? (g.target - g.online_profit_cycle) / g.days_remaining : 0;

  return (
    <Box>
      <PageHeader title="Online Orders" subtitle="Flipkart · Meesho · Website — orders aur estimated profit ek jagah. Daily label runs se apne aap update hota hai." />
      {msg && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMsg("")}>{msg}</Alert>}

      <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ mb: 2 }}>
        <Card sx={{ flex: 2 }}><CardContent>
          <Typography variant="overline">₹1,00,000 Goal — Online Profit (cycle {g.start} → {g.end})</Typography>
          <Typography variant="h4">{inr(g.online_profit_cycle)} <Typography component="span" color="text.secondary">/ {inr(g.target)}</Typography></Typography>
          <LinearProgress variant="determinate" value={pct} sx={{ my: 1.5, height: 10, borderRadius: 5 }} />
          <Typography variant="body2" color="text.secondary">
            {g.days_elapsed} din hue · {g.days_remaining} din bache · {g.online_orders_cycle} online orders ·
            baaki ke liye roz ~{inr(perDayNeeded)} profit chahiye (local profit alag, inventory sales me hai)
          </Typography>
        </CardContent></Card>
        <Card sx={{ flex: 1 }}><CardContent>
          <Typography variant="overline">Aaj ({summary.today.date})</Typography>
          <Typography variant="h4">{summary.today.orders} orders</Typography>
          <Typography variant="body1">Estimated profit {inr(summary.today.profit)}</Typography>
        </CardContent></Card>
      </Stack>

      <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ mb: 2 }}>
        <Card sx={{ flex: 1 }}><CardContent>
          <Typography variant="overline">Settled (paisa aa chuka)</Typography>
          <Typography variant="h5">{inr(summary.settled?.settlement)} settlement</Typography>
          <Typography color="text.secondary">{summary.settled?.orders || 0} orders · {summary.settled?.kg || 0} kg · cost {inr(summary.settled?.cost)} · profit {inr(summary.settled?.profit)}</Typography>
        </CardContent></Card>
        <Card sx={{ flex: 1 }}><CardContent>
          <Typography variant="overline">Upcoming / Estimated (settlement baaki)</Typography>
          <Typography variant="h5">{inr(summary.upcoming?.settlement)} expected</Typography>
          <Typography color="text.secondary">{summary.upcoming?.orders || 0} orders · {summary.upcoming?.kg || 0} kg · cost {inr(summary.upcoming?.cost)} · expected profit {inr(summary.upcoming?.profit)}</Typography>
        </CardContent></Card>
      </Stack>

      <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ mb: 2 }}>
        {CHANNELS.filter((c) => summary.by_channel[c]).map((c) => (
          <Card key={c} sx={{ flex: 1 }}><CardContent>
            <Chip label={c.toUpperCase()} size="small" sx={{ mb: 1 }} />
            <Typography variant="h6">{summary.by_channel[c].orders} orders · {summary.by_channel[c].kg} kg</Typography>
            <Typography color="text.secondary">Settled (Aug–ab tak): {summary.by_channel[c].settled_orders || 0} orders · profit {inr(summary.by_channel[c].settled_profit)}</Typography>
            <Typography color="text.secondary">Upcoming (printed): {summary.by_channel[c].upcoming_orders || 0} orders · expected profit {inr(summary.by_channel[c].upcoming_profit)}</Typography>
          </CardContent></Card>
        ))}
      </Stack>

      {canWrite && (
        <Paper sx={{ p: 2, mb: 2 }}>
          <Typography variant="subtitle1" sx={{ mb: 1 }}>Manual entry (return/ads loss ke liye quantity ke saath negative profit entry baad me)</Typography>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <TextField select label="Channel" value={channel} onChange={(e) => setChannel(e.target.value)} sx={{ minWidth: 150 }}>
              {CHANNELS.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
            </TextField>
            <TextField select label="Grams / order" value={grams} onChange={(e) => setGrams(Number(e.target.value))} sx={{ minWidth: 150 }}>
              {GRAMS.map((v) => <MenuItem key={v} value={v}>{v}g{v === 500 ? " (2×250)" : v === 700 ? " (2×350)" : ""}</MenuItem>)}
            </TextField>
            <TextField label="Orders" type="number" value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value)))} sx={{ width: 120 }} />
            <Button variant="contained" disabled={add.isPending}
              onClick={() => add.mutate({ channel, grams_per_order: grams, quantity: qty, source: "manual" },
                { onSuccess: () => setMsg("Entry jud gayi.") })}>
              Add
            </Button>
          </Stack>
        </Paper>
      )}

      <Paper sx={{ p: 2, mb: 2 }}>
        <Typography variant="subtitle1" sx={{ mb: 1 }}>Roz ka hisaab</Typography>
        <TableContainer><Table size="small">
          <TableHead><TableRow><TableCell>Date</TableCell><TableCell align="right">Orders</TableCell><TableCell align="right">Profit</TableCell></TableRow></TableHead>
          <TableBody>
            {[...summary.by_day].reverse().map((d) => (
              <TableRow key={d.date}><TableCell>{d.date}</TableCell><TableCell align="right">{d.orders}</TableCell><TableCell align="right">{inr(d.profit)}</TableCell></TableRow>
            ))}
            {summary.by_day.length === 0 && <TableRow><TableCell colSpan={3}>Abhi koi entry nahi — daily runs se aayegi.</TableCell></TableRow>}
          </TableBody>
        </Table></TableContainer>
      </Paper>

      <Paper sx={{ p: 2 }}>
        <Typography variant="subtitle1" sx={{ mb: 1 }}>Entries (pichhle 31 din)</Typography>
        <TableContainer><Table size="small">
          <TableHead><TableRow>
            <TableCell>Date</TableCell><TableCell>Channel</TableCell><TableCell>Order / SKU</TableCell>
            <TableCell align="right">Qty</TableCell><TableCell align="right">Settlement</TableCell>
            <TableCell align="right">Cost</TableCell><TableCell align="right">Profit</TableCell><TableCell />
          </TableRow></TableHead>
          <TableBody>
            {entries.map((e) => (
              <TableRow key={e.id}>
                <TableCell>{e.entry_date}</TableCell>
                <TableCell><Chip label={e.channel} size="small" /></TableCell>
                <TableCell>{e.order_ref || e.sku || `${e.grams_per_order}g`}</TableCell>
                <TableCell align="right">{e.quantity}</TableCell>
                <TableCell align="right">{inr(e.settlement_per_order)}</TableCell>
                <TableCell align="right">{inr(e.cost_per_order)}</TableCell>
                <TableCell align="right">{inr(e.profit_total)}</TableCell>
                <TableCell align="right">{canWrite && <Button size="small" color="error" onClick={() => del.mutate(e.id)}>Delete</Button>}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table></TableContainer>
        <Typography variant="caption" color="text.secondary">
          Profit estimated hai: settlement − (₹450/kg product + packing ₹27 single / ₹42 double). Returns/ads abhi isme nahi ghate.
        </Typography>
      </Paper>
    </Box>
  );
};
