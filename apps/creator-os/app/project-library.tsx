"use client";

const archiveRepo = "https://github.com/thirujay501-web/orchestrator2";
const archiveProjects = [
  { name: "Ajayan Printer", category: "Utilities", detail: "Printer workflow / device utility project.", file: "Ajayan-Printer.zip" },
  { name: "Android Super App", category: "Mobile platform", detail: "Large Android application archive; inspect its internal modules before importing.", file: "Android-Super-App.zip" },
  { name: "Build Brain AI System", category: "AI / automation", detail: "AI system and workflow project.", file: "Build Brain AI System.zip" },
  { name: "Build Emergency Alert System", category: "Safety / alerts", detail: "Emergency alert workflow and notification project.", file: "Build Emergency Alert System.zip" },
  { name: "Crash-Proof", category: "Resilience", detail: "Crash-resilience and reliability project.", file: "Crash-Proof.zip" },
  { name: "Crime Tracker", category: "Civic / tracking", detail: "Crime tracking and information project.", file: "Crime-Tracker.zip" },
  { name: "Digital Resurrection", category: "Digital legacy", detail: "Digital legacy and restoration concept.", file: "Digital-Resurrection.zip" },
  { name: "Earth Reborn", category: "Simulation", detail: "Earth-focused simulation / transformation project.", file: "Earth-Reborn.zip" },
  { name: "Mars Dynasty", category: "Simulation", detail: "Mars settlement and civilization project.", file: "Mars-Dynasty.zip" },
  { name: "Mars Ship", category: "Simulation", detail: "Mars spacecraft / mission project.", file: "Mars-Ship.zip" },
  { name: "Mortgage Empire", category: "Finance", detail: "Mortgage and property-finance project.", file: "Mortgage-Empire.zip" },
  { name: "Reality Architect Transformation", category: "Personal development", detail: "Reality-architect and personal transformation project.", file: "Reality Architect Transformation.zip" },
  { name: "Sister Shield", category: "Safety", detail: "Personal safety and protection project.", file: "Sister-Shield.zip" },
  { name: "Stock Insight Pro", category: "Investing", detail: "Stock research and market analysis project.", file: "Stock-Insight-Pro.zip" },
  { name: "Orchestrator Pro Complete", category: "Platform", detail: "Earlier Orchestrator platform archive.", file: "orchestrator-pro-complete.zip" },
  { name: "Unified Orchestrator Platform", category: "Platform", detail: "Earlier unified platform archive.", file: "unified-orchestrator-platform.zip" },
  { name: "Orchestrator SaaS", category: "Platform", detail: "Earlier Orchestrator SaaS archive.", file: "OKComputer_Orchestrator SaaS (7).zip" },
];

const products = [
  { name: "CreatorOS AI", category: "Creator operations", detail: "Content planning, scripts, sponsorship CRM and campaign reporting.", path: "apps/creator-os" },
  { name: "Business Empire AI", category: "Business operations", detail: "CRM, leads, pipeline, follow-ups, quotes and invoicing.", path: "apps/business-empire" },
  { name: "AI App Factory", category: "App development", detail: "Product briefs, app blueprints, milestones and build operations.", path: "apps/ai-app-factory" },
  { name: "Wealth Empire AI", category: "Investing", detail: "Read-only portfolio tracking, watchlists and research.", path: "apps/wealth-empire" },
  { name: "Property Empire AI", category: "Property operations", detail: "Properties, units, leases, maintenance and rent workflows.", path: "apps/property-empire" },
];

export default function ProjectLibrary() {
  return <section className="module-page project-library">
    <div className="page-heading"><div><div className="eyebrow">WORKSPACE · PROJECT PORTFOLIO</div><h1>My Apps & Projects</h1><p>A central catalogue of the products and archived projects found in your GitHub workspace.</p></div><a className="button-primary" href={archiveRepo} target="_blank" rel="noreferrer">Open GitHub ↗</a></div>
    <div className="project-library-summary"><article><strong>{products.length}</strong><span>Product suite apps</span></article><article><strong>{archiveProjects.length}</strong><span>GitHub project archives</span></article><article><strong>1</strong><span>Project concept awaiting repo match</span></article></div>
    <div className="project-library-heading"><div><h2>Orchestrator product suite</h2><p>Five apps already documented in the GitHub monorepo.</p></div></div>
    <div className="project-library-grid">{products.map((p)=><article className="project-library-card" key={p.name}><div className="project-library-card-top"><span className="project-library-category">{p.category}</span><span className="project-library-status connected">In monorepo</span></div><h3>{p.name}</h3><p>{p.detail}</p><a href={archiveRepo+"/tree/main/"+p.path} target="_blank" rel="noreferrer">View source ↗</a></article>)}</div>
    <div className="project-library-heading"><div><h2>GitHub project archive</h2><p>Original ZIP archives preserved in the Orchestrator2 repository. These are catalogue links, not claims that the projects have been imported or deployed.</p></div></div>
    <div className="project-library-grid">{archiveProjects.map((p)=><article className="project-library-card" key={p.file}><div className="project-library-card-top"><span className="project-library-category">{p.category}</span><span className="project-library-status archived">Archive</span></div><h3>{p.name}</h3><p>{p.detail}</p><a href={archiveRepo+"/blob/main/"+encodeURIComponent(p.file).replace(/%2F/g,"/")} target="_blank" rel="noreferrer">Open GitHub archive ↗</a></article>)}</div>
    <div className="project-library-heading"><div><h2>Sung Jin-Woo · Shadow Monarch System</h2><p>Solo Leveling-inspired project space based on the Sung Jin-Woo concept discussed previously.</p></div><span className="project-library-status planned">Repo not matched</span></div>
    <article className="project-library-feature">
      <div><div className="eyebrow">SOLO LEVELING · PERSONAL PROJECT</div><h3>ARISE — Shadow Monarch progression system</h3><p>Dedicated space for the weakest-to-strongest journey, hunter progression, daily quests, stat growth, Shadow Army and ARISE effects, boss gates, and cinematic motivational content.</p><div className="project-feature-tags"><span>Hunter ranks</span><span>Daily quests</span><span>Stats & skills</span><span>Shadow Army</span><span>Boss gates</span><span>Content studio</span></div></div>
      <div className="project-feature-note"><strong>Source status</strong><p>I found the other named ZIP archives in the GitHub repository, but no archive explicitly named Sung Jin-Woo or Solo Leveling. This card is a project workspace placeholder, not a verified source-code import.</p><a href="https://github.com/thirujay501-web?tab=repositories" target="_blank" rel="noreferrer">Review your GitHub repositories ↗</a></div>
    </article>
    <div className="notice"><strong>Import and deployment safety</strong><p>Archives stay untouched. Before importing any project, inspect its source, dependencies, licenses, secrets and backend requirements. Projects should become separately deployable modules with shared sign-in and storage only after compatibility and data isolation are verified.</p></div>
  </section>;
}
