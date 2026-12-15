import type { Metadata } from "next";
import "./globals.css";
export const metadata:Metadata={title:"Wealth Empire AI",description:"A read-only portfolio and research workspace."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}