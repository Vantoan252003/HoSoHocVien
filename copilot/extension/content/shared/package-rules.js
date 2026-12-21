// Loads the shared package rules from the Copilot server once per page (GET /api/luat-goi), retrying while it is down.
// 15/12 thầy: new packages (DH, TH) come from copilot/data/luat-goi.json, never from a list in the extension.

import { callCopilotApi } from "./api.js";
import { requestRender } from "./app-state.js";
import { setPackageRules } from "./constants.js";

const RETRY_MS = 30e3;
let loading = null;

export function loadPackageRules() {
  if (loading) return loading;
  loading = callCopilotApi("/api/luat-goi").then((answer) => {
    if (setPackageRules(answer)) {
      requestRender();
      return true;
    }
    loading = null;
    setTimeout(loadPackageRules, RETRY_MS);
    return false;
  });
  return loading;
}
