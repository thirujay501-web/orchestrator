import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import * as schema from "./db/schema";
import type { Env } from "./env";
export function createAuth(env:Env){
 const sql=neon(env.DATABASE_URL);
 const db=drizzle(sql,{schema});
 return betterAuth({appName:"Orchestrator",baseURL:env.BETTER_AUTH_URL,secret:env.BETTER_AUTH_SECRET,database:drizzleAdapter(db,{provider:"pg",schema}),emailAndPassword:{enabled:true,requireEmailVerification:false},advanced:{ipAddress:{ipAddressHeaders:["cf-connecting-ip"]}},trustedOrigins:env.ALLOWED_ORIGINS.split(",").map(x=>x.trim()).filter(Boolean)});
}
