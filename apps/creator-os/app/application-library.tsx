"use client";

type AppEntry = { name:string; group:string; summary:string; module:string; moduleName:string; sourceArchive:string; portStatus:"Partial feature port"|"Source archived · port pending"; };

const apps:AppEntry[] = [
  {name:"Stock Insight Pro",group:"Finance",summary:"Stock research, opportunity screening and portfolio analysis.",module:"wealth",moduleName:"Wealth Empire",sourceArchive:"Stock-Insight-Pro.zip",portStatus:"Partial feature port"},
  {name:"Android Super App",group:"Product",summary:"Mobile-first application concepts and product workspace.",module:"factory",moduleName:"AI App Factory",sourceArchive:"Android-Super-App.zip",portStatus:"Source archived · port pending"},
  {name:"Build Brain AI System",group:"AI & Automation",summary:"AI-assisted planning, systems design and build workflows.",module:"ai",moduleName:"AI Assistant",sourceArchive:"Build Brain AI System.zip",portStatus:"Source archived · port pending"},
  {name:"Build Emergency Alert System",group:"Safety",summary:"Emergency response, alerts and escalation workflow concepts.",module:"automations",moduleName:"Automations",sourceArchive:"Build Emergency Alert System.zip",portStatus:"Source archived · port pending"},
  {name:"Crash-Proof",group:"Reliability",summary:"Resilience, recovery and operational continuity concepts.",module:"settings",moduleName:"Settings",sourceArchive:"Crash-Proof.zip",portStatus:"Source archived · port pending"},
  {name:"Crime Tracker",group:"Research",summary:"Incident tracking and geographic research concepts.",module:"market",moduleName:"Market Research Lab",sourceArchive:"Crime-Tracker.zip",portStatus:"Source archived · port pending"},
  {name:"Digital Resurrection",group:"AI & Automation",summary:"Digital archive and restoration workflow concepts.",module:"factory",moduleName:"AI App Factory",sourceArchive:"Digital-Resurrection.zip",portStatus:"Source archived · port pending"},
  {name:"Earth Reborn",group:"Research",summary:"Environment, sustainability and impact project concepts.",module:"market",moduleName:"Market Research Lab",sourceArchive:"Earth-Reborn.zip",portStatus:"Source archived · port pending"},
  {name:"Mars Dynasty",group:"Simulation",summary:"Long-horizon colony, resource and operations planning.",module:"factory",moduleName:"AI App Factory",sourceArchive:"Mars-Dynasty.zip",portStatus:"Source archived · port pending"},
  {name:"Mars Ship",group:"Simulation",summary:"Mission, vehicle and systems planning concepts.",module:"factory",moduleName:"AI App Factory",sourceArchive:"Mars-Ship.zip",portStatus:"Source archived · port pending"},
  {name:"Mortgage Empire",group:"Property & Finance",summary:"Mortgage, property and financing workflow concepts.",module:"property",moduleName:"Property Empire",sourceArchive:"Mortgage-Empire.zip",portStatus:"Partial feature port"},
  {name:"OKComputer Orchestrator SaaS",group:"Platform",summary:"Earlier unified orchestration platform and SaaS concepts.",module:"overview",moduleName:"Overview",sourceArchive:"OKComputer_Orchestrator SaaS (7).zip",portStatus:"Source archived · port pending"},
  {name:"Reality Architect Transformation",group:"Productivity",summary:"Transformation planning, decision support and guided execution.",module:"guides",moduleName:"Guides & Intelligence",sourceArchive:"Reality Architect Transformation.zip",portStatus:"Source archived · port pending"},
  {name:"Sister Shield",group:"Safety",summary:"Personal safety, support and protection workflow concepts.",module:"automations",moduleName:"Automations",sourceArchive:"Sister-Shield.zip",portStatus:"Source archived · port pending"},
  {name:"Orchestrator Pro Complete",group:"Platform",summary:"Expanded Orchestrator product modules and operating model.",module:"overview",moduleName:"Overview",sourceArchive:"orchestrator-pro-complete.zip",portStatus:"Source archived · port pending"},
  {name:"Unified Orchestrator Platform",group:"Platform",summary:"Unified workspace architecture and connected module concepts.",module:"overview",moduleName:"Overview",sourceArchive:"unified-orchestrator-platform.zip",portStatus:"Source archived · port pending"},
  {name:"Ajayan Printer",group:"Utilities",summary:"Print workflow and document utility concepts.",module:"factory",moduleName:"AI App Factory",sourceArchive:"Ajayan-Printer.zip",portStatus:"Source archived · port pending"},
];

export default function ApplicationLibrary({onOpen}:{onOpen:(id:string)=>void}) {
  const mapped=apps.length;
  const partial=apps.filter(app=>app.portStatus==="Partial feature port").length;
  return <section className="module-page app-library">
    <div className="library-hero">
      <div><div className="eyebrow">ORCHESTRATOR · APP CATALOG</div><h1>Application Library</h1><p>One home for all 17 original application archives. Every project is mapped to the closest current Orchestrator workspace, with a direct link to its original ZIP. Standalone runtime ports are tracked separately and are not marked complete prematurely.</p></div>
      <div className="library-count"><strong>{apps.length}</strong><span>legacy projects</span><small>{mapped} mapped to current workspaces</small></div>
    </div>
    <div className="library-summary"><div><strong>{apps.length}</strong><span>Catalogued projects</span></div><div><strong>{mapped}</strong><span>Workspace mappings</span></div><div><strong>{partial}</strong><span>Partial feature ports</span></div></div>
    <div className="library-grid">{apps.map((app,index)=><article className="library-card" key={app.name}>
      <div className="library-card-top"><span className="library-index">{String(index+1).padStart(2,"0")}</span><span className="library-group">{app.group}</span></div>
      <h3>{app.name}</h3><p>{app.summary}</p>
      <div className="library-card-bottom"><span className={app.portStatus==="Partial feature port"?"library-state connected":"library-state"}>{app.portStatus}</span><div className="library-card-actions"><a href={"https://github.com/thirujay501-web/orchestrator/blob/wealth-paper-bot/"+encodeURIComponent(app.sourceArchive)} target="_blank" rel="noopener noreferrer">Original ZIP ↗</a><button type="button" onClick={()=>onOpen(app.module)}>Open {app.moduleName} ↗</button></div></div>
    </article>)}</div>
    <div className="library-footnote"><strong>Source-code integration status</strong><p>All 17 original ZIPs are present in the repository and their source trees have been extracted for review. Workspace mapping does not mean the original application is fully ported: standalone APIs, persistence, authentication and provider dependencies still need to be migrated into the active Vercel app before a project can be marked installed.</p></div>
  </section>;
}
