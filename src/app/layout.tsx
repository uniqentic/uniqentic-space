import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Uniqentic Space — Less Busy. More Business.",
  description:
    "A unified, real-time, multi-mailbox email command center with bulk onboarding, API keys, and native MCP automation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${poppins.variable} h-full antialiased`}>
      <body className="h-full bg-bg text-text font-sans overflow-hidden">
        {children}
      </body>
    </html>
  );
}
