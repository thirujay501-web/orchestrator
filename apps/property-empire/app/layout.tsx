import type { Metadata } from "next";
import "./globals.css";
export const metadata:Metadata={title:"Property Empire AI",description:"A rental property operations workspace."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}