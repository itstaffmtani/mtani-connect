import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Native module: jangan di-bundle, biarkan Node yang me-load.
  serverExternalPackages: ["better-sqlite3"],
  poweredByHeader: false,
};

export default nextConfig;
