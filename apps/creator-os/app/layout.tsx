import type { Metadata } from "next";
import "./globals.css";
import "./cloud-backend.css";\nimport "./phase3.css";
import CloudBackend from "./components/CloudBackend";

export const metadata: Metadata = {
  title: "Orchestrator | Unified AI Workspace",
  description: "One command centre for creator operations, business management, social media and AI workflows.",
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}<CloudBackend /></body></html>;
}