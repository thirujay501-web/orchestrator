import { NextRequest, NextResponse } from "next/server";

export const revalidate = 300;

type Result = { title:string; url:string; source:string; summary:string; date?:string };

export async function GET(request:NextRequest) {
 const q=(request.nextUrl.searchParams.get("q")||"").trim().slice(0,180);
 if(q.length<2) return NextResponse.json({error:"Enter at least two characters to research."},{status:400});
 const enc=encodeURIComponent(q);
 const tasks=await Promise.allSettled([
  fetch(`https://hn.algolia.com/api/v1/search?query=${enc}&tags=story&hitsPerPage=8`,{next:{revalidate:300}}).then(async r=>{if(!r.ok)throw new Error("Hacker News unavailable");const j=await r.json();return (j.hits||[]).map((x:any):Result=>({title:x.title||x.story_title||"Untitled discussion",url:x.url||`https://news.ycombinator.com/item?id=${x.objectID}`,source:"Hacker News",summary:x.story_text||`${x.points||0} points · ${x.num_comments||0} comments`,date:x.created_at}));}),
  fetch(`https://api.gdeltproject.org/api/v2/doc/doc?query=${enc}&mode=ArtList&format=json&maxrecords=8&sort=HybridRel`,{next:{revalidate:300}}).then(async r=>{if(!r.ok)throw new Error("Global news search unavailable");const j=await r.json();return (j.articles||[]).map((x:any):Result=>({title:x.title||"Untitled article",url:x.url,source:x.domain||"Global news",summary:[x.seendate,x.language,x.sourcecountry].filter(Boolean).join(" · "),date:x.seendate}));}),
  fetch(`https://en.wikipedia.org/w/api.php?action=opensearch&search=${enc}&limit=6&namespace=0&format=json&origin=*`,{next:{revalidate:300}}).then(async r=>{if(!r.ok)throw new Error("Wikipedia search unavailable");const j=await r.json();return (j[1]||[]).map((title:string,i:number):Result=>({title,url:j[3]?.[i]||`https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g,"_"))}`,source:"Wikipedia",summary:j[2]?.[i]||"Background reference; verify claims against primary sources."}));})
 ]);
 const sources=["Hacker News","GDELT global news","Wikipedia"];
 const results:Result[]=tasks.flatMap((t)=>t.status==="fulfilled"?t.value:[]);
 const warnings=tasks.flatMap((t,i)=>t.status==="rejected"?[`${sources[i]} search is temporarily unavailable.`]:[]);
 return NextResponse.json({query:q,fetchedAt:new Date().toISOString(),results,warnings,source:"Hacker News Algolia, GDELT and Wikipedia public search APIs"},{headers:{"Cache-Control":"s-maxage=300, stale-while-revalidate=600"}});
}
