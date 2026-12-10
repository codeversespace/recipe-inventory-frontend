// Build-time feature flags.
// CRA only exposes REACT_APP_* variables to the browser.
// Damage tracking is temporarily disabled; set REACT_APP_DAMAGE_MODULE_ENABLED=true
// and rebuild the frontend to show the module again.
export const DAMAGE_MODULE_ENABLED =
  (process.env.REACT_APP_DAMAGE_MODULE_ENABLED || "").toLowerCase() === "true" ||
  process.env.REACT_APP_DAMAGE_MODULE_ENABLED === "1";
