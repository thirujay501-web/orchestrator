"use client";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="dashboard-content" role="alert">
    <section className="surface" style={{ maxWidth: 560, padding: 24, margin: "48px auto" }}>
      <div className="eyebrow">WORKSPACE ERROR</div>
      <h1 style={{ fontFamily: "Space Grotesk", fontSize: 24 }}>Something interrupted the workspace.</h1>
      <p className="page-subtitle">Your saved browser records have not been intentionally changed. Try loading this page again.</p>
      <button className="button-primary" style={{ marginTop: 18 }} onClick={() => reset()}>Try again</button>
    </section>
  </main>;
}
