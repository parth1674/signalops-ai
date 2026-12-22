import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  agentRules: false,
  turbopack: { root: process.cwd() },
  experimental: { turbopackPluginRuntimeStrategy: "workerThreads" },
};

export default nextConfig;
