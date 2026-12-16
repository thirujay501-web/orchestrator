import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Orchestrator | Unified AI Workspace",
  description: "One command centre for creator operations, business management, social media and AI workflows.",
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
