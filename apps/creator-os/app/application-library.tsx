"use client";

type AppEntry = { name:string; group:string; summary:string; module:string; moduleName:string; sourceArchive:string; portStatus:"Partial feature port"|"Prototype installed · backend pending"|"Source archived · port pending"; previewPath?:string; };

const apps:AppEntry[] = [
  {name:"Stock Insight Pro",group:"Finance",summary:"Stock dashboard, watchlist, market trends, trading signals and portfolio research.",module:"wealth",moduleName:"Wealth Empire",sourceArchive:"Stock-Insight-Pro.zip",portStatus:"Partial feature port"},
  {name:"Android Super App",group:"Product",summary:"Expo mobile companion app with a separate server and mobile-first workflows.",module:"factory",moduleName:"AI App Factory",sourceArchive:"Android-Super-App.zip",portStatus:"Source archived · port pending"},
  {name:"Build Brain AI System",group:"AI & Automation",summary:"AI build-planning and systems-design prototype.",module:"ai",moduleName:"AI Assistant",sourceArchive:"Build Brain AI System.zip",portStatus:"Prototype installed · backend pending",previewPath:"/legacy-apps/build-brain-ai-system/index.html"},
  {name:"Build Emergency Alert System",group:"Safety",summary:"Emergency alert dashboard prototype with response and escalation concepts.",module:"automations",moduleName:"Automations",sourceArchive:"Build Emergency Alert System.zip",portStatus:"Prototype installed · backend pending",previewPath:"/legacy-apps/build-emergency-alert-system/index.html"},
  {name:"Crash-Proof",group:"Reliability",summary:"Crash-test simulations, safety features and incident inquiry workflows.",module:"settings",moduleName:"Settings",sourceArchive:"Crash-Proof.zip",portStatus:"Source archived · port pending"},
  {name:"Crime Tracker",group:"Research",summary:"Case tracking, search filters, case details and statistics.",module:"market",moduleName:"Market Research Lab",sourceArchive:"Crime-Tracker.zip",portStatus:"Source archived · port pending"},
  {name:"Digital Resurrection",group:"AI & Automation",summary:"Digital memorial profiles, spirit directories and AI conversation workflows.",module:"factory",moduleName:"AI App Factory",sourceArchive:"Digital-Resurrection.zip",portStatus:"Source archived · port pending"},
  {name:"Earth Reborn",group:"Research",summary:"Environmental timeline, period data, transport and journey logs.",module:"market",moduleName:"Market Research Lab",sourceArchive:"Earth-Reborn.zip",portStatus:"Source archived · port pending"},
  {name:"Mars Dynasty",group:"Simulation",summary:"Colony management simulation with colonists, family panels and population stats.",module:"factory",moduleName:"AI App Factory",sourceArchive:"Mars-Dynasty.zip",portStatus:"Source archived · port pending"},
  {name:"Mars Ship",group:"Simulation",summary:"Spacecraft, habitat modules, life-support systems and mission phases.",module:"factory",moduleName:"AI App Factory",sourceArchive:"Mars-Ship.zip",portStatus:"Source archived · port pending"},
  {name:"Mortgage Empire",group:"Property & Finance",summary:"Mortgage calculator, property portfolio and investment analysis.",module:"property",moduleName:"Property Empire",sourceArchive:"Mortgage-Empire.zip",portStatus:"Partial feature port"},
  {name:"OKComputer Orchestrator SaaS",group:"Platform",summary:"Python-based SaaS orchestration platform with API and deployment infrastructure.",module:"overview",moduleName:"Overview",sourceArchive:"OKComputer_Orchestrator SaaS (7).zip",portStatus:"Source archived · port pending"},
  {name:"Reality Architect Transformation",group:"Productivity",summary:"Guided transformation and decision-support prototype.",module:"guides",moduleName:"Guides & Intelligence",sourceArchive:"Reality Architect Transformation.zip",portStatus:"Prototype installed · backend pending",previewPath:"/legacy-apps/reality-architect-transformation/index.html"},
  {name:"Sister Shield",group:"Safety",summary:"Pledges, family support tips, badges and encouragement workflows.",module:"automations",moduleName:"Automations",sourceArchive:"Sister-Shield.zip",portStatus:"Source archived · port pending"},
  {name:"Orchestrator Pro Complete",group:"Platform",summary:".NET Orchestrator platform source with core and infrastructure projects.",module:"overview",moduleName:"Overview",sourceArchive:"orchestrator-pro-complete.zip",portStatus:"Source archived · port pending"},
  {name:"Unified Orchestrator Platform",group:"Platform",summary:"Unified platform source with application and service architecture.",module:"overview",moduleName:"Overview",sourceArchive:"unified-orchestrator-platform.zip",portStatus:"Source archived · port pending"},
  {name:"Ajayan Printer",group:"Utilities",summary:"Print-production workspace with apparel visualization, machine fleet, hardware and HVAC controls.",module:"factory",moduleName:"AI App Factory",sourceArchive:"Ajayan-Printer.zip",portStatus:"Source archived · port pending"},
];

export default function ApplicationLibrary({onOpen}:{onOpen:(id:string)=>void}) {
  const partial=apps.filter(app=>app.portStatus==="Partial feature port").length;
  const prototypes=apps.filter(app=>Boolean(app.previewPath)).length;
  const awaiting=apps.filter(app=>app.portStatus==="Source archived · port pending").length;
  return <section className="module-page app-library">
    <div className="library-hero">
      <div><div className="eyebrow">ORCHESTRATOR · APP CATALOG</div><h1>Application Library</h1><p>One home for all 17 original application archives. Each project is mapped to its closest Orchestrator workspace, with its original source archive and an honest integration status.</p></div>
      <div className="library-count"><strong>{apps.length}</strong><span>legacy projects</span><small>{apps.length} mapped to current workspaces</small></div>
    </div>
    <div className="library-summary"><div><strong>{apps.length}</strong><span>Source archives</span></div><div><strong>{prototypes}</strong><span>Frontend prototypes</span></div><div><strong>{partial}</strong><span>Partial feature ports</span></div><div><strong>{awaiting}</strong><span>Awaiting full port</span></div></div>
    <div className="library-grid">{apps.map((app,index)=><article className="library-card" key={app.name}>
      <div className="library-card-top"><span className="library-index">{String(index+1).padStart(2,"0")}</span><span className="library-group">{app.group}</span></div>
      <h3>{app.name}</h3><p>{app.summary}</p>
      <div className="library-card-bottom"><span className="library-state">{app.portStatus}</span><div className="library-card-actions">{app.previewPath?<a href={app.previewPath} target="_blank" rel="noopener noreferrer">Launch prototype ↗</a>:null}<a href={"https://github.com/thirujay501-web/orchestrator/blob/wealth-paper-bot/"+encodeURIComponent(app.sourceArchive)} target="_blank" rel="noopener noreferrer">Original ZIP ↗</a><button type="button" onClick={()=>onOpen(app.module)}>Open {app.moduleName} ↗</button></div></div>
    </article>)}</div>
    <div className="library-footnote"><strong>Source-code integration status</strong><p>All 17 ZIP archives are preserved in the repository. Three Figma/Vite projects are extracted and built as interactive frontend prototypes; Stock Insight Pro and Mortgage Empire have partial workflow ports. The other 12 archives are not standalone apps in this deployment yet. They still require individual dependency remediation, runtime/API integration, authentication, persistence and end-to-end validation. No archive is labelled fully ported until those checks pass. Full standalone runtime ports currently: 0 of 17.</p></div>
  </section>;
}
