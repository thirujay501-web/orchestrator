import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Business Empire AI", description: "Capture leads, move opportunities forward, prepare estimates and keep customer work organized." };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><body>{children}</body></html>; }
