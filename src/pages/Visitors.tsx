import { useState } from "react";
import {
  Alert, Box, Button, Chip, CircularProgress, Paper, Stack, Typography,
} from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";

type Visitor = {
  id: number; started_at: string; duration_sec: number; ip?: string;
  city?: string; region?: string; country?: string; source: string;
  utm_medium?: string; utm_campaign?: string; landing_page?: string;
  pages: string[]; page_count: number; device?: string; browser?: string;
  reached_checkout: boolean; ordered: boolean; returning: boolean;
};

const ist = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata", day: "2-digit", month: "short",
    hour: "2-digit", minute: "2-digit", hour12: true,
  });

const dur = (s: number) =>
  s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m ${s % 60}s`
    : `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;

export const Visitors = () => {
  const [openId, setOpenId] = useState<number | null>(null);
  const { data = [], isLoading, error, refetch } = useQuery<Visitor[], Error>({
    queryKey: ["visitors"],
    queryFn: async () => (await api.get("/admin/storefront/visitors", { params: { limit: 100 } })).data,
    refetchInterval: 60000,
  });

  const today = data.filter((v) =>
    ist(v.started_at).slice(0, 6) === ist(new Date().toISOString()).slice(0, 6)).length;
  const sources = data.reduce<Record<string, number>>((m, v) => {
    m[v.source] = (m[v.source] || 0) + 1; return m;
  }, {});

  return (
    <Box sx={{ p: { xs: 1.5, md: 3 }, maxWidth: 900, mx: "auto" }}>
      <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", mb: 1 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Website Visitors</Typography>
        <Button size="small" variant="outlined" onClick={() => refetch()}>Refresh</Button>
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Who came to sweetable.in, from where, when, and how long they stayed.
        Latest 100 visits, newest first.
      </Typography>

      <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1, mb: 2 }}>
        <Chip label={`Today: ${today}`} color="primary" />
        <Chip label={`Shown: ${data.length}`} />
        {Object.entries(sources).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([s, n]) => (
          <Chip key={s} label={`${s}: ${n}`} variant="outlined" />
        ))}
      </Stack>

      {isLoading && <Box sx={{ display: "grid", placeItems: "center", minHeight: 160 }}><CircularProgress /></Box>}
      {error && <Alert severity="error">Could not load visitors. Please try again.</Alert>}
      {!isLoading && data.length === 0 && (
        <Alert severity="info">No visits recorded yet. New visits will appear here.</Alert>
      )}

      <Stack spacing={1}>
        {data.map((v) => (
          <Paper key={v.id} sx={{ p: 1.5 }}>
            <Stack direction="row" spacing={1}
              sx={{ flexWrap: "wrap", gap: 0.75, alignItems: "center" }}>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>{ist(v.started_at)}</Typography>
              <Chip size="small" label={v.source} color="primary" variant="outlined" />
              <Typography variant="body2">
                {[v.city, v.region, v.country].filter(Boolean).join(", ") || "Location unknown"}
              </Typography>
              <Typography variant="body2" color="text.secondary">{v.ip || ""}</Typography>
              <Chip size="small" label={`${v.device || "?"} · ${v.browser || "?"}`} />
              <Chip size="small" label={`Stayed ${dur(v.duration_sec)}`} />
              <Chip size="small" label={`${v.page_count} page${v.page_count === 1 ? "" : "s"}`} />
              {v.returning && <Chip size="small" label="Returning" color="secondary" />}
              {v.reached_checkout && !v.ordered && <Chip size="small" label="Reached checkout" color="warning" />}
              {v.ordered && <Chip size="small" label="Ordered" color="success" />}
              <Button size="small" onClick={() => setOpenId(openId === v.id ? null : v.id)}>
                {openId === v.id ? "Hide ▲" : "Pages ▼"}
              </Button>
            </Stack>
            {openId === v.id && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                Landed on {v.landing_page || "/"} → {v.pages.join(" → ")}
                {v.utm_campaign ? ` · Campaign: ${v.utm_campaign}` : ""}
              </Typography>
            )}
          </Paper>
        ))}
      </Stack>
    </Box>
  );
};
