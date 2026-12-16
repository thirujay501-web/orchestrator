"use client";

import { useMemo, useState } from "react";

type SavedRecord = { id:string; title:string; detail:string; status:string; createdAt:string };
type Props = { records: SavedRecord[]; addRecord:(module:string,title:string,detail:string)=>void; removeRecord:(module:string,id:string)=>void };

function citation(author:string,year:string,title:string,url:string,style:string) {
  const a=author.trim()||"Author unknown", y=year.trim()||"n.d.", t=title.trim()||"Untitled source";
  if(style==="MLA 9") return `${a}. "${t}." ${url.trim()||"Source URL not supplied"}.`;
  if(style==="Chicago") return `${a}. "${t}." ${y}. ${url.trim()}.`;
  return `${a}. (${y}). ${t}. ${url.trim()}.`;
}

export default function HREssayStudio({records,addRecord,removeRecord}:Props) {
  const [title,setTitle]=useState("");
  const [course,setCourse]=useState("Human Resource Management");
  const [prompt,setPrompt]=useState("");
  const [thesis,setThesis]=useState("");
  const [outline,setOutline]=useState("Introduction\n\n1. Main argument\n\n2. Evidence and analysis\n\n3. Counterargument / limitations\n\nConclusion");
  const [draft,setDraft]=useState("");
  const [feedback,setFeedback]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [sourceTitle,setSourceTitle]=useState("");
  const [author,setAuthor]=useState("");
  const [year,setYear]=useState("");
  const [url,setUrl]=useState("");
  const [sourceNotes,setSourceNotes]=useState("");
  const [style,setStyle]=useState("APA 7");
  const [query,setQuery]=useState("");

  const essays=records.filter(r=>r.title.startsWith("HR ESSAY | "));
  const sources=records.filter(r=>r.title.startsWith("HR SOURCE | "));
  const visibleSources=useMemo(()=>sources.filter(r=>(r.title+" "+r.detail).toLowerCase().includes(query.toLowerCase())),[sources,query]);
  const words=draft.trim()?draft.trim().split(/\s+/).length:0;

  async function askAI(task:string) {
    setBusy(true);setError("");setFeedback("");
    try {
      const res=await fetch("/api/ai",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:[{role:"user",content:`You are an academic writing coach specializing in Human Resource Management. Help the student learn and produce their own original work. Do not invent sources, quotations, data, legal rules or citations. Clearly flag claims needing evidence. Task: ${task}\nCourse: ${course}\nAssignment: ${prompt}\nWorking title: ${title}\nThesis: ${thesis}\nOutline: ${outline}\nStudent draft: ${draft.slice(0,9000)}\nGive a useful structured response with headings and concrete improvements. For assignment drafting, provide an outline, feedback, or a sample paragraph rather than presenting fabricated research as fact.`} ]})});
      const json=await res.json();
      if(!res.ok) throw new Error(json.error||"AI writing service unavailable.");
      setFeedback(json.answer||"No response received.");
    } catch(e) { setError(e instanceof Error?e.message:"Could not reach writing assistant."); }
    finally { setBusy(false); }
  }

  function saveEssay() {
    if(!title.trim()||!draft.trim()) return;
    addRecord("hr",`HR ESSAY | ${title.trim()}`,JSON.stringify({course,prompt,thesis,outline,draft}),"Draft");
    setFeedback("Essay saved to your HR workspace.");
  }
  function saveSource() {
    if(!sourceTitle.trim()||!url.trim()) return;
    const ref=citation(author,year,sourceTitle,url,style);
    addRecord("hr",`HR SOURCE | ${sourceTitle.trim()}`,JSON.stringify({author,year,url,notes:sourceNotes,citation:ref,style}),"Bookmarked");
    setSourceTitle("");setAuthor("");setYear("");setUrl("");setSourceNotes("");
  }

  return <section className="module-page" style={{display:"grid",gap:16}}>
    <div className="page-heading"><div><div className="eyebrow">STUDY WORKSPACE · HUMAN RESOURCES</div><h1>HR Essay Studio</h1><p>Plan, draft, improve and organize HR assignments with a source library.</p></div><span className="status ready">Workspace active</span></div>
    <div className="settings-grid">
      <article className="surface"><div className="eyebrow">WRITING DESK</div><h3>Essay builder</h3><p>Structure your argument and keep your own draft in one place.</p></article>
      <article className="surface"><div className="eyebrow">RESEARCH LIBRARY</div><h3>{sources.length} bookmarked sources</h3><p>Keep article details, links, notes and formatted reference drafts.</p></article>
    </div>
    <article className="surface" style={{padding:18,display:"grid",gap:10}}>
      <div className="section-head"><div><h3>01 · Assignment workspace</h3><p>Save essays to your private Orchestrator workspace.</p></div><span className="status pending">{words} words</span></div>
      <div className="record-fields"><input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Essay title" aria-label="Essay title"/><select value={course} onChange={e=>setCourse(e.target.value)}><option>Human Resource Management</option><option>Staffing and Selection</option><option>Training and Development</option><option>Compensation and Benefits</option><option>Employment Relations</option><option>Organizational Behaviour</option><option>Other HR course</option></select></div>
      <textarea value={prompt} onChange={e=>setPrompt(e.target.value)} rows={3} placeholder="Paste the assignment question, rubric, required length and instructor requirements…"/>
      <textarea value={thesis} onChange={e=>setThesis(e.target.value)} rows={2} placeholder="Working thesis / central argument…"/>
      <textarea value={outline} onChange={e=>setOutline(e.target.value)} rows={7} placeholder="Essay outline: introduction, arguments, evidence, counterargument and conclusion…"/>
      <textarea value={draft} onChange={e=>setDraft(e.target.value)} rows={14} placeholder="Write or paste your essay draft here. Your draft is not submitted to your school…"/>
      <div className="record-fields" style={{gridTemplateColumns:"repeat(3,minmax(0,1fr))"}}>
        <button className="button-primary" type="button" disabled={busy||!prompt.trim()} onClick={()=>void askAI("Create a detailed essay outline and argument map. Include key HR concepts and identify what evidence I need to research.")}>{busy?"Working…":"Generate outline"}</button>
        <button className="button-secondary" type="button" disabled={busy||!draft.trim()} onClick={()=>void askAI("Review my draft for argument quality, HR concept accuracy, organization, clarity, critical analysis and academic tone. Give actionable feedback, do not rewrite the whole paper.")}>Review my draft</button>
        <button className="button-secondary" type="button" disabled={!title.trim()||!draft.trim()} onClick={saveEssay}>Save essay</button>
      </div>
      {error&&<div className="notice"><strong>Writing assistant unavailable</strong><p>{error}</p></div>}
      {feedback&&<div className="notice"><strong>Writing coach</strong><p style={{whiteSpace:"pre-wrap"}}>{feedback}</p></div>}
    </article>
    <article className="surface" style={{padding:18,display:"grid",gap:10}}>
      <div className="section-head"><div><h3>02 · Research bookmarks & citations</h3><p>Save sources you have personally checked. Citation formatting is a draft to verify against your style guide.</p></div></div>
      <div className="record-fields"><input value={sourceTitle} onChange={e=>setSourceTitle(e.target.value)} placeholder="Article / book / report title"/><input value={author} onChange={e=>setAuthor(e.target.value)} placeholder="Author or organization"/><input value={year} onChange={e=>setYear(e.target.value)} placeholder="Year"/></div>
      <input value={url} onChange={e=>setUrl(e.target.value)} placeholder="https:// source URL" aria-label="Source URL"/>
      <textarea value={sourceNotes} onChange={e=>setSourceNotes(e.target.value)} rows={2} placeholder="Key findings, page numbers, useful quotations (record page numbers), relevance to your argument…"/>
      <div className="record-fields"><select value={style} onChange={e=>setStyle(e.target.value)}><option>APA 7</option><option>MLA 9</option><option>Chicago</option></select><button className="button-primary" type="button" disabled={!sourceTitle.trim()||!url.trim()} onClick={saveSource}>Bookmark source</button></div>
      <div className="records-heading"><div><h3>Saved research library</h3><p>{sources.length} saved source{sources.length===1?"":"s"}</p></div><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search bookmarks…" aria-label="Search bookmarks"/></div>
      {visibleSources.length?visibleSources.map(s=>{
        let data:any={};try{data=JSON.parse(s.detail)}catch{}
        return <div className="record-row" key={s.id}><div className="record-main"><strong>{s.title.replace("HR SOURCE | ","")}</strong><p>{data.author||"Author not recorded"} · {data.year||"n.d."} · {data.style||"APA 7"}</p><p><a href={data.url} target="_blank" rel="noreferrer">{data.url}</a></p><small>{data.citation}</small>{data.notes&&<p>{data.notes}</p>}</div><button className="delete-record" type="button" onClick={()=>removeRecord("hr",s.id)}>Remove</button></div>;
      }):<p className="page-subtitle">No bookmarks yet. Save your first source above.</p>}
    </article>
    <article className="surface" style={{padding:18}}>
      <div className="section-head"><div><h3>03 · Saved HR essays</h3><p>{essays.length} saved essay draft{essays.length===1?"":"s"}</p></div></div>
      {essays.length?essays.map(e=>{
        let d:any={};try{d=JSON.parse(e.detail)}catch{}
        return <div className="record-row" key={e.id}><div className="record-main"><strong>{e.title.replace("HR ESSAY | ","")}</strong><p>{d.course} · {d.draft?.trim().split(/\s+/).length||0} words</p><small>{e.createdAt} · {e.status}</small></div><button className="delete-record" type="button" onClick={()=>removeRecord("hr",e.id)}>Delete</button></div>;
      }):<p className="page-subtitle">No essays saved yet.</p>}
    </article>
    <div className="notice"><strong>Academic integrity and source quality</strong><p>Use AI for planning, feedback and editing support, not to misrepresent generated work as your own. Verify every reference, quotation, page number and HR/legal claim using the original source and your institution's citation guide. This app does not access your school's LMS or submit assignments.</p></div>
  </section>;
}
