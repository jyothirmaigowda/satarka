import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppShell } from "@/components/WorkspaceSidebar";
import { GlobalVoiceProvider } from "@/components/GlobalVoiceProvider";
import { AuthProvider } from "@/lib/auth-context";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "SATARKA AI — Tender Intelligence & Fraud Detection",
    template: "%s | SATARKA AI",
  },
  description: "Government tender fraud detection with AI-powered risk scoring, 3-way evidence corroboration, network analysis, and wake-word voice copilot.",
  keywords: ["tender", "fraud detection", "government", "procurement", "OCDS", "corruption", "audit"],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-background text-foreground">
        <AuthProvider>
          <TooltipProvider>
            <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Loading workspace…</div>}>
              <GlobalVoiceProvider>
                <AppShell>{children}</AppShell>
              </GlobalVoiceProvider>
            </Suspense>
          </TooltipProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
