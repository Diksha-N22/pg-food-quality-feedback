import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // sharp is a native module used by the computer-vision module — keep it external
  // so Next.js does not try to bundle its prebuilt binaries.
  serverExternalPackages: ["sharp"],
  experimental: {
    serverActions: {
      // Base64 image payloads are validated and capped server-side at 6 MB.
      bodySizeLimit: "10mb",
    },
  },
};

export default nextConfig;
