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
  SNAPTRADE_OWNER_USER_ID?:string;
  APP_WEB_URL?:string;
  VALUEDGE_OAUTH_CLIENT_ID?:string;
  VALUEDGE_TOKEN_ENCRYPTION_KEY?:string;
  TOKEN_ENCRYPTION_KEY?:string;
  APOLLO_API_KEY?:string;
}
