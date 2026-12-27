// src/App.tsx
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { lazy, Suspense } from "react";
import type { ReactNode } from "react";
import { Box, CircularProgress, Typography } from "@mui/material";
import Layout from "./components/Layout";
import { Login } from "./pages/Login";
import { useAuth } from "./auth/AuthContext";
import { DAMAGE_MODULE_ENABLED } from "./config/features";

const Dashboard = lazy(() => import("./pages/Dashboard").then((module) => ({ default: module.Dashboard })));
const Purchases = lazy(() => import("./pages/Purchases").then((module) => ({ default: module.Purchases })));
const Recipes = lazy(() => import("./pages/Recipes").then((module) => ({ default: module.Recipes })));
const Production = lazy(() => import("./pages/Production").then((module) => ({ default: module.Production })));
const Inventory = lazy(() => import("./pages/Inventory").then((module) => ({ default: module.Inventory })));
const CustomersSales = lazy(() => import("./pages/CustomersSales").then((module) => ({ default: module.CustomersSales })));
const CustomerProfile = lazy(() => import("./pages/CustomerProfile").then((module) => ({ default: module.CustomerProfile })));
const Packing = lazy(() => import("./pages/Packing").then((module) => ({ default: module.Packing })));
const Payments = lazy(() => import("./pages/Payments").then((module) => ({ default: module.Payments })));
const Settings = lazy(() => import("./pages/Settings").then((module) => ({ default: module.Settings })));
const PackTypes = lazy(() => import("./pages/PackTypes").then((module) => ({ default: module.PackTypes })));
const PriceComparison = lazy(() => import("./pages/PriceComparison").then((module) => ({ default: module.PriceComparison })));
const BatchTracking = lazy(() => import("./pages/BatchTracking").then((module) => ({ default: module.BatchTracking })));
const Suppliers = lazy(() => import("./pages/Suppliers").then((module) => ({ default: module.Suppliers })));
const Orders = lazy(() => import("./pages/Orders").then((module) => ({ default: module.Orders })));
const Processing = lazy(() => import("./pages/Processing").then((module) => ({ default: module.Processing })));
const Employees = lazy(() => import("./pages/Employees").then((module) => ({ default: module.Employees })));
const ProductionScheduler = lazy(() => import("./pages/ProductionScheduler").then((module) => ({ default: module.ProductionScheduler })));
const DamageLoss = lazy(() => import("./pages/DamageLoss").then((module) => ({ default: module.DamageLoss })));
const AIAssistant = lazy(() => import("./pages/AIAssistant").then((module) => ({ default: module.AIAssistant })));
const WebsiteOrders = lazy(() => import("./pages/WebsiteOrders").then((module) => ({ default: module.WebsiteOrders })));
const OnlineOrders = lazy(() => import("./pages/OnlineOrders").then((module) => ({ default: module.OnlineOrders })));
const Visitors = lazy(() => import("./pages/Visitors").then((module) => ({ default: module.Visitors })));
const WebsiteAdmin = lazy(() => import("./pages/WebsiteAdmin").then((module) => ({ default: module.WebsiteAdmin })));

type Role = "super_admin" | "admin" | "manager" | "production" | "packing" | "inventory" | "sales" | "viewer";

const roleHome: Record<Role, string> = {
  super_admin: "/",
  admin: "/",
  manager: "/",
  production: "/production",
  packing: "/packing",
  inventory: "/inventory",
  sales: "/sales",
  viewer: "/",
};

function RoleRoute({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user } = useAuth();
  const role = user?.role as Role | undefined;
  return role && roles.includes(role) ? <>{children}</> : <Navigate to={role ? roleHome[role] : "/"} replace />;
}

function AppLoading({ startup = false }: { startup?: boolean }) {
  return (
    <Box sx={{ minHeight: startup ? "100vh" : 320, display: "grid", placeContent: "center", justifyItems: "center", gap: 1.5 }}>
      <CircularProgress size={28} />
      <Typography variant="body2" color="text.secondary">
        {startup ? "Opening Recipe Inventory…" : "Loading module…"}
      </Typography>
    </Box>
  );
}

function App() {
  const { user, loading } = useAuth();
  if (loading) return <AppLoading startup />;
  if (!user) return <Login />;
  return (
    <Router>
        <Layout>
          <Suspense fallback={<AppLoading />}>
            <Routes>
            <Route path="/" element={<RoleRoute roles={["super_admin", "admin", "manager", "viewer"]}><Dashboard /></RoleRoute>} />
            <Route path="/purchases" element={<RoleRoute roles={["super_admin", "admin", "manager", "inventory"]}><Purchases /></RoleRoute>} />
            <Route path="/suppliers" element={<RoleRoute roles={["super_admin", "admin", "manager", "inventory"]}><Suppliers /></RoleRoute>} />
            <Route path="/recipes" element={<RoleRoute roles={["super_admin", "admin", "manager"]}><Recipes /></RoleRoute>} />
            <Route path="/production" element={<RoleRoute roles={["super_admin", "admin", "manager", "production"]}><Production /></RoleRoute>} />
            <Route path="/inventory" element={<RoleRoute roles={["super_admin", "admin", "manager", "inventory"]}><Inventory /></RoleRoute>} />
            <Route path="/price-comparison" element={<RoleRoute roles={["super_admin", "admin", "manager", "inventory"]}><PriceComparison /></RoleRoute>} />
            <Route path="/batch-tracking" element={<RoleRoute roles={["super_admin", "admin", "manager", "inventory"]}><BatchTracking /></RoleRoute>} />
            <Route path="/customers" element={<RoleRoute roles={["super_admin", "admin", "manager", "sales"]}><CustomersSales /></RoleRoute>} />
            <Route path="/sales" element={<RoleRoute roles={["super_admin", "admin", "manager", "sales"]}><CustomersSales /></RoleRoute>} />
            <Route path="/customers/:id" element={<RoleRoute roles={["super_admin", "admin", "manager", "sales"]}><CustomerProfile /></RoleRoute>} />
            <Route path="/packing" element={<RoleRoute roles={["super_admin", "admin", "manager", "packing"]}><Packing /></RoleRoute>} />
            <Route path="/payments" element={<RoleRoute roles={["super_admin", "admin", "manager", "sales"]}><Payments /></RoleRoute>} />
            <Route path="/orders" element={<RoleRoute roles={["super_admin", "admin", "manager", "sales", "production"]}><Orders /></RoleRoute>} />
            <Route path="/processing" element={<RoleRoute roles={["super_admin", "admin", "manager", "production"]}><Processing /></RoleRoute>} />
            <Route path="/employees" element={<RoleRoute roles={["super_admin", "admin", "manager"]}><Employees /></RoleRoute>} />
            <Route path="/production-scheduler" element={<RoleRoute roles={["super_admin", "admin", "manager", "production"]}><ProductionScheduler /></RoleRoute>} />
            <Route path="/pack-types" element={<RoleRoute roles={["super_admin", "admin", "manager"]}><PackTypes /></RoleRoute>} />
            {DAMAGE_MODULE_ENABLED ? (
              <Route path="/damage-loss" element={<RoleRoute roles={["super_admin", "admin", "manager", "inventory", "production"]}><DamageLoss /></RoleRoute>} />
            ) : (
              <Route path="/damage-loss" element={<Navigate to="/" replace />} />
            )}
            <Route path="/settings" element={<RoleRoute roles={["super_admin"]}><Settings /></RoleRoute>} />
            <Route path="/website-orders" element={<RoleRoute roles={["super_admin", "admin", "manager", "sales"]}><WebsiteOrders /></RoleRoute>} />
            <Route path="/visitors" element={<RoleRoute roles={["super_admin", "admin", "manager", "sales"]}><Visitors /></RoleRoute>} />
            <Route path="/online-orders" element={<RoleRoute roles={["super_admin", "admin", "manager", "sales"]}><OnlineOrders /></RoleRoute>} />
            <Route path="/website-admin" element={<RoleRoute roles={["super_admin", "admin", "manager", "sales"]}><WebsiteAdmin /></RoleRoute>} />
            <Route path="/ai-assistant" element={<RoleRoute roles={["super_admin", "admin", "manager", "sales"]}><AIAssistant /></RoleRoute>} />
            </Routes>
          </Suspense>
        </Layout>
      </Router>
  );
}

export default App;
