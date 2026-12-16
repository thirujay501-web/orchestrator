"use client";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

type RecordItem = { id: string; title: string; detail: string; status: string; createdAt: string };
type Store = Record<string, RecordItem[]>;
type CloudRecord = { id: string; record_type: string; title: string; data: Record<string, unknown>; created_at: string; deleted_at: string | null };
const STORAGE_KEY = "orchestrator-workspace-v1";
const BUCKET = "orchestrator-assets";
const APP_KEY: Record<string,string> = { creator:"creator",video:"creator",social:"creator",business:"business",factory:"factory",wealth:"wealth",property:"property",airbnb:"property",turo:"property",automations:"business" };
function getClient(): SupabaseClient | null {
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL, key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url&&key?createClient(url,key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}):null;
}
function readLocal(): Store { try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}") as Store;}catch{return {};} }
function flatten(store:Store) {
  return Object.entries(store).flatMap(([recordType,items])=>(items||[]).map(item=>({id:item.id,record_type:recordType,app_key:APP_KEY[recordType]||"creator",title:item.title,data:{detail:item.detail,status:item.status,createdAt:item.createdAt}})));
}
function mergeRemote(local:Store, rows:CloudRecord[]):Store {
  const merged:Store=Object.fromEntries(Object.entries(local).map(([key,items])=>[key,[...items]]));
  for(const row of rows) {
    for(const key of Object.keys(merged)) merged[key]=(merged[key]||[]).filter(item=>item.id!==row.id);
    if(row.deleted_at) continue;
    const item:RecordItem={id:row.id,title:row.title,detail:String(row.data?.detail||""),status:String(row.data?.status||"Saved"),createdAt:String(row.data?.createdAt||new Date(row.created_at).toLocaleDateString())};
    merged[row.record_type]=[...(merged[row.record_type]||[]),item];
  }
  return merged;
}
export default function CloudBackend() {
  const [client]=useState(getClient);
  const [user,setUser]=useState<User|null>(null);
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [isSignup,setIsSignup]=useState(false);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState("Sign in to enable cloud sync");
  const [error,setError]=useState("");
  const [workspaceId,setWorkspaceId]=useState("");
  const [files,setFiles]=useState<{name:string;id:string}[]>([]);
  const [fileBusy,setFileBusy]=useState(false);
  const syncing=useRef(false);
  const bootstrapped=useRef(false);
  const lastSyncedIds=useRef<Set<string>>(new Set());

  const ensureWorkspace=useCallback(async(current:User)=>{
    if(!client)throw new Error("Supabase is not configured.");
    const existing=await client.from("workspaces").select("id").eq("owner_id",current.id).limit(1).maybeSingle();
    if(existing.error)throw existing.error;
    if(existing.data?.id)return existing.data.id as string;
    const created=await client.from("workspaces").insert({name:"Personal Workspace",slug:`personal-${current.id}`,owner_id:current.id}).select("id").single();
    if(created.error)throw created.error;
    return created.data.id as string;
  },[client]);
  const loadFiles=useCallback(async(current:User)=>{
    if(!client)return;
    const result=await client.storage.from(BUCKET).list(current.id,{limit:50,sortBy:{column:"created_at",order:"desc"}});
    if(result.error){setError(result.error.message);return;}
    setFiles((result.data||[]).map(file=>({name:file.name,id:file.id||file.name})));
  },[client]);

  const syncRecords=useCallback(async(id:string,initial=false)=>{
    if(!client||syncing.current)return;
    syncing.current=true;
    try {
      let local=readLocal();
      if(initial) {
        const remote=await client.from("app_records").select("id,record_type,title,data,created_at,deleted_at").eq("workspace_id",id);
        if(remote.error)throw remote.error;
        const rows=(remote.data||[]) as CloudRecord[];
        lastSyncedIds.current=new Set(rows.filter(row=>!row.deleted_at).map(row=>row.id));
        const merged=mergeRemote(local,rows);
        if(JSON.stringify(merged)!==JSON.stringify(local)) {
          localStorage.setItem(STORAGE_KEY,JSON.stringify(merged));
          window.dispatchEvent(new CustomEvent("orchestrator-cloud-records",{detail:merged}));
          local=merged;
        }
      }
      const records=flatten(local);
      const currentIds=new Set(records.map(record=>record.id));
      const removed=[...lastSyncedIds.current].filter(id=>!currentIds.has(id));
      if(removed.length) {
        const deleted=await client.from("app_records").update({deleted_at:new Date().toISOString()}).in("id",removed).eq("workspace_id",id);
        if(deleted.error)throw deleted.error;
        removed.forEach(recordId=>lastSyncedIds.current.delete(recordId));
      }
      if(records.length) {
        const payload=records.map(record=>({...record,workspace_id:id,created_by:user?.id,deleted_at:null}));
        const saved=await client.from("app_records").upsert(payload,{onConflict:"id"});
        if(saved.error)throw saved.error;
        records.forEach(record=>lastSyncedIds.current.add(record.id));
      }
      setStatus(`Cloud sync active · ${records.length} records`);
    } catch(e) {
      setStatus("Cloud sync needs attention");
      setError(e instanceof Error?e.message:"Cloud sync failed");
    } finally {syncing.current=false;}
  },[client,user]);

  useEffect(()=>{
    if(!client){setStatus("Add Supabase URL and publishable key in Vercel");return;}
    client.auth.getSession().then(({data})=>setUser(data.session?.user??null));
    const {data:listener}=client.auth.onAuthStateChange((_event,session)=>{
      setUser(session?.user??null);
      if(!session?.user){setWorkspaceId("");bootstrapped.current=false;lastSyncedIds.current.clear();setStatus("Signed out · local records remain on this device");}
    });
    return ()=>listener.subscription.unsubscribe();
  },[client]);

  useEffect(()=>{
    if(!client||!user||bootstrapped.current)return;
    let cancelled=false;
    (async()=>{
      setStatus("Connecting secure cloud workspace…");
      try {
        const id=await ensureWorkspace(user);
        if(cancelled)return;
        setWorkspaceId(id);bootstrapped.current=true;
        await syncRecords(id,true);await loadFiles(user);
      } catch(e){setStatus("Cloud connection failed");setError(e instanceof Error?e.message:"Could not connect to cloud storage");}
    })();
    return ()=>{cancelled=true;};
  },[client,user,ensureWorkspace,syncRecords,loadFiles]);

  useEffect(()=>{
    if(!client||!workspaceId||!user)return;
    const channel=client.channel(`workspace-records-${workspaceId}`).on("postgres_changes",{event:"*",schema:"public",table:"app_records",filter:`workspace_id=eq.${workspaceId}`},async()=>{
      const {data,error:loadError}=await client.from("app_records").select("id,record_type,title,data,created_at,deleted_at").eq("workspace_id",workspaceId);
      if(loadError||!data)return;
      const local=readLocal(), rows=data as CloudRecord[], merged=mergeRemote(local,rows);
      lastSyncedIds.current=new Set(rows.filter(row=>!row.deleted_at).map(row=>row.id));
      if(JSON.stringify(merged)!==JSON.stringify(local)){
        localStorage.setItem(STORAGE_KEY,JSON.stringify(merged));
        window.dispatchEvent(new CustomEvent("orchestrator-cloud-records",{detail:merged}));
      }
    }).subscribe();
    const onLocalChange=()=>{void syncRecords(workspaceId);};
    window.addEventListener("orchestrator-records-changed",onLocalChange);
    const timer=window.setInterval(()=>{void syncRecords(workspaceId);},15000);
    return ()=>{window.removeEventListener("orchestrator-records-changed",onLocalChange);window.clearInterval(timer);void client.removeChannel(channel);};
  },[client,workspaceId,user,syncRecords]);

  async function authenticate(event:FormEvent){
    event.preventDefault();if(!client)return;setBusy(true);setError("");
    try{
      const result=isSignup?await client.auth.signUp({email,password}):await client.auth.signInWithPassword({email,password});
      if(result.error)throw result.error;
      if(isSignup&&!result.data.session)setStatus("Check your email to confirm your account, then sign in.");
      else{setUser(result.data.user);setStatus("Signed in · setting up cloud workspace…");}
      setPassword("");
    }catch(e){setError(e instanceof Error?e.message:"Authentication failed");}
    finally{setBusy(false);}
  }
  async function uploadFile(file?:File){
    if(!client||!user||!file)return;
    if(file.size>10*1024*1024){setError("Files must be 10 MB or smaller.");return;}
    setFileBusy(true);setError("");
    const path=`${user.id}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
    const result=await client.storage.from(BUCKET).upload(path,file,{upsert:false});
    if(result.error)setError(result.error.message);else{setStatus("File securely uploaded to private cloud storage");await loadFiles(user);}
    setFileBusy(false);
  }
  async function signOut(){if(!client)return;await client.auth.signOut();setUser(null);}
  return <aside className="cloud-backend-panel" aria-label="Cloud backend">
    <div className="cloud-panel-head"><span className={user?"cloud-dot online":"cloud-dot"}/><strong>{user?"Cloud connected":"Cloud account"}</strong><span className="cloud-panel-status">{status}</span></div>
    {!client?<p className="cloud-hint">Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in Vercel.</p>:user?<>
      <div className="cloud-user"><span>{user.email}</span><button type="button" onClick={signOut}>Sign out</button></div>
      <div className="cloud-tools"><label className="cloud-upload">{fileBusy?"Uploading…":"＋ Upload file"}<input type="file" disabled={fileBusy} onChange={e=>{void uploadFile(e.target.files?.[0]);e.currentTarget.value="";}}/></label><span>{files.length} cloud file{files.length===1?"":"s"} · 10 MB max</span></div>
      {files.length>0&&<ul className="cloud-file-list">{files.slice(0,4).map(file=><li key={file.id}>{file.name}</li>)}</ul>}
    </>:<form className="cloud-auth-form" onSubmit={authenticate}>
      <input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Email address" autoComplete="email" required/>
      <input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Password (8+ characters)" minLength={8} autoComplete={isSignup?"new-password":"current-password"} required/>
      <button type="submit" disabled={busy}>{busy?"Please wait…":isSignup?"Create account":"Sign in"}</button>
      <button className="cloud-switch" type="button" onClick={()=>setIsSignup(value=>!value)}>{isSignup?"Already have an account? Sign in":"Create a free account"}</button>
    </form>}
    {error&&<p className="cloud-error" role="alert">{error}</p>}
    <p className="cloud-footnote">Private database + private file bucket. Signed-in records sync across devices.</p>
  </aside>;
}
