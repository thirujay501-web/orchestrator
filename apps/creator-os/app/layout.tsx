import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "CreatorOS AI", description: "Plan content, turn recordings into platform-ready assets, manage sponsors and understand what is working." };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><body>{children}</body></html>; }
