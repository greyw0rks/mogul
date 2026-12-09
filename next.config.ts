import type { NextConfig } from "next";

const config: NextConfig = { output: "export", trailingSlash: true, reactStrictMode: true, agentRules: false, experimental: { agentUpgrade: false } };
export default config;
