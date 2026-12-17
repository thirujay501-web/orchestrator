import { createAuthClient } from "better-auth/react";
export function createOrchestratorAuthClient(baseURL=typeof window!=="undefined"?window.location.origin:(process.env.NEXT_PUBLIC_APP_URL||process.env.BETTER_AUTH_URL||process.env.NEXT_PUBLIC_API_URL)){
 if(!baseURL) throw new Error("Set NEXT_PUBLIC_APP_URL or BETTER_AUTH_URL for authentication.");
 return createAuthClient({baseURL});
}
