import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://10.105.143.50:3000",
    "http://10.116.2.50",
    "http://10.116.2.50:3000",
  ],
};

export default nextConfig;
