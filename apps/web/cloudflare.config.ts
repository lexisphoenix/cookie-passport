export default {
  ...(process.env.CLOUDFLARE_ACCOUNT_ID
    ? { accountId: process.env.CLOUDFLARE_ACCOUNT_ID }
    : {}),
  worker: {
    name: "cookiepassport-web",
    entrypoint: "./worker.mjs",
    compatibilityDate: "2026-12-19",
    workersDev: true,
    domains: [
      "cookiepassport.eu",
      "www.cookiepassport.eu",
      "cookiepassport.org",
      "www.cookiepassport.org"
    ],
    observability: {
      enabled: true,
      traces: {
        enabled: true
      }
    }
  }
};
