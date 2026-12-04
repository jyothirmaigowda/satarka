"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  Shield,
  Search,
  Users,
  Mic,
  Map,
  FileText,
  BarChart3,
} from "lucide-react";

const navItems = [
  { href: "/", label: "Dashboard", icon: BarChart3, description: "Overview, heatmaps & critical tenders" },
  { href: "/graph", label: "Network Graph", icon: Users, description: "Entity relationships & collusion rings" },
  { href: "/voice", label: "Voice Copilot", icon: Mic, description: "Siri-like assistant (Auditor/Bidder)" },
  { href: "/citizen", label: "Citizen Portal", icon: Map, description: "Social audit & ground reports" },
];

export function Navigation() {
  const pathname = usePathname();

  return (
    <nav className="border-b border-border/50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
      <div className="container mx-auto px-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 py-3">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
            <Shield className="w-7 h-7 text-primary" />
            <div className="hidden sm:block">
              <span className="text-xl font-bold tracking-tight">SATARKA AI</span>
              <span className="text-xs text-muted-foreground font-normal">Tender Intelligence Platform</span>
            </div>
            <div className="sm:hidden text-sm font-bold">SATARKA AI</div>
          </Link>

          {/* Nav Links */}
          <div className="flex flex-wrap items-center gap-1">
            {navItems.map((item) => {
              const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg transition-all",
                    isActive
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  )}
                  title={item.description}
                >
                  <item.icon className="w-4 h-4" />
                  <span className="hidden sm:inline">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Section description bar */}
        <div className="hidden sm:block pb-3 border-b border-border/30">
          <p className="text-xs text-muted-foreground">
            {getSectionDescription(pathname)}
          </p>
        </div>
      </div>
    </nav>
  );
}

function getSectionDescription(pathname: string): string {
  if (pathname === "/") return "Monitor risk across departments & categories • Drill into critical tenders • Voice commands: \"show critical tenders\"";
  if (pathname === "/graph") return "Explore vendor-director-address-tender networks • Filter by dept/FY/risk • Detect collusion rings & cover bidding";
  if (pathname.startsWith("/tender/")) return "3-way evidence: Paper Trail (bids/amendments) + Money Trail (payments) + Ground Trail (citizen reports) + Benign explanations";
  if (pathname === "/voice") return "Natural language control • Auditor mode: risk analysis, filters, dossier • Bidder mode: bid validation, eligibility, checklists";
  if (pathname === "/citizen") return "Submit ground reports with photos/location • Auto-clustered by tender+location • Feeds into Ground Trail evidence";
  return "SATARKA AI — Intelligent detection of government tender irregularities";
}