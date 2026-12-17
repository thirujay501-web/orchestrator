import { backendApp } from "@orchestrator/backend";
import type { Env } from "@orchestrator/backend";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function backendEnv(request: Request): Env {
  const requestOrigin = new URL(request.url).origin;
  const appUrl = process.env.APP_WEB_URL
    || process.env.BETTER_AUTH_URL
    || process.env.NEXT_PUBLIC_APP_URL
    || requestOrigin;
  const databaseUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
  const assetsUnavailable = {
    put: async () => { throw new Error("File object storage is not configured for this Vercel deployment."); },
    get: async () => null,
  };
  return {
    ...process.env,
    DATABASE_URL: databaseUrl,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET || process.env.AUTH_SECRET || "",
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL || appUrl,
    ALLOWED_ORIGINS: [process.env.ALLOWED_ORIGINS, appUrl, requestOrigin].filter(Boolean).join(","),
    APP_WEB_URL: appUrl,
    APP_ENV: process.env.VERCEL_ENV || "production",
    SNAPTRADE_ALLOWED_USER_ID: process.env.SNAPTRADE_ALLOWED_USER_ID || process.env.SNAPTRADE_OWNER_USER_ID,
    VALUEDGE_TOKEN_ENCRYPTION_KEY: process.env.VALUEDGE_TOKEN_ENCRYPTION_KEY || process.env.TOKEN_ENCRYPTION_KEY,
    APOLLO_API_KEY: process.env.APOLLO_API_KEY,
    ASSETS: assetsUnavailable,
  } as unknown as Env;
}

async function handle(request: Request) {
  const env = backendEnv(request);
  if (!env.DATABASE_URL) {
    return Response.json({ error: "Database is not configured. Add DATABASE_URL or POSTGRES_URL to the Vercel project." }, { status: 503 });
  }
  if (!env.BETTER_AUTH_SECRET) {
    return Response.json({ error: "BETTER_AUTH_SECRET is missing from the Vercel project environment." }, { status: 503 });
  }
  return backendApp.fetch(request, env);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
