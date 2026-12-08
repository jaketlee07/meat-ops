import type { NextConfig } from "next";
import { privilegedVariableNames } from "./src/privileged-env";

// Build, start, and dev all load this file after the .env files. A privileged
// variable (the service-role key, a database URL, a JWT secret) must never
// reach the app, so print the names, never a value, and stop. Vercel sets
// VERCEL to "1", and there the rule skips the one name src/privileged-env.ts gives.
const leaked = privilegedVariableNames(process.env.VERCEL === "1");
if (leaked.length > 0) {
  console.error(`Refusing to run: privileged variable(s) in the app environment: ${leaked.join(", ")}`);
  process.exit(1);
}

// The app's dates follow APP_TIME_ZONE when it is set (src/lib/app-today.ts).
// A value that is not a time zone name stops build, start, and dev here, before
// any request, and the line never holds the value. On Vercel this file runs at
// build time, and a changed variable reaches only a new build, so the check
// sees every value a deployment runs with.
const appTimeZone = process.env.APP_TIME_ZONE;
if (appTimeZone) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: appTimeZone });
  } catch {
    console.error("Refusing to run: APP_TIME_ZONE is not a time zone name.");
    process.exit(1);
  }
}

const nextConfig: NextConfig = {
  // `next dev` otherwise writes a managed block into AGENTS.md when an agent runs it.
  agentRules: false,
  // Image optimization stays off, so /_next/image answers 404 on this Mac and
  // Vercel's build sets up no image optimizer.
  images: { unoptimized: true },
  // A read sends the photo in a server action. The default 1 MB cannot hold a
  // 4 MB photo, and the 5 MB ceiling is what AC-0012's 4 MB row relies on.
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
  // No page may load inside another page's frame: one press changes a price.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Frame-Options", value: "DENY" },
          // Browsers ignore this on plain http, so local use is unchanged.
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
        ],
      },
    ];
  },
};

export default nextConfig;
