import type { NextConfig } from "next";

// Site entièrement privé et personnalisé : toutes les pages sont rendues à la demande.
const nextConfig: NextConfig = {
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
  },
};

export default nextConfig;
