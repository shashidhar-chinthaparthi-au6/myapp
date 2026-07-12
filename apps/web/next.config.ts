import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";
import path from "path";

// Load env from monorepo root so you only need one .env.local
loadEnvConfig(path.join(__dirname, "../.."));

const nextConfig: NextConfig = {
  transpilePackages: [
    "@myapp/shared",
    "@myapp/db",
    "@myapp/ai",
    "@myapp/crypto",
    "@myapp/git",
    "@myapp/agent",
  ],
};

export default nextConfig;
