"use client";

type AppEntry = { name:string; group:string; summary:string; module:string; moduleName:string; state:"Workspace connected"|"Blueprint available"; };

const apps:AppEntry[] = [
  {name:"Stock Insight Pro",group:"Finance",summary:"Stock research, opportunity screening and portfolio analysis.",module:"wealth",moduleName:"Wealth Empire",state:"Workspace connected"},
  {name:"Android Super App",group:"Product",summary:"Mobile-first application concepts and product workspace.",module:"factory",moduleName:"AI App Factory",state:"Blueprint available"},
  {name:"Build Brain AI System",group:"AI & Automation",summary:"AI-assisted planning, systems design and build workflows.",module:"ai",moduleName:"AI Assistant",state:"Blueprint available"},
  {name:"Build Emergency Alert System",group:"Safety",summary:"Emergency response, alerts and escalation workflow concepts.",module:"automations",moduleName:"Automations",state:"Blueprint available"},
  {name:"Crash-Proof",group:"Reliability",summary:"Resilience, recovery and operational continuity concepts.",module:"settings",moduleName:"Settings",state:"Blueprint available"},
  {name:"Crime Tracker",group:"Research",summary:"Incident tracking and geographic research concepts.",module:"market",moduleName:"Market Research Lab",state:"Blueprint available"},
  {name:"Digital Resurrection",group:"AI & Automation",summary:"Digital archive and restoration workflow concepts.",module:"factory",moduleName:"AI App Factory",state:"Blueprint available"},
  {name:"Earth Reborn",group:"Research",summary:"Environment, sustainability and impact project concepts.",module:"market",moduleName:"Market Research Lab",state:"Blueprint available"},
  {name:"Mars Dynasty",group:"Simulation",summary:"Long-horizon colony, resource and operations planning.",module:"factory",moduleName:"AI App Factory",state:"Blueprint available"},
  {name:"Mars Ship",group:"Simulation",summary:"Mission, vehicle and systems planning concepts.",module:"factory",moduleName:"AI App Factory",state:"Blueprint available"},
  {name:"Mortgage Empire",group:"Property & Finance",summary:"Mortgage, property and financing workflow concepts.",module:"property",moduleName:"Property Empire",state:"Workspace connected"},
  {name:"OKComputer Orchestrator SaaS",group:"Platform",summary:"Earlier unified orchestration platform and SaaS concepts.",module:"overview",moduleName:"Overview",state:"Workspace connected"},
  {name:"Reality Architect Transformation",group:"Productivity",summary:"Transformation planning, decision support and guided execution.",module:"guides",moduleName:"Guides & Intelligence",state:"Workspace connected"},
  {name:"Sister Shield",group:"Safety",summary:"Personal safety, support and protection workflow concepts.",module:"automations",moduleName:"Automations",state:"Blueprint available"},
  {name:"Orchestrator Pro Complete",group:"Platform",summary:"Expanded Orchestrator product modules and operating model.",module:"overview",moduleName:"Overview",state:"Workspace connected"},
  {name:"Unified Orchestrator Platform",group:"Platform",summary:"Unified workspace architecture and connected module concepts.",module:"overview",moduleName:"Overview",state:"Workspace connected"},
  {name:"Ajayan Printer",group:"Utilities",summary:"Print workflow and document utility concepts.",module:"factory",moduleName:"AI App Factory",state:"Blueprint available"},
];

export default function ApplicationLibrary({onOpen}:{onOpen:(id:string)=>void}) {
  const connected=apps.filter(app=>app.state==="Workspace connected").length;
  return <section className="module-page app-library">
    <div className="library-hero">
      <div><div className="eyebrow">ORCHESTRATOR · APP CATALOG</div><h1>Application Library</h1><p>One home for the 17 legacy application projects. Connected workspaces open directly; remaining archive blueprints are catalogued and mapped to the closest current workspace while their original source code is integrated.</p></div>
      <div className="library-count"><strong>{apps.length}</strong><span>legacy projects</span><small>{connected} mapped to active workspaces</small></div>
    </div>
    <div className="library-summary"><div><strong>{apps.length}</strong><span>Catalogued projects</span></div><div><strong>{connected}</strong><span>Workspace connections</span></div><div><strong>{apps.length-connected}</strong><span>Blueprint integrations remaining</span></div></div>
    <div className="library-grid">{apps.map((app,index)=><article className="library-card" key={app.name}>
      <div className="library-card-top"><span className="library-index">{String(index+1).padStart(2,"0")}</span><span className="library-group">{app.group}</span></div>
      <h3>{app.name}</h3><p>{app.summary}</p>
      <div className="library-card-bottom"><span className={app.state==="Workspace connected"?"library-state connected":"library-state"}>{app.state}</span><button type="button" onClick={()=>onOpen(app.module)}>Open {app.moduleName} ↗</button></div>
    </article>)}</div>
    <div className="library-footnote"><strong>Source-code integration status</strong><p>The archive projects are now represented in the product catalog, but a mapped workspace is not the same as a fully ported application. Original archive code must be reviewed and migrated into the active Vercel app before any blueprint can be marked fully installed. No placeholder card is presented as a finished application.</p></div>
  </section>;
}
