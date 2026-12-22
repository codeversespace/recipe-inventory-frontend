import { Alert, Box, Button, Card, CardContent, CircularProgress, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography, useMediaQuery, useTheme } from "@mui/material";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useInventory, useOrderDemand, useSaleableStock, usePackingMaterials, useAllSupplierPurchases, useBatches, useDeleteIngredient, useDeleteManualStockItem, useDeleteStockItem, useAppSettings, useRecordDamage } from "../hooks/useApi";
import { ConfirmDialog, DamageDialog, DeleteButton, EmptyState, ErrorState, ListItemCard, Money, OverflowMenu, PageHeader, StatusChip, TableSkeleton } from "../components/ui";
import { groupByUnit, purchasesForItem } from "../utils/priceComparison";
import { formatDate } from "../utils/formatDate";
import { DAMAGE_MODULE_ENABLED } from "../config/features";

const cellSx = { py: 0.75, px: 1, fontSize: { xs: "0.875rem", sm: "0.8rem" } };

const formatError = (e: unknown) =>
  (e as any)?.response?.data?.detail || "Could not delete item.";

/** Friendly load-failure message; never present a failed fetch as empty stock. */
const loadErrorMessage = (e: unknown, what: string) => {
  const err = e as any;
  if (err?.code === "ECONNABORTED" || !err?.response) {
    return `Could not load ${what} — the server took too long or could not be reached. Your stock data is safe; please retry.`;
  }
  return err.response?.data?.detail || `Could not load ${what}. Please retry.`;
};

export const Inventory = () => {
  const { data: saleableStock = [], isLoading, error, refetch: refetchSaleable } = useSaleableStock();
  const { data: rawMaterials = [], isLoading: rawMaterialsLoading, error: rawMaterialsError, refetch: refetchRaw } = useInventory();
  const { data: orderDemand = [], isLoading: orderDemandLoading, error: orderDemandError, refetch: refetchDemand } = useOrderDemand();
  const { data: packingMaterials = [], isLoading: packingLoading, error: packingError, refetch: refetchPacking } = usePackingMaterials();
  const { data: allPurchases = [] } = useAllSupplierPurchases();
  const { data: allBatches = [] } = useBatches(200);
  const navigate = useNavigate();
  const deleteIngredient = useDeleteIngredient();
  const deleteManualStock = useDeleteManualStockItem();
  const deleteStockItem = useDeleteStockItem();
  const { data: appSettings = [] } = useAppSettings();
  const deleteEnabled = appSettings.some((s) => s.key === "inventory_delete_enabled" && s.value === "true");
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const [errorMsg, setErrorMsg] = useState("");
  const [alertsOpen, setAlertsOpen] = useState({ shortage: false, reorder: false });
  const [confirmDelete, setConfirmDelete] = useState<{ id: number; name: string; type: "saleable" | "ingredient" | "packing" } | null>(null);
  const [damageTarget, setDamageTarget] = useState<{ kind: "stock_item" | "ingredient" | "manual_stock"; id: number; name: string; qty: number; unit: string } | null>(null);
  const [damageError, setDamageError] = useState("");
  const recordDamage = useRecordDamage();

  const submitDamage = async (payload: { qty: number; reason: string; notes?: string }) => {
    if (!damageTarget) return;
    setDamageError("");
    try {
      const base = { qty: payload.qty, reason: payload.reason, notes: payload.notes };
      if (damageTarget.kind === "stock_item") {
        await recordDamage.mutateAsync({ item_type: "stock_item", stock_item_id: damageTarget.id, ...base });
      } else if (damageTarget.kind === "ingredient") {
        await recordDamage.mutateAsync({ item_type: "ingredient", ingredient_id: damageTarget.id, ...base });
      } else {
        await recordDamage.mutateAsync({ item_type: "manual_stock", manual_stock_id: damageTarget.id, ...base });
      }
      setDamageTarget(null);
    } catch (e: any) {
      setDamageError(e.response?.data?.detail || "Could not record damage.");
      throw e;
    }
  };

  const damageAction = (kind: "stock_item" | "ingredient" | "manual_stock", item: any, qty: number, unit: string) => ({
    label: "Mark damaged",
    onClick: () => { setDamageError(""); setDamageTarget({ kind, id: item.id, name: item.name, qty, unit }); },
  });

  const deleteMsgs = {
    ingredient: (id: number) => deleteIngredient.mutateAsync({ id, force: true }),
    saleable: (id: number) => deleteStockItem.mutateAsync(id),
    packing: (id: number) => deleteManualStock.mutateAsync(id),
  };

  const goCompare = (name: string, source: "ingredient" | "manual") =>
    navigate(`/price-comparison?item=${encodeURIComponent(name)}&source=${source}`);
  const goTracking = (stockItemId: number) =>
    navigate(`/batch-tracking?stockItem=${stockItemId}`);

  /** A saleable row is recipe-prepared when it is linked to a pack type
   * (packed internally); otherwise it was purchased directly. */
  const isProduced = (item: any) => item.pack_type_id != null;

  const batchesForRecipe = (recipeId: number) =>
    allBatches
      .filter((b: any) => b.recipe_id === recipeId)
      .sort((a: any, b: any) => (a.produced_at < b.produced_at ? 1 : -1));

  /** Production snapshot for a recipe-prepared item. */
  const productionSnapshot = (item: any) => {
    const list = item.recipe_id ? batchesForRecipe(item.recipe_id) : [];
    const latest = list[0];
    const producedKg = list.reduce((s: number, b: any) => s + (b.produced_qty || 0), 0);
    return (
      <Box sx={{ mt: 1 }}>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
          Source: Recipe / Production
        </Typography>
        {latest ? (
          <>
            <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", mt: 0.5 }}>
              <Box><Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>Latest Batch</Typography><Typography variant="body2" sx={{ fontWeight: 700 }} className="tnum">#{latest.id} · {formatDate(latest.produced_at)}</Typography></Box>
              <Box><Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>Batches</Typography><Typography variant="body2" className="tnum">{list.length}</Typography></Box>
            </Box>
            <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", mt: 0.5 }}>
              <Box><Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>Produced</Typography><Typography variant="body2" className="tnum">{producedKg} kg</Typography></Box>
              <Box><Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>Available</Typography><Typography variant="body2" sx={{ fontWeight: 700 }} className="tnum">{item.qty} {item.unit}</Typography></Box>
            </Box>
          </>
        ) : (
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
            No production batches recorded for this recipe yet.
          </Typography>
        )}
      </Box>
    );
  };

  /** Primary purchase-price group for an item name (dominant unit). */
  const priceGroup = (name: string) => {
    const groups = groupByUnit(purchasesForItem(allPurchases, name));
    return groups.length > 0 ? groups[0] : null;
  };

  /** Compact purchase-price snapshot for mobile cards. */
  const priceSnapshot = (name: string, source: "ingredient" | "manual", avgCost: number, unit: string) => {
    const group = priceGroup(name);
    if (!group || !group.best || !group.latest) {
      return (
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
          No purchase history
        </Typography>
      );
    }
    return (
      <Box sx={{ mt: 1 }}>
        <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
          <Box><Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>Avg. Cost</Typography><Typography variant="body2" className="tnum"><Money value={avgCost} />/{unit}</Typography></Box>
          <Box><Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>Latest Price</Typography><Typography variant="body2" className="tnum"><Money value={group.latest.price} />/{group.unit}</Typography></Box>
        </Box>
        <Typography variant="body2" sx={{ mt: 0.5 }}>
          Best Supplier <strong>{group.best.supplierName}</strong> · <span className="tnum"><Money value={group.best.latest.price} />/{group.unit}</span>
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
          {group.suppliers.length} supplier{group.suppliers.length === 1 ? "" : "s"} · {group.rows.length} purchase{group.rows.length === 1 ? "" : "s"}
        </Typography>
      </Box>
    );
  };

  const lowItems = rawMaterials.filter((item: any) => item.is_low_stock);
  const shortageItems = orderDemand.filter((d: any) => d.shortage > 0);
  const reorderItems = rawMaterials.filter((item: any) => item.min_stock > 0 && item.on_hand_qty <= item.min_stock);

  const summary: { label: string; value: number | null; tone?: "error" }[] = [
    { label: "Saleable items", value: isLoading || error ? null : saleableStock.length },
    { label: "Raw items", value: rawMaterialsLoading || rawMaterialsError ? null : rawMaterials.length },
    { label: "Low stock", value: rawMaterialsLoading || rawMaterialsError ? null : lowItems.length, tone: lowItems.length > 0 ? "error" : undefined },
    { label: "Shortages", value: orderDemandLoading || orderDemandError ? null : shortageItems.length, tone: shortageItems.length > 0 ? "error" : undefined },
  ];

  const saleableStatus = (item: any) => {
    if (orderDemandLoading) return <CircularProgress size={14} />;
    const demand = orderDemand.find((d: any) => d.stock_item_id === item.id);
    const pendingQty = demand?.total_ordered || 0;
    const shortage = demand?.shortage || 0;
    if (shortage > 0) return <StatusChip status="error" label={`Short by ${shortage}`} />;
    if (pendingQty > 0) return <StatusChip status="info" label={`${pendingQty} ordered`} />;
    return <StatusChip status="success" label="In stock" />;
  };

  const marginChip = (item: any) => {
    if (item.cost_per_unit > 0 && item.unit_price > 0) {
      const margin = ((item.unit_price - item.cost_per_unit) / item.unit_price) * 100;
      const status = margin > 30 ? "success" : margin >= 15 ? "warning" : "error";
      return <StatusChip status={status} label={`${margin.toFixed(0)}% margin`} />;
    }
    return <>—</>;
  };

  const compactAlert = (
    key: "shortage" | "reorder",
    title: string,
    items: any[],
    renderItem: (item: any) => React.ReactNode,
  ) => {
    if (items.length === 0) return null;
    const open = alertsOpen[key];
    const visible = open ? items : items.slice(0, 3);
    return (
      <Alert severity="warning" sx={{ mb: 2 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>{title} ({items.length})</Typography>
        {visible.map(renderItem)}
        {items.length > 3 && (
          <Button size="small" onClick={() => setAlertsOpen((p) => ({ ...p, [key]: !p[key] }))} sx={{ mt: 0.5, minHeight: 44 }}>
            {open ? "Show less" : `Show all ${items.length}`}
          </Button>
        )}
      </Alert>
    );
  };

  return (
    <Box>
      <PageHeader
        title="Inventory"
        subtitle="Purchased saleable goods and packaged production stock appear here. Raw materials are tracked separately below."
      />
      {errorMsg && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErrorMsg("")}>{errorMsg}</Alert>}
      {orderDemandError && !orderDemandLoading && (
        <ErrorState message={loadErrorMessage(orderDemandError, "pending-order demand (shortage figures may be missing)")} onRetry={() => refetchDemand()} />
      )}

      {/* Summary */}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, 1fr)", sm: "repeat(4, 1fr)" }, gap: { xs: 1, sm: 2 }, mb: 2 }}>
        {summary.map((s) => (
          <Card key={s.label} variant="outlined">
            <CardContent sx={{ p: { xs: 1.5, sm: 2 }, "&:last-child": { pb: { xs: 1.5, sm: 2 } } }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: "0.75rem" }}>{s.label}</Typography>
              <Typography variant="h6" sx={{ fontWeight: 700, fontSize: { xs: "1.25rem", sm: "1.5rem" } }} className="tnum" color={s.tone === "error" ? "error.main" : "text.primary"}>
                {s.value === null ? <CircularProgress size={20} /> : s.value}
              </Typography>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Saleable Stock */}
      <Typography variant="h5" sx={{ mb: 1, fontSize: { xs: "1rem", sm: "1.25rem" }, fontWeight: 700 }}>Saleable Inventory</Typography>
      {isLoading ? (
        isMobile ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}><CircularProgress /></Box>
        ) : (
          <TableContainer component={Paper} sx={{ mb: 3, overflowX: "auto" }}>
            <Table size="small"><TableHead><TableRow>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Item</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Qty</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Unit</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700, display: { xs: "none", sm: "table-cell" } }}>Pending Orders</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700, display: { xs: "none", sm: "table-cell" } }}>Production Needed</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Cost</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Price</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Margin</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Actions</TableCell>
            </TableRow></TableHead>
            <TableBody><TableSkeleton rows={4} colSpan={9} /></TableBody>
            </Table>
          </TableContainer>
        )
      ) : error ? (
        <ErrorState message={loadErrorMessage(error, "saleable inventory")} onRetry={() => refetchSaleable()} />
      ) : isMobile ? (
        <Stack spacing={1.5} sx={{ mb: 3 }}>
          {saleableStock.length ? saleableStock.map((item: any) => {
            const demand = orderDemand.find((d: any) => d.stock_item_id === item.id);
            const pendingQty = demand?.total_ordered || 0;
            const shortage = demand?.shortage || 0;
            return (
              <ListItemCard
                key={item.id}
                title={item.name}
                primaryValue={<>{item.qty} <Typography component="span" variant="caption" color="text.secondary">{item.unit}</Typography></>}
                status={orderDemandLoading ? undefined : (shortage > 0 ? { kind: "error", label: `Short by ${shortage}` } : pendingQty > 0 ? { kind: "info", label: `${pendingQty} ordered` } : { kind: "success", label: "In stock" })}
                meta={[
                  { label: "Cost", value: <Money value={item.cost_per_unit} /> },
                  { label: "Price", value: <Money value={item.unit_price} /> },
                  { label: "Margin", value: marginChip(item) },
                  ...(!orderDemandLoading && (pendingQty > 0 || shortage > 0) ? [{ label: "Orders", value: <>{shortage > 0 ? `${shortage} short` : `${pendingQty} ordered`}</> }] : []),
                ]}
                actions={
                  <OverflowMenu
                    actions={[
                      ...(DAMAGE_MODULE_ENABLED ? [damageAction("stock_item", item, item.qty, item.unit)] : []),
                      ...(deleteEnabled ? [{ label: "Delete", onClick: () => setConfirmDelete({ id: item.id, name: item.name, type: "saleable" as const }), danger: true }] : []),
                    ]}
                  />
                }
                onClick={() => (isProduced(item) ? goTracking(item.id) : goCompare(item.name, "manual"))}
              />
            );
          }) : <EmptyState title="No saleable goods in stock." message="Purchased goods and packed production will appear here." />}
        </Stack>
      ) : (
        <>
        <TableContainer component={Paper} sx={{ mb: 3, overflowX: "auto" }}>
          <Table size="small" sx={{ minWidth: 760 }}>
            <TableHead><TableRow>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Item</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Qty</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Unit</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700, display: { xs: "none", sm: "table-cell" } }}>Pending Orders</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700, display: { xs: "none", sm: "table-cell" } }}>Production Needed</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Cost</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Price</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Margin</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Actions</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {saleableStock.length ? saleableStock.map((item: any) => {
                const demand = orderDemand.find((d: any) => d.stock_item_id === item.id);
                const pendingQty = demand?.total_ordered || 0;
                const shortage = demand?.shortage || 0;
                return (
                  <TableRow key={item.id}>
                    <TableCell sx={cellSx}><Button size="small" onClick={() => (isProduced(item) ? goTracking(item.id) : goCompare(item.name, "manual"))} aria-label={isProduced(item) ? `View batch tracking for ${item.name}` : `View price comparison for ${item.name}`} sx={{ textTransform: "none", fontWeight: 600, p: 0.5, minWidth: 0, justifyContent: "flex-start" }}>{item.name}</Button></TableCell>
                    <TableCell sx={{ ...cellSx, fontWeight: 700 }} className="tnum">{item.qty}</TableCell>
                    <TableCell sx={cellSx}>{item.unit}</TableCell>
                    <TableCell sx={{ ...cellSx, display: { xs: "none", sm: "table-cell" } }}>
                      {orderDemandLoading ? <CircularProgress size={14} /> : pendingQty > 0 ? <StatusChip status="info" label={`${pendingQty} ${item.unit}`} /> : "—"}
                    </TableCell>
                    <TableCell sx={{ ...cellSx, display: { xs: "none", sm: "table-cell" } }}>
                      {orderDemandLoading ? <CircularProgress size={14} /> : shortage > 0 ? <StatusChip status="error" label={`${shortage} ${item.unit}`} /> : pendingQty > 0 ? <StatusChip status="success" label="Sufficient" /> : "—"}
                    </TableCell>
                    <TableCell sx={cellSx} className="tnum"><Money value={item.cost_per_unit} /></TableCell>
                    <TableCell sx={cellSx} className="tnum"><Money value={item.unit_price} /></TableCell>
                    <TableCell sx={cellSx}>{marginChip(item)}</TableCell>
                    <TableCell sx={cellSx}>
                      <Box sx={{ display: "flex", gap: 0.5, alignItems: "center" }}>
                        {DAMAGE_MODULE_ENABLED && <Button size="small" onClick={() => { setDamageError(""); setDamageTarget({ kind: "stock_item", id: item.id, name: item.name, qty: item.qty, unit: item.unit }); }} sx={{ minHeight: 32 }} aria-label={`Mark ${item.name} as damaged`}>Damage</Button>}
                        {deleteEnabled && (
                          <DeleteButton
                            label="Delete"
                            itemName={item.name}
                            confirmMessage={`Delete saleable item "${item.name}" and all its purchase history? This cannot be undone.`}
                            onDelete={() => deleteMsgs.saleable(item.id)}
                            onError={(e) => setErrorMsg(formatError(e))}
                          />
                        )}
                      </Box>
                    </TableCell>
                  </TableRow>
                );
              }) : (
                <TableRow>
                  <TableCell colSpan={9} align="center" sx={{ ...cellSx, py: 3 }}><EmptyState title="No saleable goods in stock." message="Purchased goods and packed production will appear here." /></TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>

        {!orderDemandLoading && compactAlert("shortage", "Production needed to fulfill pending orders", shortageItems, (d: any) => (
          <Typography key={d.stock_item_id} variant="caption" sx={{ display: "block" }}>
            {d.stock_item_name}: <strong>{d.shortage}</strong> units short ({d.total_ordered} ordered − {d.stock_available} in stock)
          </Typography>
        ))}
        </>
      )}
      {isMobile && !isLoading && !error && !orderDemandLoading && compactAlert("shortage", "Production needed to fulfill pending orders", shortageItems, (d: any) => (
        <Typography key={d.stock_item_id} variant="caption" sx={{ display: "block" }}>
          {d.stock_item_name}: <strong>{d.shortage}</strong> units short ({d.total_ordered} ordered − {d.stock_available} in stock)
        </Typography>
      ))}

      {/* Raw Materials */}
      <Typography variant="h5" sx={{ mb: 1, fontSize: { xs: "1rem", sm: "1.25rem" }, fontWeight: 700 }}>Raw Materials</Typography>

      {rawMaterialsLoading ? (
        isMobile ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}><CircularProgress /></Box>
        ) : (
          <TableContainer component={Paper} sx={{ overflowX: "auto" }}>
            <Table size="small"><TableHead><TableRow>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Ingredient</TableCell><TableCell sx={{ ...cellSx, fontWeight: 700 }}>Qty</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Unit</TableCell><TableCell sx={{ ...cellSx, fontWeight: 700 }}>Avg cost</TableCell><TableCell sx={{ ...cellSx, fontWeight: 700 }}>Status</TableCell><TableCell sx={{ ...cellSx, fontWeight: 700 }}>Actions</TableCell>
            </TableRow></TableHead>
            <TableBody><TableSkeleton rows={4} colSpan={6} /></TableBody>
            </Table>
          </TableContainer>
        )
      ) : rawMaterialsError ? (
        <ErrorState message={loadErrorMessage(rawMaterialsError, "raw materials")} onRetry={() => refetchRaw()} />
      ) : isMobile ? (
        <Stack spacing={1.5} sx={{ mb: 2 }}>
          {rawMaterials.length ? rawMaterials.map((item: any) => {
            return (
              <ListItemCard
                key={item.id}
                title={item.name}
                primaryValue={<>{item.on_hand_qty} <Typography component="span" variant="caption" color="text.secondary">{item.base_unit}</Typography></>}
                status={{ kind: item.is_low_stock ? "error" : "success", label: item.is_low_stock ? "Low stock" : "In stock" }}
                meta={[
                  { label: "Avg cost", value: <Money value={item.avg_unit_price} /> },
                  { label: "Reorder at", value: <>{item.min_stock > 0 ? `${item.min_stock} ${item.base_unit}` : "—"}</> },
                ]}
                actions={
                  <OverflowMenu
                    actions={[
                      ...(DAMAGE_MODULE_ENABLED ? [damageAction("ingredient", item, item.on_hand_qty, item.base_unit)] : []),
                      ...(deleteEnabled ? [{ label: "Delete", onClick: () => setConfirmDelete({ id: item.id, name: item.name, type: "ingredient" as const }), danger: true }] : []),
                    ]}
                  />
                }
                onClick={() => goCompare(item.name, "ingredient")}
              />
            );
          }) : <EmptyState title="No raw materials recorded." message="Record a raw-material purchase to stock items here." />}
        </Stack>
      ) : (
        <TableContainer component={Paper} sx={{ overflowX: "auto" }}>
          <Table size="small" sx={{ minWidth: 640 }}>
            <TableHead><TableRow>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Ingredient</TableCell><TableCell sx={{ ...cellSx, fontWeight: 700 }}>Qty</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Unit</TableCell><TableCell sx={{ ...cellSx, fontWeight: 700 }}>Avg cost</TableCell><TableCell sx={{ ...cellSx, fontWeight: 700 }}>Status</TableCell><TableCell sx={{ ...cellSx, fontWeight: 700 }}>Actions</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {rawMaterials.length ? rawMaterials.map((item: any) => (
                <TableRow key={item.id}>
                  <TableCell sx={cellSx}><Button size="small" onClick={() => goCompare(item.name, "ingredient")} aria-label={`View price comparison for ${item.name}`} sx={{ textTransform: "none", fontWeight: 600, p: 0.5, minWidth: 0, justifyContent: "flex-start" }}>{item.name}</Button></TableCell>
                  <TableCell sx={{ ...cellSx, fontWeight: 700 }} className="tnum">{item.on_hand_qty}</TableCell>
                  <TableCell sx={cellSx}>{item.base_unit}</TableCell>
                  <TableCell sx={cellSx} className="tnum"><Money value={item.avg_unit_price} /></TableCell>
                  <TableCell sx={cellSx}><StatusChip status={item.is_low_stock ? "error" : "success"} label={item.is_low_stock ? "Low stock" : "In stock"} /></TableCell>
                  <TableCell sx={cellSx}>
                    <Box sx={{ display: "flex", gap: 0.5, alignItems: "center" }}>
                      {DAMAGE_MODULE_ENABLED && <Button size="small" onClick={() => { setDamageError(""); setDamageTarget({ kind: "ingredient", id: item.id, name: item.name, qty: item.on_hand_qty, unit: item.base_unit }); }} sx={{ minHeight: 32 }} aria-label={`Mark ${item.name} as damaged`}>Damage</Button>}
                      {deleteEnabled && (
                        <DeleteButton
                          label="Delete"
                          itemName={item.name}
                          confirmMessage={`Delete "${item.name}" and all its purchase history? This cannot be undone.`}
                          onDelete={() => deleteMsgs.ingredient(item.id)}
                          onError={(e) => setErrorMsg(formatError(e))}
                        />
                      )}
                    </Box>
                  </TableCell>
                </TableRow>
              )) : <TableRow><TableCell colSpan={6} align="center" sx={{ ...cellSx, py: 3 }}><EmptyState title="No raw materials recorded." message="Record a raw-material purchase to stock items here." /></TableCell></TableRow>}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {!rawMaterialsLoading && !rawMaterialsError && compactAlert("reorder", "Reorder needed", reorderItems, (item: any) => {
        const suggestedQty = item.min_stock * 2 - item.on_hand_qty;
        return (
          <Typography key={item.id} variant="caption" sx={{ display: "block" }}>
            {item.name}: <strong>{item.on_hand_qty}</strong> / {item.min_stock} {item.base_unit} — reorder <strong>{suggestedQty.toFixed(1)}</strong> {item.base_unit}
          </Typography>
        );
      })}

      <ConfirmDialog
        open={!!confirmDelete}
        title={`Delete ${confirmDelete?.type === "saleable" ? "saleable item" : confirmDelete?.type === "ingredient" ? "raw material" : "packing material"}`}
        message={`Delete "${confirmDelete?.name}" and all its purchase history? This cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (!confirmDelete) return;
          const fn = deleteMsgs[confirmDelete.type];
          fn(confirmDelete.id).catch((e) => setErrorMsg(formatError(e))).finally(() => setConfirmDelete(null));
        }}
        onCancel={() => setConfirmDelete(null)}
      />
      {DAMAGE_MODULE_ENABLED && damageTarget && (
        <DamageDialog
          open={!!damageTarget}
          onClose={() => { setDamageTarget(null); setDamageError(""); }}
          title={`Mark damaged: ${damageTarget.name}`}
          unit={damageTarget.unit}
          maxQty={damageTarget.qty}
          pending={recordDamage.isPending}
          error={damageError}
          onSubmit={submitDamage}
        />
      )}

      {/* Packing Materials */}
      <Typography variant="h5" sx={{ mt: 3, mb: 1, fontSize: { xs: "1rem", sm: "1.25rem" }, fontWeight: 700 }}>Packing Materials</Typography>
      {packingLoading ? (
        isMobile ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}><CircularProgress /></Box>
        ) : (
          <TableContainer component={Paper} sx={{ overflowX: "auto" }}>
            <Table size="small"><TableHead><TableRow>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Material</TableCell><TableCell sx={{ ...cellSx, fontWeight: 700 }}>Qty</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Unit</TableCell><TableCell sx={{ ...cellSx, fontWeight: 700 }}>Cost</TableCell>
              <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Actions</TableCell>
            </TableRow></TableHead>
            <TableBody><TableSkeleton rows={3} colSpan={5} /></TableBody>
            </Table>
          </TableContainer>
        )
      ) : packingError ? (
        <ErrorState message={loadErrorMessage(packingError, "packing materials")} onRetry={() => refetchPacking()} />
      ) : isMobile ? (
        <Stack spacing={1.5}>
          {packingMaterials.length ? packingMaterials.map((item: any) => {
            return (
              <ListItemCard
                key={item.id}
                title={item.name}
                primaryValue={<>{item.qty} <Typography component="span" variant="caption" color="text.secondary">{item.unit}</Typography></>}
                status={{ kind: item.qty <= 0 ? "error" : "success", label: item.qty <= 0 ? "Out of stock" : "In stock" }}
                meta={[
                  { label: "Unit cost", value: <Money value={item.unit_price} /> },
                ]}
                actions={
                  <OverflowMenu
                    actions={[
                      ...(DAMAGE_MODULE_ENABLED ? [damageAction("manual_stock", item, item.qty, item.unit)] : []),
                      ...(deleteEnabled ? [{ label: "Delete", onClick: () => setConfirmDelete({ id: item.id, name: item.name, type: "packing" as const }), danger: true }] : []),
                    ]}
                  />
                }
                onClick={() => goCompare(item.name, "manual")}
              />
            );
          }) : <EmptyState title="No packing materials recorded." message="Record a packing-material purchase to stock items here." />}
        </Stack>
      ) : (
      <TableContainer component={Paper} sx={{ overflowX: "auto" }}>
        <Table size="small" sx={{ minWidth: 560 }}>
          <TableHead><TableRow>
            <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Material</TableCell><TableCell sx={{ ...cellSx, fontWeight: 700 }}>Qty</TableCell>
            <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Unit</TableCell><TableCell sx={{ ...cellSx, fontWeight: 700 }}>Cost</TableCell>
            <TableCell sx={{ ...cellSx, fontWeight: 700 }}>Actions</TableCell>
          </TableRow></TableHead>
          <TableBody>
            {packingMaterials.length ? packingMaterials.map((item: any) => (
              <TableRow key={item.id}>
                <TableCell sx={{ ...cellSx, fontWeight: 600 }}><Button size="small" onClick={() => goCompare(item.name, "manual")} aria-label={`View price comparison for ${item.name}`} sx={{ textTransform: "none", fontWeight: 600, p: 0.5, minWidth: 0, justifyContent: "flex-start" }}>{item.name}</Button></TableCell>
                <TableCell sx={{ ...cellSx, fontWeight: 700, color: item.qty <= 0 ? "error.main" : "text.primary" }} className="tnum">{item.qty}</TableCell>
                <TableCell sx={cellSx}>{item.unit}</TableCell>
                <TableCell sx={cellSx} className="tnum"><Money value={item.unit_price} /></TableCell>
                <TableCell sx={cellSx}>
                  <Box sx={{ display: "flex", gap: 0.5, alignItems: "center" }}>
                    {DAMAGE_MODULE_ENABLED && <Button size="small" onClick={() => { setDamageError(""); setDamageTarget({ kind: "manual_stock", id: item.id, name: item.name, qty: item.qty, unit: item.unit }); }} sx={{ minHeight: 32 }} aria-label={`Mark ${item.name} as damaged`}>Damage</Button>}
                    {deleteEnabled && (
                      <DeleteButton
                        label="Delete"
                        itemName={item.name}
                        confirmMessage={`Delete packing material "${item.name}" and all its purchase history? This cannot be undone.`}
                        onDelete={() => deleteMsgs.packing(item.id)}
                        onError={(e) => setErrorMsg(formatError(e))}
                      />
                    )}
                  </Box>
                </TableCell>
              </TableRow>
            )) : <TableRow><TableCell colSpan={5} align="center" sx={{ ...cellSx, py: 3 }}><EmptyState title="No packing materials recorded." message="Record a packing-material purchase to stock items here." /></TableCell></TableRow>}
          </TableBody>
        </Table>
      </TableContainer>
      )}
    </Box>
  );
};
