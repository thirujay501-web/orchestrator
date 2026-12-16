export default function Loading() {
  return <main className="dashboard-content" aria-busy="true" aria-label="Loading Orchestrator">
    <div className="eyebrow">YOUR COMMAND CENTRE</div>
    <h1>Loading your workspace…</h1>
    <p className="page-subtitle">Preparing your modules and saved records.</p>
    <div className="stat-grid" style={{ marginTop: 24 }}>
      {Array.from({ length: 4 }, (_, index) => <div className="stat-card" key={index}><div className="stat-note">Loading</div><div className="stat-value">—</div><div className="stat-note">Please wait</div></div>)}
    </div>
  </main>;
}
