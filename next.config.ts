import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Old links from the earlier dashboard lead to the library.
  async redirects() {
    return ["/dsa", "/questions", "/web-development"].map((source) => ({
      source,
      destination: "/",
      permanent: false,
    }));
  },
};

export default nextConfig;
