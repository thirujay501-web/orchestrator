import { neon } from "@neondatabase/serverless";
import { planPaperAllocation } from "./paper-planner.js";
import type { Env } from "./env";

export async function savePaperSettings(env:Env,userId:string,body:unknown) {
  if (!body || typeof body !== "object") throw new Error("Invalid settings");
  const b=body as {enabled?:unknown;inputs?:unknown};
  if(typeof b.enabled!=="boolean" || !b.inputs || typeof b.inputs!=="object") throw new Error("Invalid settings");
  const inputs=b.inputs as Parameters<typeof planPaperAllocation>[0];
  planPaperAllocation(inputs);
  const clean={cash:inputs.cash,holdings:inputs.holdings,targets:inputs.targets,minTrade:inputs.minTrade??5};
  const sql=neon(env.DATABASE_URL);
  await sql`INSERT INTO wealth_paper_settings(user_id,enabled,inputs) VALUES(${userId},${b.enabled},${JSON.stringify(clean)}::jsonb)
    ON CONFLICT(user_id) DO UPDATE SET enabled=excluded.enabled,inputs=excluded.inputs,updated_at=now()`;
}
export async function readPaper(env:Env,userId:string) {
  const sql=neon(env.DATABASE_URL);
  const settings=await sql`SELECT enabled,inputs,updated_at FROM wealth_paper_settings WHERE user_id=${userId}`;
  const decisions=await sql`SELECT run_day,decision,created_at FROM wealth_paper_decisions WHERE user_id=${userId} ORDER BY run_day DESC LIMIT 30`;
  return {settings:settings[0]??null,decisions};
}
export async function runPaper(env:Env) {
  const sql=neon(env.DATABASE_URL);
  const rows=await sql`SELECT user_id,inputs FROM wealth_paper_settings WHERE enabled=true`;
  for(const row of rows) {
    const decision=planPaperAllocation(row.inputs);
    await sql`INSERT INTO wealth_paper_decisions(user_id,run_day,decision)
      SELECT user_id,(now() AT TIME ZONE 'UTC')::date,${JSON.stringify(decision)}::jsonb
      FROM wealth_paper_settings WHERE user_id=${row.user_id} AND enabled=true
      ON CONFLICT(user_id,run_day) DO NOTHING`;
  }
}
