import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The earlier JSON-based pages and data stay in the repo but are not served.
  async redirects() {
    return ["/dsa", "/questions", "/web-development", "/content/:path*"].map((source) => ({
      source,
      destination: "/",
      permanent: false,
    }));
  },
};

export default nextConfig;
