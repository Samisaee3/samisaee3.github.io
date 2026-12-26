// The browser tests against the public site's files (node scripts/build-static.mjs first):
//   npx playwright test -c static.config.ts
import { devices } from "@playwright/test";
import base from "./playwright.config.ts";
import { HOSTED_URL, PORTS } from "./ports.ts";

const exe = process.env.E2E_CHROMIUM;
export default {
  ...base,
  // csp.spec checks the server's per-request policy; static/ checks the one written into the files.
  projects: [{ name: "static", testMatch: /(browser|static)\/.*\.spec\.ts/, testIgnore: /csp\.spec\.ts/, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, baseURL: HOSTED_URL } }],
  use: { ...base.use, ...(exe ? { launchOptions: { executablePath: exe } } : {}) },
  webServer: [{ command: `node ../../scripts/serve-static.mjs ${PORTS.hosted}`, url: HOSTED_URL, reuseExistingServer: false, timeout: 60_000 }],
};
