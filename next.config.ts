import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite (local database) ships WASM and data files that must not be bundled.
  serverExternalPackages: ["@electric-sql/pglite", "anki-apkg-export"],
  experimental: {
    // Written work is uploaded as PDFs (src/lib/storage.ts allows 40 MB each).
    serverActions: { bodySizeLimit: "90mb" },
    proxyClientMaxBodySize: "90mb",
  },
};

export default nextConfig;
