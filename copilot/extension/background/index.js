// Background service worker entrypoint (Manifest V3 ES module).
import { registerApiProxy } from "./api-proxy.js";
import { registerOpsScheduler } from "./ops/scheduler.js";

registerApiProxy();
registerOpsScheduler();
