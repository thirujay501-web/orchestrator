import type { Env } from "./env";

const ISSUER="https://axmttnzfvzsfhcruhmce.supabase.co/auth/v1";
const RESOURCES={"market-data":"https://valuedge.app/mcp/market-data","trading":"https://valuedge.app/mcp/trading"} as const;
type ValuEdgeResource=keyof typeof RESOURCES;
const DEFAULT_CLIENT_ID="ddd49fea-6345-4f66-8687-4735b599e220";
const DEFAULT_APP_URL="https://orchestrator2.vercel.app";

function base64(bytes:Uint8Array){let binary="";for(const b of bytes)binary+=String.fromCharCode(b);return btoa(binary)}
function fromBase64(value:string){const binary=atob(value);return Uint8Array.from(binary,c=>c.charCodeAt(0))}
function base64url(bytes:Uint8Array){return base64(bytes).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}
async function sha256(value:string){return new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value)))}
function clientId(env:Env){return env.VALUEDGE_OAUTH_CLIENT_ID||DEFAULT_CLIENT_ID}
function redirectUri(env:Env){return new URL("/integrations/valuedge/callback",env.APP_WEB_URL||env.BETTER_AUTH_URL||DEFAULT_APP_URL).toString()}
async function encryptionKey(env:Env){
 const configured=env.VALUEDGE_TOKEN_ENCRYPTION_KEY||env.TOKEN_ENCRYPTION_KEY;
 if(!configured)throw new Error("Set VALUEDGE_TOKEN_ENCRYPTION_KEY in Vercel as a 32-byte base64 encryption key.");
 const bytes=fromBase64(configured.trim());
 if(bytes.length!==32)throw new Error("VALUEDGE_TOKEN_ENCRYPTION_KEY (or TOKEN_ENCRYPTION_KEY) must decode to exactly 32 bytes.");
 return crypto.subtle.importKey("raw",bytes,{name:"AES-GCM"},false,["encrypt","decrypt"]);
}
async function encrypt(env:Env,value:string){
 const key=await encryptionKey(env),iv=crypto.getRandomValues(new Uint8Array(12));
 const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(value));
 return base64(iv)+"."+base64(new Uint8Array(encrypted));
}
async function decrypt(env:Env,value:string){
 const [ivPart,dataPart]=value.split(".");
 if(!ivPart||!dataPart)throw new Error("Encrypted ValuEdge credential is malformed.");
 const key=await encryptionKey(env);
 const clear=await crypto.subtle.decrypt({name:"AES-GCM",iv:fromBase64(ivPart)},key,fromBase64(dataPart));
 return new TextDecoder().decode(clear);
}
async function postToken(form:URLSearchParams){
 const response=await fetch(ISSUER+"/oauth/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded","Accept":"application/json"},body:form.toString()});
 const text=await response.text();
 if(!response.ok)throw new Error("ValuEdge OAuth token exchange failed ("+response.status+"). Reconnect ValuEdge and retry.");
 return JSON.parse(text) as Record<string,unknown>;
}

export async function startValuEdgeOAuth(env:Env,sql:any,userId:string,resource:ValuEdgeResource){
 await encryptionKey(env);
 await sql`DELETE FROM valuedge_oauth_states WHERE expires_at<now()`;
 const state=base64url(crypto.getRandomValues(new Uint8Array(32)));
 const verifier=base64url(crypto.getRandomValues(new Uint8Array(64)));
 const challenge=base64url(await sha256(verifier));
 const stateHash=base64url(await sha256(state));
 const verifierCipher=await encrypt(env,verifier);
 await sql`INSERT INTO valuedge_oauth_states(state_hash,user_id,resource,code_verifier_ciphertext,expires_at) VALUES(${stateHash},${userId},${resource},${verifierCipher},now()+interval '10 minutes')`;
 const url=new URL(ISSUER+"/oauth/authorize");
 url.searchParams.set("client_id",clientId(env));
 url.searchParams.set("redirect_uri",redirectUri(env));
 url.searchParams.set("response_type","code");
 url.searchParams.set("scope","openid profile offline_access");
 url.searchParams.set("state",state);
 url.searchParams.set("code_challenge",challenge);
 url.searchParams.set("code_challenge_method","S256");
 url.searchParams.set("resource",RESOURCES[resource]);
 return {url:url.toString(),expiresInSeconds:600};
}

export async function completeValuEdgeOAuth(env:Env,sql:any,code:string,state:string){
 if(code.length>4096||state.length>512)throw new Error("Invalid ValuEdge OAuth callback.");
 const stateHash=base64url(await sha256(state));
 const rows=await sql`SELECT user_id,resource,code_verifier_ciphertext FROM valuedge_oauth_states WHERE state_hash=${stateHash} AND expires_at>now() LIMIT 1`;
 if(!rows.length)throw new Error("ValuEdge OAuth state is invalid or expired. Start the connection again.");
 const row=rows[0],verifier=await decrypt(env,row.code_verifier_ciphertext);
 const form=new URLSearchParams({
  grant_type:"authorization_code",client_id:clientId(env),code,redirect_uri:redirectUri(env),
  code_verifier:verifier,resource:RESOURCES[row.resource as ValuEdgeResource]
 });
 const token=await postToken(form);
 if(typeof token.access_token!=="string"||typeof token.refresh_token!=="string"||typeof token.expires_in!=="number")throw new Error("ValuEdge did not return an access token and refresh token. Reconnect with offline access enabled.");
 const accessCipher=await encrypt(env,token.access_token);
 const refreshCipher=typeof token.refresh_token==="string"?await encrypt(env,token.refresh_token):null;
 const expiresAt=new Date(Date.now()+Math.max(60,token.expires_in-60)*1000).toISOString();
 await sql`INSERT INTO valuedge_oauth_tokens(user_id,resource,access_token_ciphertext,refresh_token_ciphertext,expires_at,scope,updated_at) VALUES(${row.user_id},${row.resource},${accessCipher},${refreshCipher},${expiresAt},${String(token.scope??"")},now()) ON CONFLICT(user_id,resource) DO UPDATE SET access_token_ciphertext=EXCLUDED.access_token_ciphertext,refresh_token_ciphertext=EXCLUDED.refresh_token_ciphertext,expires_at=EXCLUDED.expires_at,scope=EXCLUDED.scope,updated_at=now()`;
 await sql`DELETE FROM valuedge_oauth_states WHERE state_hash=${stateHash}`;
 return {ok:true,userId:row.user_id,resource:row.resource as ValuEdgeResource,expiresAt};
}

export async function getValuEdgeAccessToken(env:Env,sql:any,userId:string,resource:ValuEdgeResource){
 const rows=await sql`SELECT access_token_ciphertext,refresh_token_ciphertext,expires_at FROM valuedge_oauth_tokens WHERE user_id=${userId} AND resource=${resource} LIMIT 1`;
 if(!rows.length)throw new Error("Connect ValuEdge to Orchestrator first.");
 const row=rows[0];
 if(new Date(row.expires_at).getTime()>Date.now()+90*1000)return decrypt(env,row.access_token_ciphertext);
 if(!row.refresh_token_ciphertext)throw new Error("ValuEdge access expired. Reconnect ValuEdge to continue.");
 const refreshToken=await decrypt(env,row.refresh_token_ciphertext);
 const form=new URLSearchParams({grant_type:"refresh_token",client_id:clientId(env),refresh_token:refreshToken,resource:RESOURCES[resource]});
 const token=await postToken(form);
 if(typeof token.access_token!=="string"||typeof token.expires_in!=="number")throw new Error("ValuEdge token refresh response was incomplete. Reconnect ValuEdge.");
 const accessCipher=await encrypt(env,token.access_token);
 const refreshCipher=typeof token.refresh_token==="string"?await encrypt(env,token.refresh_token):row.refresh_token_ciphertext;
 const expiresAt=new Date(Date.now()+Math.max(60,token.expires_in-60)*1000).toISOString();
 await sql`UPDATE valuedge_oauth_tokens SET access_token_ciphertext=${accessCipher},refresh_token_ciphertext=${refreshCipher},expires_at=${expiresAt},updated_at=now() WHERE user_id=${userId}`;
 return token.access_token;
}
