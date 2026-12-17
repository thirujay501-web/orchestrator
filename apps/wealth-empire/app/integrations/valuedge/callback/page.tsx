"use client";
import {useEffect,useState} from "react";
import {orchestratorFetch} from "@orchestrator/backend-client";
export default function ValuEdgeCallback(){
 const [message,setMessage]=useState("Completing secure ValuEdge authorization…");
 useEffect(()=>{
  const params=new URLSearchParams(window.location.search);
  const code=params.get("code"),state=params.get("state"),error=params.get("error");
  if(error){setMessage("ValuEdge authorization was not completed. Return to Integrations and try again.");window.setTimeout(()=>window.location.replace("/integrations?valuedge=error"),1200);return;}
  if(!code||!state){setMessage("The authorization callback is missing required information.");return;}
  void orchestratorFetch<{ok:boolean;resource:"market-data"|"trading"}>("/api/integrations/valuedge/callback",{method:"POST",body:JSON.stringify({code,state})})
   .then(result=>{setMessage("ValuEdge connected. Returning to Orchestrator…");window.location.replace("/integrations?valuedge=connected&resource="+result.resource);})
   .catch(e=>{setMessage(e instanceof Error?e.message:"ValuEdge authorization failed. Return to Integrations and retry.");});
 },[]);
 return <main className="shell"><h1>Connecting ValuEdge</h1><p role="status">{message}</p><a href="/integrations">Return to integrations</a></main>;
}
