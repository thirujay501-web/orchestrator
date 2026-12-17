export interface Env {
  DATABASE_URL:string;
  BETTER_AUTH_SECRET:string;
  BETTER_AUTH_URL:string;
  ALLOWED_ORIGINS:string;
  APP_ENV:string;
  ASSETS:R2Bucket;
  // Personal SnapTrade credentials must be Worker secrets, never client-side or Vercel-only.
  SNAPTRADE_CLIENT_ID?:string;
  SNAPTRADE_CONSUMER_KEY?:string;
  SNAPTRADE_ALLOWED_USER_ID?:string;
  APP_WEB_URL?:string;
  // Optional ValuEdge MCP OAuth access token. Without it, only public tools may work.
  VALUEDGE_MCP_ACCESS_TOKEN?:string;
}
