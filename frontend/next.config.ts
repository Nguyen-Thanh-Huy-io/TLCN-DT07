import type { NextConfig } from "next";

const PRODUCTION_ENV = "production";
const isProd = process.env.NODE_ENV === PRODUCTION_ENV;
const devLocalOrigins = isProd
  ? ""
  : " http://localhost:5000 http://127.0.0.1:5000 http://localhost:5001 http://127.0.0.1:5001";

function collectConfiguredApiOrigins(): {
  originsClause: string;
  remotePatterns: NonNullable<NextConfig["images"]>["remotePatterns"];
} {
  const candidates = [
    process.env.NEXT_PUBLIC_API_URL,
    process.env.E2E_BE_URL,
    process.env.BACKEND_INTERNAL_URL,
  ];
  const originSet = new Set<string>();
  const patternMap = new Map<string, { protocol: "http" | "https"; hostname: string; port?: string }>();

  const LOOPBACK_IPV4_HOST = "127.0.0.1";
  const LOCALHOST_HOST = "localhost";
  const registerUrl = (raw?: string) => {
    if (!raw) return;
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return;
      const protocol = parsed.protocol === "https:" ? "https" : "http";
      const hosts = [parsed.hostname];
      if (parsed.hostname === LOOPBACK_IPV4_HOST) hosts.push(LOCALHOST_HOST);
      else if (parsed.hostname === LOCALHOST_HOST) hosts.push(LOOPBACK_IPV4_HOST);

      for (const hostname of hosts) {
        const portSuffix = parsed.port ? `:${parsed.port}` : "";
        const origin = `${protocol}://${hostname}${portSuffix}`;
        originSet.add(origin);
        patternMap.set(origin, {
          protocol,
          hostname,
          ...(parsed.port ? { port: parsed.port } : {}),
        });
      }
    } catch {
      // Bỏ qua giá trị env không phải URL hợp lệ
    }
  };

  for (const candidate of candidates) {
    registerUrl(candidate);
  }

  const origins = Array.from(originSet);
  return {
    originsClause: origins.length > 0 ? ` ${origins.join(" ")}` : "",
    remotePatterns: Array.from(patternMap.values()),
  };
}

const configuredApi = collectConfiguredApiOrigins();
const extraLocalOrigins = `${devLocalOrigins}${configuredApi.originsClause}`;

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"} https://accounts.google.com`,
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  `img-src 'self' data: blob: https://upload.wikimedia.org https://thumb.wikimedia.org https://*.r2.dev https://res.cloudinary.com https://lh3.googleusercontent.com https://hisgo.io.vn https://*.hisgo.io.vn https://img.youtube.com https://i.ytimg.com https://*.tile.openstreetmap.org https://tile.openstreetmap.org https://*.basemaps.cartocdn.com https://server.arcgisonline.com https://tiles.openfreemap.org${extraLocalOrigins}`,
  `media-src 'self' blob: https://*.r2.dev https://res.cloudinary.com https://hisgo.io.vn https://*.hisgo.io.vn${extraLocalOrigins}`,
  `connect-src 'self' ws: wss: https://hisgo.io.vn https://*.hisgo.io.vn https://*.r2.dev https://res.cloudinary.com https://upload.wikimedia.org https://thumb.wikimedia.org https://*.tile.openstreetmap.org https://tile.openstreetmap.org https://nominatim.openstreetmap.org https://*.basemaps.cartocdn.com https://server.arcgisonline.com https://tiles.openfreemap.org https://accounts.google.com https://www.googleapis.com${extraLocalOrigins}`,
  "worker-src 'self' blob:",
  "child-src 'self' blob:",
  "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://accounts.google.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://accounts.google.com",
  "frame-ancestors 'self'",
].join("; ");

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  images: {
    remotePatterns: [
      { protocol: "http", hostname: "localhost", port: "5000" },
      { protocol: "http", hostname: "127.0.0.1", port: "5000" },
      { protocol: "http", hostname: "localhost", port: "5001" },
      { protocol: "http", hostname: "127.0.0.1", port: "5001" },
      { protocol: "https", hostname: "upload.wikimedia.org" },
      { protocol: "https", hostname: "thumb.wikimedia.org" },
      { protocol: "https", hostname: "*.r2.dev" },
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "hisgo.io.vn" },
      { protocol: "https", hostname: "*.hisgo.io.vn" },
      { protocol: "https", hostname: "img.youtube.com" },
      { protocol: "https", hostname: "i.ytimg.com" },
      ...(configuredApi.remotePatterns ?? []),
    ],
  },
  // Cho phép các thiết bị trong mạng nội bộ và ngrok truy cập dev server (HMR / Turbopack)
  allowedDevOrigins: [
    "127.0.0.1",
    "localhost",
    "192.168.1.189",
    "192.168.137.1",
    "headcount-ruby-spearfish.ngrok-free.dev",
    "*.ngrok-free.dev",
    "*.ngrok-free.app",
    "*.ngrok.io",
  ],
  async redirects() {
    return [
      // Trang cá nhân cộng đồng đã gộp vào trang thành viên (định danh "me").
      { source: "/cong-dong/ca-nhan", destination: "/cong-dong/thanh-vien/me", permanent: true },
      { source: "/di-tich", destination: "/danh-muc/di-tich", permanent: true },
      { source: "/su-kien", destination: "/danh-muc/su-kien", permanent: true },
      { source: "/nhan-vat", has: [{ type: "query", key: "nv" }], destination: "/bai-viet/:nv", permanent: true },
      { source: "/nhan-vat", destination: "/danh-muc/nhan-vat", permanent: true },
      { source: "/blog-review", destination: "/review?tab=BLOG", permanent: true },
      { source: "/moderation", destination: "/review?tab=REPORT", permanent: true },
      { source: "/questions", destination: "/quizzes?tab=questions", permanent: true },
      { source: "/chuyen-muc/:slug", destination: "/bai-viet?chuyen-muc=:slug", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
