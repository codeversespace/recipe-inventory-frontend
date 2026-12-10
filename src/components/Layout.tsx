import * as React from "react";
import {
  AppBar,
  Toolbar,
  IconButton,
  Typography,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  CssBaseline,
  Divider,
  Box,
  Button,
  BottomNavigation,
  BottomNavigationAction,
  Paper,
  Dialog,
  DialogTitle,
  DialogContent,
  TextField,
  InputAdornment,
  Tooltip,
  CircularProgress,
  Avatar,
  Alert,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import {
  Menu as MenuIcon,
  Search as SearchIcon,
  AutoAwesome as AssistantIcon,
  RestartAlt as NewConversationIcon,
  Dashboard as DashboardIcon,
  ShoppingCart as ShoppingCartIcon,
  ReceiptLong as ReceiptIcon,
  People as PeopleIcon,
  Inventory as InventoryIcon,
  CompareArrows as CompareIcon,
  Timeline as BatchTrackingIcon,
  Payments as PaymentsIcon,
  LocalShipping as SupplierIcon,
  Assignment as OrderIcon,
  Settings as SettingsIcon,
  ExpandLess as ExpandLessIcon,
  ExpandMore as ExpandMoreIcon,
  Factory as ProductionIcon,
  ViewQuilt as PackTypeIcon,
  CalendarMonth as SchedulerIcon,
  Science as ScienceIcon,
  MenuBook as RecipesIcon,
  Archive as PackingIcon,
  LightMode as LightModeIcon,
  DarkMode as DarkModeIcon,
  ReportProblem as DamageIcon,
} from "@mui/icons-material";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useThemeMode } from "../contexts/ThemeModeContext";
import { DAMAGE_MODULE_ENABLED } from "../config/features";
import { api } from "../api/client";

const drawerWidth = 240;

type Role = "super_admin" | "admin" | "manager" | "production" | "packing" | "inventory" | "sales" | "viewer";
type NavItem = { text: string; icon: React.ReactNode; to?: string; roles: Role[]; section?: string; children?: { text: string; to: string; roles: Role[] }[] };
const navItems: NavItem[] = [
  { text: "Dashboard", icon: <DashboardIcon />, to: "/", roles: ["super_admin", "admin", "manager", "viewer"], section: "Menu" },
  { text: "Purchases", icon: <ShoppingCartIcon />, to: "/purchases", roles: ["super_admin", "admin", "manager", "inventory"], section: "Supply" },
  { text: "Suppliers", icon: <SupplierIcon />, to: "/suppliers", roles: ["super_admin", "admin", "manager", "inventory"], section: "Supply" },
  { text: "Inventory", icon: <InventoryIcon />, to: "/inventory", roles: ["super_admin", "admin", "manager", "inventory"], section: "Supply" },
  { text: "Price comparison", icon: <CompareIcon />, to: "/price-comparison", roles: ["super_admin", "admin", "manager", "inventory"], section: "Supply" },
  { text: "Batch tracking", icon: <BatchTrackingIcon />, to: "/batch-tracking", roles: ["super_admin", "admin", "manager", "inventory"], section: "Supply" },
  { text: "Damage & Loss", icon: <DamageIcon />, to: "/damage-loss", roles: ["super_admin", "admin", "manager", "inventory", "production"], section: "Supply" },
  { text: "Customers", icon: <PeopleIcon />, to: "/customers", roles: ["super_admin", "admin", "manager", "sales"], section: "Sales" },
  { text: "Sales", icon: <ReceiptIcon />, to: "/sales", roles: ["super_admin", "admin", "manager", "sales"], section: "Sales" },
  { text: "Orders", icon: <OrderIcon />, to: "/orders", roles: ["super_admin", "admin", "manager", "sales", "production"], section: "Sales" },
  { text: "Payments", icon: <PaymentsIcon />, to: "/payments", roles: ["super_admin", "admin", "manager", "sales"], section: "Sales" },
  { text: "Recipes", icon: <RecipesIcon />, to: "/recipes", roles: ["super_admin", "admin", "manager"], section: "Production" },
  { text: "Production", icon: <ProductionIcon />, to: "/production", roles: ["super_admin", "admin", "manager", "production"], section: "Production" },
  { text: "Scheduler", icon: <SchedulerIcon />, to: "/production-scheduler", roles: ["super_admin", "admin", "manager", "production"], section: "Production" },
  { text: "Processing", icon: <ScienceIcon />, to: "/processing", roles: ["super_admin", "admin", "manager", "production"], section: "Production" },
  { text: "Employees", icon: <PeopleIcon />, to: "/employees", roles: ["super_admin", "admin", "manager"], section: "Staff" },
  { text: "Packing", icon: <PackingIcon />, to: "/packing", roles: ["super_admin", "admin", "manager", "packing"], section: "Production" },
  { text: "Pack types", icon: <PackTypeIcon />, to: "/pack-types", roles: ["super_admin", "admin", "manager"], section: "Production" },
  { text: "Admin", icon: <SettingsIcon />, roles: ["super_admin"], section: "Admin", children: [
    { text: "Admin settings", to: "/settings", roles: ["super_admin"] },
  ] },
];

type BottomTab = { label: string; icon: React.ReactNode; to: string };
type SaleDraftAction = {
  type: "sale_draft";
  draft_id: string;
  expires_at: string;
  customer_name: string;
  lines: { item_name: string; quantity: number; unit_price: number; line_total: number; gst_rate: number }[];
  total_amount: number;
  status: "PENDING" | "CONFIRMED" | "CANCELLED" | "EXPIRED";
};
type AssistantMessage = { role: "user" | "assistant"; content: string; action?: SaleDraftAction };
const MORE_TAB: BottomTab = { label: "More", icon: <MenuIcon />, to: "__drawer__" };

/** G5: Role-aware bottom nav — 4 primary destinations + More. */
const roleBottomNav = (role: Role | undefined): BottomTab[] => {
  switch (role) {
    case "inventory":
      return [
        { label: "Purchases", icon: <ShoppingCartIcon />, to: "/purchases" },
        { label: "Suppliers", icon: <SupplierIcon />, to: "/suppliers" },
        { label: "Stock", icon: <InventoryIcon />, to: "/inventory" },
      ];
    case "sales":
      return [
        { label: "Sales", icon: <ReceiptIcon />, to: "/sales" },
        { label: "Customers", icon: <PeopleIcon />, to: "/customers" },
        { label: "Orders", icon: <OrderIcon />, to: "/orders" },
        { label: "Pay", icon: <PaymentsIcon />, to: "/payments" },
      ];
    case "production":
      return [
        { label: "Produce", icon: <ProductionIcon />, to: "/production" },
        { label: "Process", icon: <ScienceIcon />, to: "/processing" },
        { label: "Orders", icon: <OrderIcon />, to: "/orders" },
      ];
    case "packing":
      return [{ label: "Packing", icon: <PackingIcon />, to: "/packing" }];
    case "viewer":
      return [{ label: "Home", icon: <DashboardIcon />, to: "/" }];
    default:
      return [
        { label: "Home", icon: <DashboardIcon />, to: "/" },
        { label: "Purchases", icon: <ShoppingCartIcon />, to: "/purchases" },
        { label: "Stock", icon: <InventoryIcon />, to: "/inventory" },
        { label: "Sales", icon: <ReceiptIcon />, to: "/sales" },
      ];
  }
};

export default function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { mode, toggleMode } = useThemeMode();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [moduleSearchOpen, setModuleSearchOpen] = React.useState(false);
  const [moduleSearch, setModuleSearch] = React.useState("");
  const [assistantOpen, setAssistantOpen] = React.useState(false);
  const [assistantInput, setAssistantInput] = React.useState("");
  const [assistantMessages, setAssistantMessages] = React.useState<AssistantMessage[]>([]);
  const [assistantLoading, setAssistantLoading] = React.useState(false);
  const [assistantError, setAssistantError] = React.useState("");
  const [confirmingDraftId, setConfirmingDraftId] = React.useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const canAccess = (roles: Role[]) => Boolean(user?.role && roles.includes(user.role as Role));
  const visibleNavItems = navItems.filter(
    (item) => canAccess(item.roles) && (DAMAGE_MODULE_ENABLED || item.to !== "/damage-loss")
  );
  const searchableItems = visibleNavItems.flatMap((item) =>
    item.children
      ? item.children
        .filter((child) => canAccess(child.roles))
        .map((child) => ({ text: child.text, to: child.to, section: item.section, icon: item.icon }))
      : item.to
        ? [{ text: item.text, to: item.to, section: item.section, icon: item.icon }]
        : []
  );
  const filteredSearchItems = searchableItems.filter((item) =>
    `${item.text} ${item.section || ""}`.toLowerCase().includes(moduleSearch.trim().toLowerCase())
  );

  React.useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setModuleSearchOpen(true);
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  const closeModuleSearch = () => {
    setModuleSearchOpen(false);
    setModuleSearch("");
  };

  const askAssistant = async (question = assistantInput) => {
    const text = question.trim();
    if (!text || assistantLoading) return;
    const history = assistantMessages;
    setAssistantMessages((current) => [...current, { role: "user", content: text }]);
    setAssistantInput("");
    setAssistantError("");
    setAssistantLoading(true);
    try {
      const { data } = await api.post<{ answer: string; action?: SaleDraftAction }>(
        "/ai/ask",
        { question: text, history },
        { timeout: 45_000 },
      );
      setAssistantMessages((current) => [...current, { role: "assistant", content: data.answer, action: data.action }]);
    } catch (error: any) {
      setAssistantError(error?.response?.data?.detail || "Could not reach the AI assistant. Please try again.");
    } finally {
      setAssistantLoading(false);
    }
  };

  const updateSaleDraft = async (draft: SaleDraftAction, confirm: boolean) => {
    setConfirmingDraftId(draft.draft_id);
    setAssistantError("");
    try {
      if (confirm) {
        const { data } = await api.post<{ sale: { id: number } }>(`/ai/sales/drafts/${draft.draft_id}/confirm`);
        setAssistantMessages((current) => [
          ...current.map((message) => message.action?.draft_id === draft.draft_id
            ? { ...message, action: { ...message.action!, status: "CONFIRMED" as const } }
            : message),
          { role: "assistant", content: `Sale #${data.sale.id} was recorded successfully.` },
        ]);
      } else {
        await api.delete(`/ai/sales/drafts/${draft.draft_id}`);
        setAssistantMessages((current) => current.map((message) => message.action?.draft_id === draft.draft_id
          ? { ...message, action: { ...message.action!, status: "CANCELLED" as const } }
          : message));
      }
    } catch (error: any) {
      setAssistantError(error?.response?.data?.detail || "Could not update the sale draft. Please retry.");
    } finally {
      setConfirmingDraftId("");
    }
  };

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const handleBottomNavChange = (_: any, newValue: string) => {
    if (newValue === "__drawer__") {
      setMobileOpen(true);
    } else {
      navigate(newValue);
    }
  };

  const drawer = (
    <div>
      <Toolbar sx={{ minHeight: { xs: 56, sm: 64 } }}>
        <Typography variant="h6" noWrap sx={{ fontSize: { xs: "0.95rem", sm: "1.1rem" }, fontWeight: 700 }}>
          Recipe Inventory
        </Typography>
      </Toolbar>
      <Divider />
      <List sx={{ px: 0.5 }}>
        {(() => {
          let lastSection = "";
          return visibleNavItems.flatMap((item) => {
            const elements: React.ReactNode[] = [];
            if (item.section && item.section !== lastSection) {
              lastSection = item.section;
              elements.push(
                <Typography key={`section-${item.section}`} variant="caption" sx={{ display: "block", px: 2, pt: 2.5, pb: 0.75, fontSize: "0.6rem", fontWeight: 800, color: "text.secondary", letterSpacing: 1.5, textTransform: "uppercase" }}>
                  {item.section}
                </Typography>
              );
            }
            if (item.children) {
              elements.push(
                <React.Fragment key={item.text}>
                  <ListItemButton onClick={() => setSettingsOpen((open) => !open)} sx={{ borderRadius: 2, mb: 0.5, minHeight: 40 }}>
                    <ListItemIcon sx={{ minWidth: 36 }}>{item.icon}</ListItemIcon>
                    <ListItemText primary={item.text} slotProps={{ primary: { sx: { fontSize: "0.85rem" } } }} />
                    {settingsOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                  </ListItemButton>
                  {settingsOpen && item.children.filter((child) => canAccess(child.roles)).map((child) => (
                    <ListItemButton key={child.to} selected={location.pathname === child.to} sx={{ pl: 7, borderRadius: 2, mb: 0.5, minHeight: 36 }} onClick={() => { navigate(child.to); setMobileOpen(false); }}>
                      <ListItemText primary={child.text} slotProps={{ primary: { sx: { fontSize: "0.8rem" } } }} />
                    </ListItemButton>
                  ))}
                </React.Fragment>
              );
            } else {
              elements.push(
                <ListItemButton key={item.text} selected={location.pathname === item.to} sx={{ borderRadius: 2, mb: 0.5, minHeight: 40 }} onClick={() => { navigate(item.to || "/"); setMobileOpen(false); }}>
                  <ListItemIcon sx={{ minWidth: 36 }}>{item.icon}</ListItemIcon>
                  <ListItemText primary={item.text} slotProps={{ primary: { sx: { fontSize: "0.85rem" } } }} />
                </ListItemButton>
              );
            }
            return elements;
          });
        })()}
      </List>
      <Divider sx={{ my: 1 }} />
      <Box sx={{ px: 2, py: 1 }}>
        <Button fullWidth variant="outlined" color="error" size="small" onClick={() => { logout(); setMobileOpen(false); }}>Logout</Button>
      </Box>
    </div>
  );

  const bottomNavItems = [...roleBottomNav(user?.role as Role | undefined), MORE_TAB];
  const currentBottomNav = bottomNavItems.find((item) => item.to !== "__drawer__" && location.pathname === item.to);

  return (
    <Box sx={{ display: "flex" }}>
      <CssBaseline />
      <AppBar
        position="fixed"
        sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }}
      >
        <Toolbar sx={{ minHeight: { xs: 52, sm: 64 }, px: { xs: 1, sm: 2 } }}>
          <IconButton
            color="inherit"
            edge="start"
            onClick={handleDrawerToggle}
            sx={{ mr: 1, display: { md: "none" }, p: { xs: 1, sm: 1.5 } }}
          >
            <MenuIcon />
          </IconButton>
          <Typography variant="h6" noWrap component="div" sx={{ fontSize: { xs: "0.95rem", sm: "1.25rem" }, fontWeight: 700, flexGrow: 1 }}>
            Recipe Inventory
          </Typography>
          <Tooltip title="Find a module (Ctrl+K)">
            <IconButton
              color="inherit"
              aria-label="Find a module"
              onClick={() => setModuleSearchOpen(true)}
              sx={{ p: 1 }}
            >
              <SearchIcon sx={{ fontSize: "1.2rem" }} />
            </IconButton>
          </Tooltip>
          {canAccess(["super_admin", "admin", "manager", "sales"]) && (
            <Tooltip title="Ask your business assistant">
              <IconButton
                color="inherit"
                aria-label="Ask AI assistant"
                onClick={() => setAssistantOpen(true)}
                sx={{ p: 1 }}
              >
                <AssistantIcon sx={{ fontSize: "1.2rem" }} />
              </IconButton>
            </Tooltip>
          )}
          <IconButton onClick={toggleMode} color="inherit" sx={{ p: 1 }}>
            {mode === "dark" ? <LightModeIcon sx={{ fontSize: "1.2rem" }} /> : <DarkModeIcon sx={{ fontSize: "1.2rem" }} />}
          </IconButton>
          <Typography variant="body2" sx={{ mx: 1, display: { xs: "none", sm: "block" }, fontSize: "0.8rem" }}>{user?.username}</Typography>
          <Button color="inherit" size="small" onClick={logout} sx={{ display: { xs: "none", sm: "inline-flex" }, fontSize: "0.8rem" }}>Logout</Button>
        </Toolbar>
      </AppBar>

      <Box component="nav" sx={{ width: { md: drawerWidth }, flexShrink: { md: 0 } }}>
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={handleDrawerToggle}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: "block", md: "none" },
            "& .MuiDrawer-paper": {
              boxSizing: "border-box",
              width: drawerWidth,
              overflowY: "auto",
              overscrollBehavior: "contain",
              WebkitOverflowScrolling: "touch",
            },
          }}
        >
          {drawer}
        </Drawer>

        <Drawer
          variant="permanent"
          sx={{
            display: { xs: "none", md: "block" },
            "& .MuiDrawer-paper": { boxSizing: "border-box", width: drawerWidth },
          }}
          open
        >
          {drawer}
        </Drawer>
      </Box>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: { xs: 1, sm: 2, md: 3 },
          width: { md: `calc(100% - ${drawerWidth}px)` },
          minWidth: 0,
          overflowX: "hidden",
          pb: { xs: "calc(72px + env(safe-area-inset-bottom))", sm: 3 },
        }}
      >
        <Toolbar sx={{ minHeight: { xs: 52, sm: 64 } }} />
        {children}
      </Box>

      {isMobile && (
        <Paper
          elevation={3}
          data-bottom-nav
          sx={{
            position: "fixed",
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: (theme) => theme.zIndex.drawer + 2,
            borderTop: 1,
            borderColor: "divider",
            paddingBottom: "env(safe-area-inset-bottom)",
          }}
        >
          <BottomNavigation
            showLabels
            value={currentBottomNav ? currentBottomNav.to : false}
            onChange={handleBottomNavChange}
            sx={{ height: 72, "& .MuiBottomNavigationAction-root": { minWidth: "auto", py: 1, fontSize: "0.65rem", "&.Mui-selected": { color: "primary.main" } } }}
          >
            {bottomNavItems.map((item) => (
              <BottomNavigationAction key={item.label} label={item.label} icon={item.icon} value={item.to} />
            ))}
          </BottomNavigation>
        </Paper>
      )}

      <Dialog open={moduleSearchOpen} onClose={closeModuleSearch} fullWidth maxWidth="sm">
        <DialogTitle sx={{ pb: 1 }}>Go to a module</DialogTitle>
        <DialogContent sx={{ px: 2, pb: 2 }}>
          <TextField
            autoFocus
            fullWidth
            placeholder="Search sales, stock, production…"
            value={moduleSearch}
            onChange={(event) => setModuleSearch(event.target.value)}
            slotProps={{
              input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
              endAdornment: (
                <InputAdornment position="end">
                  <Typography variant="caption" color="text.secondary">ESC to close</Typography>
                </InputAdornment>
              ),
              },
            }}
          />
          <List sx={{ mt: 1, maxHeight: 360, overflowY: "auto" }}>
            {filteredSearchItems.length ? filteredSearchItems.map((item) => (
              <ListItemButton
                key={item.to}
                onClick={() => {
                  navigate(item.to);
                  setMobileOpen(false);
                  closeModuleSearch();
                }}
                sx={{ borderRadius: 1, minHeight: 48 }}
              >
                <ListItemIcon sx={{ minWidth: 38 }}>{item.icon}</ListItemIcon>
                <ListItemText primary={item.text} secondary={item.section} />
              </ListItemButton>
            )) : (
              <Typography variant="body2" color="text.secondary" sx={{ px: 1, py: 2 }}>
                No matching modules for your role.
              </Typography>
            )}
          </List>
        </DialogContent>
      </Dialog>

      <Dialog
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        fullWidth
        maxWidth="sm"
        fullScreen={isMobile}
      >
        <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <AssistantIcon color="primary" /> Business assistant
          <Typography variant="caption" color="text.secondary" sx={{ ml: "auto" }}>Read-only</Typography>
          <Tooltip title="New conversation">
            <span>
              <IconButton
                aria-label="New conversation"
                size="small"
                disabled={assistantLoading}
                onClick={() => {
                  setAssistantMessages([]);
                  setAssistantError("");
                  setAssistantInput("");
                }}
              >
                <NewConversationIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </DialogTitle>
        <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 1.5, minHeight: 360 }}>
          <Typography variant="body2" color="text.secondary">
            Ask about today’s sales, month-to-date performance, dues, or recorded damage loss.
          </Typography>
          {!assistantMessages.length && (
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
              {[
                "How were sales today?",
                "Show this month's sales and profit",
                "How much damage loss this month?",
                "What did Rahul buy in the last 30 days?",
              ].map((prompt) => (
                <Button key={prompt} size="small" variant="outlined" onClick={() => askAssistant(prompt)}>
                  {prompt}
                </Button>
              ))}
            </Box>
          )}
          <Box sx={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 1.25, py: 1 }}>
            {assistantMessages.map((message, index) => (
              <Box key={`${index}-${message.role}`} sx={{ display: "flex", flexDirection: "column", alignItems: message.role === "user" ? "flex-end" : "flex-start", gap: 0.75 }}>
                <Box sx={{ display: "flex", justifyContent: message.role === "user" ? "flex-end" : "flex-start", gap: 1, width: "100%" }}>
                  {message.role === "assistant" && <Avatar sx={{ width: 28, height: 28, bgcolor: "primary.main" }}><AssistantIcon fontSize="small" /></Avatar>}
                  <Box sx={{ maxWidth: "85%", px: 1.5, py: 1, borderRadius: 2, bgcolor: message.role === "user" ? "primary.main" : "action.hover", color: message.role === "user" ? "primary.contrastText" : "text.primary", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                    <Typography variant="body2">{message.content}</Typography>
                  </Box>
                </Box>
                {message.action?.type === "sale_draft" && (
                  <Box sx={{ ml: message.role === "assistant" ? 4.5 : 0, width: "min(100%, 440px)", p: 1.5, border: 1, borderColor: "divider", borderRadius: 2 }}>
                    <Typography variant="subtitle2">Sale confirmation · {message.action.status}</Typography>
                    <Typography variant="body2" sx={{ mt: 0.5 }}>Customer: {message.action.customer_name}</Typography>
                    {message.action.lines.map((line, lineIndex) => (
                      <Box key={`${line.item_name}-${lineIndex}`} sx={{ display: "flex", justifyContent: "space-between", gap: 1, mt: 0.5 }}>
                        <Typography variant="body2">
                          {line.quantity} × {line.item_name} @ ₹{line.unit_price}
                          {line.gst_rate > 0 ? ` + GST ${line.gst_rate}%` : ""}
                        </Typography>
                        <Typography variant="body2">₹{line.line_total.toFixed(2)}</Typography>
                      </Box>
                    ))}
                    <Box sx={{ display: "flex", justifyContent: "space-between", mt: 1, pt: 1, borderTop: 1, borderColor: "divider" }}>
                      <Typography sx={{ fontWeight: 700 }}>Total</Typography>
                      <Typography sx={{ fontWeight: 700 }}>₹{message.action.total_amount.toFixed(2)}</Typography>
                    </Box>
                    {message.action.status === "PENDING" && (
                      <Box sx={{ display: "flex", gap: 1, mt: 1.25 }}>
                        <Button
                          size="small"
                          variant="contained"
                          disabled={Boolean(confirmingDraftId)}
                          onClick={() => void updateSaleDraft(message.action!, true)}
                        >
                          {confirmingDraftId === message.action.draft_id ? "Processing…" : "Confirm sale"}
                        </Button>
                        <Button
                          size="small"
                          disabled={Boolean(confirmingDraftId)}
                          onClick={() => void updateSaleDraft(message.action!, false)}
                        >
                          Cancel
                        </Button>
                      </Box>
                    )}
                  </Box>
                )}
              </Box>
            ))}
            {assistantLoading && <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}><CircularProgress size={18} /><Typography variant="body2" color="text.secondary">Checking your business data…</Typography></Box>}
          </Box>
          {assistantError && <Alert severity="error" onClose={() => setAssistantError("")}>{assistantError}</Alert>}
          <Box component="form" onSubmit={(event) => { event.preventDefault(); void askAssistant(); }} sx={{ display: "flex", gap: 1, alignItems: "flex-end" }}>
            <TextField
              fullWidth
              multiline
              maxRows={4}
              label="Ask a question"
              value={assistantInput}
              onChange={(event) => setAssistantInput(event.target.value)}
              disabled={assistantLoading}
            />
            <Button type="submit" variant="contained" disabled={!assistantInput.trim() || assistantLoading} sx={{ minHeight: 52 }}>
              Ask
            </Button>
          </Box>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
