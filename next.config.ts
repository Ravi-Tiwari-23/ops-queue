import type { NextConfig } from "next";

const config: NextConfig = {
  serverExternalPackages: ["sql.js", "proper-lockfile"],
  devIndicators: false,
};

export default config;
