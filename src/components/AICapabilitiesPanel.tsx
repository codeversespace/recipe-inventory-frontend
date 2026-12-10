import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Switch,
  Typography,
} from "@mui/material";
import { api } from "../api/client";

type CapabilityAction = {
  id: string;
  name: string;
  description: string;
  permission: string;
  enabled: boolean;
  roles: string[];
  confirmation: "none" | "explicit" | "strong";
};

type CapabilityModule = {
  id: string;
  name: string;
  enabled: boolean;
  actions: CapabilityAction[];
};

const roleNames: Record<string, string> = {
  super_admin: "Super admin",
  admin: "Admin",
  manager: "Manager",
  sales: "Sales",
  inventory: "Inventory",
  production: "Production",
  packing: "Packing",
  viewer: "Viewer",
};

export function AICapabilitiesPanel() {
  const [modules, setModules] = useState<CapabilityModule[]>([]);
  const [roles, setRoles] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.get("/ai/capabilities")
      .then(({ data }) => {
        setModules(data.modules || []);
        setRoles(data.roles || Object.keys(roleNames));
      })
      .catch((requestError: any) => setError(requestError.response?.data?.detail || "Could not load AI permissions."))
      .finally(() => setLoading(false));
  }, []);

  const updateModule = (moduleId: string, change: Partial<CapabilityModule>) => {
    setModules((current) => current.map((module) => module.id === moduleId ? { ...module, ...change } : module));
    setSaved(false);
  };

  const updateAction = (moduleId: string, actionId: string, change: Partial<CapabilityAction>) => {
    setModules((current) => current.map((module) => module.id !== moduleId ? module : {
      ...module,
      actions: module.actions.map((action) => action.id === actionId ? { ...action, ...change } : action),
    }));
    setSaved(false);
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await api.put("/ai/capabilities", {
        modules: Object.fromEntries(modules.map((module) => [
          module.id,
          {
            enabled: module.enabled,
            actions: Object.fromEntries(module.actions.map((action) => [
              action.id,
              {
                enabled: action.enabled,
                roles: action.roles,
                confirmation: action.confirmation,
              },
            ])),
          },
        ])),
      });
      setSaved(true);
    } catch (requestError: any) {
      setError(requestError.response?.data?.detail || "Could not save AI permissions.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <CircularProgress size={24} />;

  return (
    <Stack spacing={2}>
      <Typography variant="body2" color="text.secondary">
        Configure the currently implemented AI tools. Changes take effect immediately and are enforced by the backend.
        Actions not listed here are not available to the assistant.
      </Typography>
      {error && <Alert severity="error">{error}</Alert>}
      {modules.map((module) => (
        <Card variant="outlined" key={module.id}>
          <CardContent>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{module.name}</Typography>
              <Switch
                checked={module.enabled}
                disabled={module.id === "assistant"}
                onChange={(event) => updateModule(module.id, { enabled: event.target.checked })}
                slotProps={{ input: { "aria-label": `Enable ${module.name}` } }}
              />
            </Box>
            {module.actions.map((action) => (
              <Box
                key={action.id}
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", md: "minmax(220px, 1fr) 150px minmax(180px, 1fr) 140px" },
                  alignItems: "center",
                  gap: 1.5,
                  py: 1,
                  borderTop: 1,
                  borderColor: "divider",
                }}
              >
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{action.name}</Typography>
                  <Typography variant="caption" color="text.secondary">{action.description}</Typography>
                </Box>
                <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                  <Switch
                    size="small"
                    checked={action.enabled}
                    disabled={action.id === "request_clarification"}
                    onChange={(event) => updateAction(module.id, action.id, { enabled: event.target.checked })}
                    slotProps={{ input: { "aria-label": `Enable ${action.name}` } }}
                  />
                  <Typography variant="caption">Enabled</Typography>
                </Box>
                <FormControl size="small">
                  <InputLabel id={`roles-${action.id}`}>Allowed roles</InputLabel>
                  <Select
                    multiple
                    labelId={`roles-${action.id}`}
                    value={action.roles}
                    label="Allowed roles"
                    renderValue={(selected) => selected.map((role) => roleNames[role] || role).join(", ")}
                    onChange={(event) => updateAction(module.id, action.id, {
                      roles: typeof event.target.value === "string" ? event.target.value.split(",") : event.target.value,
                    })}
                  >
                    {roles.map((role) => (
                      <MenuItem value={role} key={role}>{roleNames[role] || role}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <FormControl size="small">
                  <InputLabel id={`confirm-${action.id}`}>Confirmation requirement</InputLabel>
                  <Select
                    labelId={`confirm-${action.id}`}
                    value={action.confirmation}
                    label="Confirmation requirement"
                    disabled
                  >
                    <MenuItem value="none">Not required (read-only)</MenuItem>
                    <MenuItem value="explicit">Explicit user confirmation</MenuItem>
                  </Select>
                </FormControl>
              </Box>
            ))}
          </CardContent>
        </Card>
      ))}
      <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
        <Button variant="contained" onClick={() => void save()} disabled={saving}>
          {saving ? "Saving…" : "Save AI permissions"}
        </Button>
        {saved && <Typography variant="body2" color="success.main">Saved; changes are active.</Typography>}
      </Box>
    </Stack>
  );
}
