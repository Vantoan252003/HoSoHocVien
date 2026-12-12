// Background service worker entrypoint (Manifest V3 ES module).
import { registerApiProxy } from "./api-proxy.js";
import { registerImageFetch } from "./image-fetch.js";
import { registerOpsScheduler } from "./ops/scheduler.js";
import { registerProfileSiteBridge } from "./profile-site.js";
import { registerSheetSync } from "./sheet-sync.js";

registerApiProxy();
registerProfileSiteBridge();
registerSheetSync();
registerImageFetch();
registerOpsScheduler();
