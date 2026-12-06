import type { NextConfig } from "next";
import bundleAnalyzer from "@next/bundle-analyzer";

/* v11 — بسته‌شکافی:
   اجرای تحلیل حجم بسته:  ANALYZE=true bun run build
   گزارش در .next/analyze/*.html باز می‌شود تا سنگین‌ترین وابستگی‌ها مشخص شوند */
const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
  analyzerMode: "static",
  reportFilename: "../analyze/<name>.html",
});

const nextConfig: NextConfig = {
  output: "standalone",
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  /* v13 — فقط آیکون‌های واقعاً import‌شده وارد بسته می‌شوند (web.dev/nextjs bundling)
     یکی از سریع‌ترین بردهای حجمی در Next.js */
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
};

export default withBundleAnalyzer(nextConfig);
