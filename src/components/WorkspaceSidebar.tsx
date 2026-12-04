"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  FileSearch,
  FileText,
  Landmark,
  LogOut,
  MapPinned,
  Menu,
  Mic,
  Network,
  Shield,
  Users,
  X,
} from "lucide-react";
import { useState } from "react";
import { useAuth, type AppRole, type AuthenticatedRole } from "@/lib/auth-context";
import { getCriticalTenders } from "@/lib/data";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type NavItem = { href: string; label: string; icon: typeof BarChart3 };
type NavGroup = { label: string; items: NavItem[] };

function getGroups(role: AppRole): NavGroup[] {
  const groups: NavGroup[] = [];
  if (role === "government") {
    const dossierTender = getCriticalTenders(1)[0];
    groups.push({
      label: "Overview",
      items: [
        { href: "/dashboard", label: "Dashboard", icon: BarChart3 },
        { href: "/graph", label: "Collusion Map", icon: Network },
        ...(dossierTender ? [{ href: `/tender/${dossierTender.id}`, label: "Tender Dossier", icon: FileText }] : []),
      ],
    });
    groups.push({
      label: "Government",
      items: [
        { href: "/government/portal", label: "Create Tender", icon: FileCheck2 },
        { href: "/government/analyze", label: "AI Fraud Check", icon: FileSearch },
        { href: "/government/reviews", label: "Citizen Reviews", icon: Users },
      ],
    });
    groups.push({
      label: "Voice & Public",
      items: [
        { href: "/voice", label: "Voice Assistant", icon: Mic },
        { href: "/citizen", label: "Citizen Site View", icon: MapPinned },
        { href: "/login", label: "Switch Role", icon: Shield },
      ],
    });
  } else if (role === "bidder") {
    groups.push({
      label: "Bidder Portal",
      items: [{ href: "/bidder", label: "Bid preparation", icon: FileCheck2 }],
    });
    groups.push({
      label: "Tools",
      items: [
        { href: "/voice", label: "Voice Proof Center", icon: Mic },
        { href: "/citizen", label: "Citizen report submit", icon: MapPinned },
        { href: "/login", label: "Switch role", icon: Shield },
      ],
    });
  } else {
    groups.push({
      label: "Public & Voice",
      items: [
        { href: "/voice", label: "Voice Proof Center", icon: Mic },
        { href: "/citizen", label: "Citizen report submit", icon: MapPinned },
        { href: "/login", label: "Login / role selection", icon: Shield },
      ],
    });
  }
  return groups;
}

function SidebarContents({
  collapsed,
  onNavigate,
  onToggle,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
  onToggle?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { session, signOut } = useAuth();
  const role = session?.role ?? "guest";
  const groups = getGroups(role);

  const handleSignOut = () => {
    signOut();
    onNavigate?.();
    router.push("/login");
  };

  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex items-center border-b border-white/10 px-4 py-5", collapsed && "justify-center px-2")}>
        <Link href={role === "government" ? "/dashboard" : role === "bidder" ? "/bidder" : "/citizen"} className="flex min-w-0 items-center gap-3" onClick={onNavigate}>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
            <Landmark className="size-5" />
          </span>
          {!collapsed && (
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold tracking-wide text-white">SATARKA AI</span>
              <span className="block truncate text-[11px] text-slate-400">Karnataka procurement</span>
            </span>
          )}
        </Link>
        {onToggle && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggle}
            className={cn("ml-auto text-slate-300 hover:bg-white/10 hover:text-white", collapsed && "absolute right-2 top-[4.5rem]")}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
          </Button>
        )}
      </div>

      <nav aria-label="Workspace navigation" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {groups.map((group) => (
          <section key={group.label}>
            {!collapsed && (
              <h2 className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                {group.label}
              </h2>
            )}
            <div className="space-y-1">
              {group.items.map(({ href, label, icon: Icon }) => {
                const active = pathname === href || (href !== "/" && href !== "/login" && pathname.startsWith(`${href}/`));
                return (
                  <Link
                    key={href}
                    href={href}
                    title={collapsed ? label : undefined}
                    aria-current={active ? "page" : undefined}
                    onClick={onNavigate}
                    className={cn(
                      "flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                      collapsed && "justify-center px-2",
                      active
                        ? "bg-white/10 font-medium text-white ring-1 ring-white/10"
                        : "text-slate-300 hover:bg-white/5 hover:text-white"
                    )}
                  >
                    <Icon className={cn("size-[18px] shrink-0", active && "text-amber-300")} />
                    {!collapsed && <span className="truncate">{label}</span>}
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
      </nav>

      <div className={cn("border-t border-white/10 p-3", collapsed && "px-2")}>
        <div className={cn("mb-3 rounded-lg bg-white/5 p-3", collapsed && "flex justify-center p-2")}>
          {collapsed ? (
            <Badge className="bg-amber-400/15 text-amber-200 hover:bg-amber-400/15">{role === "government" ? "G" : role === "bidder" ? "B" : "P"}</Badge>
          ) : (
            <>
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="truncate text-xs font-medium text-white">{session?.userName ?? "Public Visitor"}</span>
                <Badge className="shrink-0 bg-amber-400/15 text-amber-200 hover:bg-amber-400/15">
                  {role === "government" ? "Government" : role === "bidder" ? "Bidder" : "Guest"}
                </Badge>
              </div>
              <p className="truncate text-[11px] text-slate-400" title={session?.organization}>{session?.organization}</p>
            </>
          )}
        </div>
        <div className={cn("flex gap-2", collapsed && "flex-col")}>
          <Button
            render={<Link href="/login" onClick={onNavigate} />}
            nativeButton={false}
            variant="outline"
            size="sm"
            className={cn("min-w-0 flex-1 border-white/15 bg-transparent text-slate-200 hover:bg-white/10 hover:text-white", collapsed && "w-full px-0")}
            title="Switch role"
          >
            <Shield className="size-4 shrink-0" />
            {!collapsed && <span>Switch role</span>}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSignOut}
            className={cn("text-slate-300 hover:bg-white/10 hover:text-white", collapsed && "px-0")}
            title="Sign out"
          >
            <LogOut className="size-4 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </Button>
        </div>
      </div>
    </div>
  );
}

function AccessRestricted({ role, requiredRole }: { role: AppRole; requiredRole: AuthenticatedRole }) {
  const router = useRouter();
  const pathname = usePathname();
  const { signInDemo } = useAuth();
  const governmentOnly = requiredRole === "government";

  const demoGovernment = () => {
    signInDemo("government");
    router.replace(pathname);
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-xl items-center px-5 py-12">
      <div className="w-full rounded-2xl border bg-card p-7 shadow-sm sm:p-9">
        <div className="mb-5 flex size-12 items-center justify-center rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300">
          <Shield className="size-6" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">Access restricted</p>
        <h1 className="mt-2 text-2xl font-bold">
          {governmentOnly ? "Government portal only" : "Bidder portal only"}
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          {governmentOnly
            ? "Risk analysis, tender forensics, and People's Reviews are available only to a Government of Karnataka session."
            : "This workspace is reserved for registered bidder sessions. Sign in as a bidder to view bid preparation tools."}
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          {governmentOnly ? (
            <Button onClick={demoGovernment} className="bg-[#17324d] text-white hover:bg-[#234765]">
              Demo Government Sign-In
            </Button>
          ) : (
            <Button onClick={() => router.push("/login?role=bidder")} className="bg-[#17324d] text-white hover:bg-[#234765]">
              Go to Bidder Login
            </Button>
          )}
          <Button variant="outline" onClick={() => router.push(`/login?next=${encodeURIComponent(pathname)}`)}>
            Switch role
          </Button>
        </div>
        {role === "bidder" && governmentOnly && (
          <p className="mt-4 text-xs text-muted-foreground">
            Your bidder workspace does not expose internal audit scores or citizen review records.
          </p>
        )}
      </div>
    </div>
  );
}

export function RoleGate({
  requiredRole,
  children,
}: {
  requiredRole: AuthenticatedRole;
  children: React.ReactNode;
}) {
  const { session, isReady } = useAuth();
  const role = session?.role ?? "guest";
  if (!isReady) {
    return <div className="flex min-h-[50vh] items-center justify-center text-sm text-muted-foreground">Restoring your portal session…</div>;
  }
  if (role !== requiredRole) return <AccessRestricted role={role} requiredRole={requiredRole} />;
  return <>{children}</>;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { session } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const role = session?.role ?? "guest";
  const isPublicRoute = pathname === "/" || pathname === "/login";

  return (
    <div className={cn("min-h-screen", !isPublicRoute && "bg-[#f7f8fa] dark:bg-background md:flex")}>
      {!isPublicRoute && (
        <>
          <aside className={cn("sticky top-0 hidden h-screen shrink-0 bg-[#14283b] text-white transition-[width] md:block", collapsed ? "w-[76px]" : "w-[252px]")}>
            <SidebarContents collapsed={collapsed} onToggle={() => setCollapsed((value) => !value)} />
          </aside>

          {mobileOpen && (
            <div className="fixed inset-0 z-[70] md:hidden">
              <button className="absolute inset-0 bg-black/50" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />
              <aside className="relative z-10 h-full w-[min(84vw,300px)] bg-[#14283b] text-white shadow-2xl">
                <Button variant="ghost" size="icon" className="absolute right-2 top-2 z-20 text-slate-200 hover:bg-white/10 hover:text-white" aria-label="Close menu" onClick={() => setMobileOpen(false)}>
                  <X className="size-4" />
                </Button>
                <SidebarContents collapsed={false} onNavigate={() => setMobileOpen(false)} />
              </aside>
            </div>
          )}
        </>
      )}

      <div className={cn("min-w-0 flex-1", isPublicRoute && "w-full")}>
        {!isPublicRoute && (
          <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b bg-background/95 px-4 backdrop-blur md:hidden">
            <Button variant="ghost" size="icon" aria-label="Open navigation" onClick={() => setMobileOpen(true)}>
              <Menu className="size-5" />
            </Button>
            <Link href={role === "government" ? "/dashboard" : role === "bidder" ? "/bidder" : "/citizen"} className="text-sm font-bold tracking-wide">SATARKA AI</Link>
            <Badge variant="outline" className="capitalize">{role}</Badge>
          </header>
        )}
        <div className={cn(!isPublicRoute && "min-h-[calc(100vh-3.5rem)] md:min-h-screen")}>
          {children}
        </div>
      </div>
    </div>
  );
}
