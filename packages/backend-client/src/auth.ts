import { createAuthClient } from "better-auth/react";
export function createOrchestratorAuthClient(baseURL=process.env.NEXT_PUBLIC_API_URL){
 if(!baseURL) throw new Error("NEXT_PUBLIC_API_URL is not configured");
 return createAuthClient({baseURL});
}
