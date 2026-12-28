import { useEffect, useState } from "react";
import {
  Alert, Box, Button, Card, CardContent, Chip, CircularProgress, FormControl, FormControlLabel,
  InputLabel, MenuItem, Paper, Select, Stack, Switch, Tab, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Tabs, TextField, Typography,
} from "@mui/material";
import { PageHeader, EmptyState, ErrorState, ConfirmDialog } from "../components/ui";
import { useAuth } from "../auth/AuthContext";
import {
  errMsg, useDeleteReview, useFetchReviews, useMedia, useReviews, useStorefrontPacks,
  useStorefrontSettings, useUpdateMedia, useUpdatePack, useUpdateReview, useUpdateSetting,
  useCustomerCoupons, useCreateCustomerCoupon,
  type MediaAsset, type Review, type StorefrontPack,
} from "../api/storefront";

const useFeedback = () => {
  const [msg, setMsg] = useState(""); const [error, setError] = useState("");
  const run = async (fn: () => Promise<any>, ok: string) => {
    setMsg(""); setError("");
    try { await fn(); setMsg(ok); } catch (e: any) { setError(errMsg(e, "Save failed.")); }
  };
  const node = (<>
    {msg && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMsg("")}>{msg}</Alert>}
    {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>{error}</Alert>}
  </>);
  return { run, node, setMsg, setError };
};

/* ---------------- Packs / prices ---------------- */
const PackRow = ({ pack, canWrite, run }: { pack: StorefrontPack; canWrite: boolean; run: any }) => {
  const update = useUpdatePack();
  const [price, setPrice] = useState(String(pack.price_paise / 100));
  const [mrp, setMrp] = useState(pack.mrp_paise ? String(pack.mrp_paise / 100) : "");
  const [stockId, setStockId] = useState(pack.stock_item_id ? String(pack.stock_item_id) : "");
  const [stockQty, setStockQty] = useState(String(pack.stock_qty_per_pack || 1));
  const [active, setActive] = useState(pack.is_active);
  useEffect(() => { setPrice(String(pack.price_paise / 100)); setActive(pack.is_active); }, [pack]);
  return (
    <TableRow>
      <TableCell><b>{pack.name_en}</b><br /><Typography variant="caption" color="text.secondary">{pack.sku} · {pack.grams}g × {pack.pack_count}</Typography></TableCell>
      <TableCell><TextField size="small" label="Price ₹" type="number" value={price} disabled={!canWrite} onChange={(e) => setPrice(e.target.value)} sx={{ width: 110 }} /></TableCell>
      <TableCell><TextField size="small" label="MRP ₹" type="number" value={mrp} disabled={!canWrite} onChange={(e) => setMrp(e.target.value)} sx={{ width: 110 }} /></TableCell>
      <TableCell><TextField size="small" label="Stock item ID" type="number" value={stockId} disabled={!canWrite} onChange={(e) => setStockId(e.target.value)} sx={{ width: 130 }}
        helperText={stockId ? "" : "Link to enable stock deduct + inventory mirror"} /></TableCell>
      <TableCell><TextField size="small" label="Stock qty per pack" type="number" value={stockQty} disabled={!canWrite} onChange={(e) => setStockQty(e.target.value)} sx={{ width: 130 }}
        helperText="2-pack = 2" /></TableCell>
      <TableCell><Switch checked={active} disabled={!canWrite} onChange={(e) => setActive(e.target.checked)} /></TableCell>
      <TableCell>{canWrite && <Button size="small" variant="contained" disabled={update.isPending}
        onClick={() => run(() => update.mutateAsync({ id: pack.id, payload: {
          price_paise: Math.round(Number(price) * 100),
          mrp_paise: mrp ? Math.round(Number(mrp) * 100) : null,
          stock_item_id: stockId ? Number(stockId) : null,
          stock_qty_per_pack: Math.max(1, Number(stockQty) || 1),
          is_active: active,
        } }), `${pack.sku} saved.`)}>Save</Button>}</TableCell>
    </TableRow>
  );
};

const PacksTab = ({ canWrite }: { canWrite: boolean }) => {
  const { data: packs = [], isLoading, error, refetch } = useStorefrontPacks();
  const { run, node } = useFeedback();
  if (isLoading) return <CircularProgress />;
  if (error) return <ErrorState message={errMsg(error, "Could not load packs.")} onRetry={() => refetch()} />;
  return (<Box>{node}
    <Alert severity="info" sx={{ mb: 2 }}>Website prices are controlled here. Link each pack to its inventory stock item ID so stock deducts and orders mirror into inventory.</Alert>
    <TableContainer component={Paper} sx={{ overflowX: "auto" }}><Table size="small" sx={{ minWidth: 760 }}>
      <TableHead><TableRow>{["Pack", "Price", "MRP", "Inventory link", "Stock qty", "Active", ""].map((h) => <TableCell key={h} sx={{ fontWeight: 700 }}>{h}</TableCell>)}</TableRow></TableHead>
      <TableBody>{packs.map((p) => <PackRow key={p.id} pack={p} canWrite={canWrite} run={run} />)}</TableBody>
    </Table></TableContainer>
  </Box>);
};

/* ---------------- Settings: delivery / COD ---------------- */
const SETTING_FIELDS: { key: string; label: string; type: "bool" | "rupees" | "percent" | "text"; help?: string }[] = [
  { key: "ordering_open", label: "Ordering open", type: "bool", help: "Keep OFF until launch. Orders are rejected while off." },
  { key: "delivery_charge_paise", label: "Delivery charge ₹", type: "rupees" },
  { key: "free_delivery_above_paise", label: "Free delivery above ₹ (blank = never)", type: "rupees" },
  { key: "min_order_paise", label: "Minimum order ₹", type: "rupees" },
  { key: "cod_enabled", label: "COD enabled", type: "bool" },
  { key: "cod_fee_paise", label: "COD fee ₹", type: "rupees" },
  { key: "cod_advance_paise", label: "COD advance ₹", type: "rupees" },
  { key: "prepaid_discount_percent", label: "Prepaid discount %", type: "percent" },
  { key: "whatsapp_number", label: "WhatsApp support number", type: "text" },
  { key: "announcement_en", label: "Announcement (English)", type: "text" },
  { key: "announcement_hi", label: "Announcement (Hindi)", type: "text" },
];

const SettingsTab = ({ canWrite }: { canWrite: boolean }) => {
  const { data: settings, isLoading, error, refetch } = useStorefrontSettings();
  const update = useUpdateSetting();
  const { run, node } = useFeedback();
  const [draft, setDraft] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!settings) return;
    const d: Record<string, string> = {};
    SETTING_FIELDS.forEach((f) => {
      const v = settings[f.key];
      d[f.key] = f.type === "rupees" ? (v == null ? "" : String(v / 100)) : String(v ?? "");
    });
    setDraft(d);
  }, [settings]);
  if (isLoading) return <CircularProgress />;
  if (error) return <ErrorState message={errMsg(error, "Could not load settings.")} onRetry={() => refetch()} />;
  const save = (key: string, value: any) => run(() => update.mutateAsync({ key, value }), `${key} saved.`);
  return (<Box>{node}
    <Stack spacing={2} sx={{ maxWidth: 560 }}>
      {SETTING_FIELDS.map((f) => f.type === "bool" ? (
        <Box key={f.key}>
          <FormControlLabel label={f.label} control={
            <Switch checked={settings?.[f.key] === true} disabled={!canWrite || update.isPending}
              onChange={(e) => save(f.key, e.target.checked)} />} />
          {f.help && <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>{f.help}</Typography>}
        </Box>
      ) : (
        <Stack key={f.key} direction="row" spacing={1} sx={{ alignItems: "flex-start" }}>
          <TextField size="small" fullWidth label={f.label} type={f.type === "text" ? "text" : "number"}
            value={draft[f.key] ?? ""} disabled={!canWrite}
            onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} />
          {canWrite && <Button variant="contained" disabled={update.isPending} onClick={() => {
            const raw = (draft[f.key] ?? "").trim();
            const value = f.type === "text" ? raw
              : raw === "" ? null
              : f.type === "rupees" ? Math.round(Number(raw) * 100) : Number(raw);
            save(f.key, value);
          }}>Save</Button>}
        </Stack>
      ))}
    </Stack>
  </Box>);
};

/* ---------------- Reviews ---------------- */
const ReviewsTab = ({ canWrite }: { canWrite: boolean }) => {
  const [filter, setFilter] = useState("pending");
  const { data: reviews = [], isLoading, error, refetch } = useReviews(filter);
  const update = useUpdateReview(); const del = useDeleteReview(); const fetchMut = useFetchReviews();
  const { run, node, setMsg, setError } = useFeedback();
  const [deleteTarget, setDeleteTarget] = useState<Review | null>(null);
  return (<Box>{node}
    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mb: 2 }}>
      <FormControl size="small" sx={{ minWidth: 200 }}><InputLabel>Show</InputLabel>
        <Select label="Show" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <MenuItem value="pending">Pending approval</MenuItem>
          <MenuItem value="visible">Visible on website</MenuItem>
          <MenuItem value="all">All</MenuItem>
        </Select></FormControl>
      {canWrite && <Button variant="outlined" disabled={fetchMut.isPending} onClick={async () => {
        setMsg(""); setError("");
        try { const r: any = await fetchMut.mutateAsync(); setMsg(r?.data?.detail || "Fetch triggered."); }
        catch (e: any) { setError(errMsg(e, "Fetch failed.")); }
      }}>Fetch from Flipkart / Meesho</Button>}
    </Stack>
    <Alert severity="info" sx={{ mb: 2 }}>Fetched reviews stay hidden until you approve them here.</Alert>
    {isLoading ? <CircularProgress />
    : error ? <ErrorState message={errMsg(error, "Could not load reviews.")} onRetry={() => refetch()} />
    : reviews.length ? <Stack spacing={1.5}>{reviews.map((r) => (
      <Card key={r.id}><CardContent>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
          <Typography sx={{ fontWeight: 700 }}>{"★".repeat(r.stars)}{"☆".repeat(5 - r.stars)}</Typography>
          <Chip size="small" label={r.source} />
          <Chip size="small" color={r.is_visible ? "success" : "warning"} label={r.is_visible ? "Visible" : "Pending"} />
          {r.verified_purchase && <Chip size="small" variant="outlined" label="Verified purchase" />}
        </Stack>
        {r.title && <Typography sx={{ fontWeight: 600, mt: 1 }}>{r.title}</Typography>}
        <Typography variant="body2">{r.body}</Typography>
        <Typography variant="caption" color="text.secondary">{r.reviewer_name}{r.city ? ` · ${r.city}` : ""}</Typography>
        {!!r.photo_urls?.length && <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
          {r.photo_urls.map((u) => <Box key={u} component="img" src={u} alt="" sx={{ width: 72, height: 72, objectFit: "cover", borderRadius: 1 }} />)}
        </Stack>}
        {canWrite && <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
          {r.is_visible
            ? <Button size="small" variant="outlined" onClick={() => run(() => update.mutateAsync({ id: r.id, payload: { is_visible: false } }), "Review hidden.")}>Hide</Button>
            : <Button size="small" variant="contained" onClick={() => run(() => update.mutateAsync({ id: r.id, payload: { is_visible: true } }), "Review approved — now visible.")}>Approve</Button>}
          <Button size="small" color="error" onClick={() => setDeleteTarget(r)}>Delete</Button>
        </Stack>}
      </CardContent></Card>
    ))}</Stack> : <EmptyState title="No reviews here" message={filter === "pending" ? "Nothing waiting for approval." : undefined} />}
    <ConfirmDialog open={!!deleteTarget} title="Delete this review?" danger confirmLabel="Delete"
      message="It will be removed from the website and will not come back on the next fetch."
      onCancel={() => setDeleteTarget(null)}
      onConfirm={async () => { const t = deleteTarget; setDeleteTarget(null); if (t) await run(() => del.mutateAsync(t.id), "Review deleted."); }} />
  </Box>);
};

/* ---------------- Media / photos ---------------- */
const MediaRow = ({ asset, canWrite, run }: { asset: MediaAsset; canWrite: boolean; run: any }) => {
  const update = useUpdateMedia();
  const [url, setUrl] = useState(asset.url);
  useEffect(() => setUrl(asset.url), [asset.url]);
  return (
    <Card><CardContent>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
        <Box component="img" src={url} alt={asset.alt_en || asset.slot}
          sx={{ width: 120, height: 84, objectFit: "cover", borderRadius: 1, bgcolor: "grey.100" }} />
        <Box sx={{ flexGrow: 1 }}>
          <Typography sx={{ fontWeight: 700 }}>{asset.slot}</Typography>
          <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
            <TextField size="small" fullWidth label="Image URL" value={url} disabled={!canWrite} onChange={(e) => setUrl(e.target.value)} />
            {canWrite && <Button variant="contained" disabled={update.isPending}
              onClick={() => run(() => update.mutateAsync({ slot: asset.slot, url, alt_en: asset.alt_en, alt_hi: asset.alt_hi }), `${asset.slot} photo updated.`)}>Save</Button>}
          </Stack>
          <Typography variant="caption" color="text.secondary">Paste a hosted image URL to replace this website photo. Upload storage comes later.</Typography>
        </Box>
      </Stack>
    </CardContent></Card>
  );
};

const MediaTab = ({ canWrite }: { canWrite: boolean }) => {
  const { data: media = [], isLoading, error, refetch } = useMedia();
  const { run, node } = useFeedback();
  if (isLoading) return <CircularProgress />;
  if (error) return <ErrorState message={errMsg(error, "Could not load media.")} onRetry={() => refetch()} />;
  return <Box>{node}<Stack spacing={1.5}>{media.map((m) => <MediaRow key={m.slot} asset={m} canWrite={canWrite} run={run} />)}</Stack></Box>;
};

/* ---------------- Customer coupons ---------------- */
const CustomerCouponsTab = ({ canWrite }: { canWrite: boolean }) => {
  const { data: coupons = [], isLoading, error, refetch } = useCustomerCoupons();
  const create = useCreateCustomerCoupon();
  const { run, node } = useFeedback();
  const [code, setCode] = useState(""); const [email, setEmail] = useState("");
  const [phone, setPhone] = useState(""); const [percent, setPercent] = useState("10");
  const [days, setDays] = useState("30"); const [note, setNote] = useState("");
  if (isLoading) return <CircularProgress />;
  if (error) return <ErrorState message={errMsg(error, "Could not load customer coupons.")} onRetry={() => refetch()} />;
  return (<Box>{node}
    <Alert severity="info" sx={{ mb: 2 }}>Give a coupon to one customer only. It works at checkout only with the same email or phone, and shows in their My Account.</Alert>
    {canWrite && <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mb: 2, flexWrap: "wrap" }}>
      <TextField size="small" label="Code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} sx={{ width: 140 }} />
      <TextField size="small" label="Customer email" value={email} onChange={(e) => setEmail(e.target.value)} sx={{ width: 220 }} />
      <TextField size="small" label="or phone" value={phone} onChange={(e) => setPhone(e.target.value)} sx={{ width: 150 }} />
      <TextField size="small" label="% off" type="number" value={percent} onChange={(e) => setPercent(e.target.value)} sx={{ width: 90 }} />
      <TextField size="small" label="Valid days" type="number" value={days} onChange={(e) => setDays(e.target.value)} sx={{ width: 110 }} />
      <TextField size="small" label="Note" value={note} onChange={(e) => setNote(e.target.value)} sx={{ width: 200 }} />
      <Button variant="contained" disabled={create.isPending || !code.trim() || (!email.trim() && !phone.trim())}
        onClick={() => run(async () => { await create.mutateAsync({
          code: code.trim(), email: email.trim() || undefined, phone: phone.trim() || undefined,
          discount_type: "percent", discount_value: Number(percent) || 0,
          usage_limit: 1, expires_days: Number(days) || undefined, note: note || undefined });
          setCode(""); setNote(""); }, `Coupon ${code} given.`)}>Give Coupon</Button>
    </Stack>}
    <TableContainer component={Paper} sx={{ overflowX: "auto", maxHeight: 420 }}><Table size="small" stickyHeader>
      <TableHead><TableRow>{["Code", "Customer", "Discount", "Used", "Source", "Expires"].map((h) =>
        <TableCell key={h} sx={{ fontWeight: 700 }}>{h}</TableCell>)}</TableRow></TableHead>
      <TableBody>{coupons.map((c) => (
        <TableRow key={c.id}>
          <TableCell><b>{c.code}</b>{c.note ? <><br /><Typography variant="caption" color="text.secondary">{c.note}</Typography></> : null}</TableCell>
          <TableCell>{c.email || c.phone || "—"}</TableCell>
          <TableCell>{c.discount_type === "percent" ? `${c.discount_value}%` : `₹${c.discount_value / 100}`}</TableCell>
          <TableCell>{c.used_count}/{c.usage_limit ?? "∞"}</TableCell>
          <TableCell><Chip size="small" label={c.source} /></TableCell>
          <TableCell>{c.expires_at ? c.expires_at.slice(0, 10) : "—"}</TableCell>
        </TableRow>))}</TableBody>
    </Table></TableContainer>
  </Box>);
};

export const WebsiteAdmin = () => {
  const { user } = useAuth();
  const canWrite = user?.role === "super_admin" || user?.role === "admin";
  const [tab, setTab] = useState(0);
  return (
    <Box>
      <PageHeader title="Website Admin" subtitle="Sweetable storefront: pack prices, delivery & COD, reviews and photos." />
      {!canWrite && <Alert severity="info" sx={{ mb: 2 }}>Read-only for your role. Changes need admin.</Alert>}
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto" sx={{ mb: 2 }}>
        <Tab label="Packs & Prices" /><Tab label="Delivery & COD" /><Tab label="Reviews" /><Tab label="Photos" /><Tab label="Customer Coupons" />
      </Tabs>
      {tab === 0 && <PacksTab canWrite={canWrite} />}
      {tab === 1 && <SettingsTab canWrite={canWrite} />}
      {tab === 2 && <ReviewsTab canWrite={canWrite} />}
      {tab === 3 && <MediaTab canWrite={canWrite} />}
      {tab === 4 && <CustomerCouponsTab canWrite={canWrite} />}
    </Box>
  );
};
