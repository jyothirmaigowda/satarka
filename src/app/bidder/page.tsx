"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, ClipboardCheck, Download, FileText, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getTenders } from "@/lib/data";
import { useAuth } from "@/lib/auth-context";
import { ProjectProgressTracker } from "@/components/ProjectProgressTracker";
import { RoleGate } from "@/components/WorkspaceSidebar";
import { formatDate } from "@/lib/utils";

export default function BidderWorkspacePage() {
  return (
    <RoleGate requiredRole="bidder">
      <BidderWorkspaceContent />
    </RoleGate>
  );
}

function BidderWorkspaceContent() {
  const { session } = useAuth();
  const tenders = getTenders();
  const opportunities = useMemo(
    () => [...tenders].sort((a, b) => a.dates.bidDeadline.localeCompare(b.dates.bidDeadline)).slice(0, 5),
    [tenders]
  );

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#8a6b2e] dark:text-amber-300">Registered vendor workspace</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Bid preparation</h1>
          <p className="mt-1 text-sm text-muted-foreground">Check requirements and prepare compliant tender submissions.</p>
        </div>
        <Badge variant="outline" className="gap-1.5 border-blue-600/30 bg-blue-500/5 text-blue-700 dark:text-blue-300">
          <ShieldCheck className="size-3.5" /> Bidder view
        </Badge>
      </div>

      <Card className="border-[#d9d4c8]">
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Signed-in organization</p>
            <h2 className="mt-1 text-lg font-semibold">{session?.organization}</h2>
            <p className="mt-1 font-mono text-xs text-muted-foreground">{session?.identifier}</p>
          </div>
          <p className="max-w-md text-sm leading-6 text-muted-foreground">
            This workspace contains bidder preparation tools only. Government risk assessments and citizen-review records are not shown here.
          </p>
        </CardContent>
      </Card>

      <section className="grid gap-4 md:grid-cols-3">
        <ReadinessCard icon={ClipboardCheck} label="Bid profile" value="Ready to review" detail="Confirm company, GSTIN, and authorized signatory details." />
        <ReadinessCard icon={FileText} label="Document checklist" value="4 document groups" detail="Registration · financial · technical · commercial" />
        <ReadinessCard icon={Download} label="BOQ template" value="Available" detail="Use the provided sample workbook before submitting a quote." />
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Procurement schedule</CardTitle>
          <CardDescription>Published procurement records and their bid deadlines.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {opportunities.map((tender) => (
            <div key={tender.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
              <div className="min-w-0">
                <p className="font-mono text-xs font-semibold text-primary">{tender.id}</p>
                <p className="mt-1 truncate font-medium">{tender.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">{tender.department} · {tender.category}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-right text-xs text-muted-foreground">
                  Bid deadline<br /><span className="font-medium text-foreground">{formatDate(tender.dates.bidDeadline)}</span>
                </span>
                <Badge variant="outline">{tender.status}</Badge>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="bg-[#fbfaf6] dark:bg-slate-900">
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <h2 className="font-semibold">Prepare your commercial bid</h2>
            <p className="mt-1 text-sm text-muted-foreground">Review quantities and unit rates in the example BOQ template.</p>
          </div>
          <Button render={<a href="/samples/boq-tnd-2026-104.csv" download />} nativeButton={false} variant="outline" className="gap-2">
            Download BOQ sample <ArrowRight className="size-4" />
          </Button>
        </CardContent>
      </Card>

      <div className="space-y-3 pt-2">
        <h2 className="text-lg font-bold tracking-tight">Active Site Progress &amp; Daily Contractor Updates</h2>
        <ProjectProgressTracker allowContractorUpdate={true} />
      </div>

      <p className="text-xs text-muted-foreground">
        Need public reporting access? <Link href="/citizen" className="font-medium text-primary hover:underline">Submit a citizen field report</Link>.
      </p>
    </main>
  );
}

function ReadinessCard({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <Icon className="size-5 text-[#8a6b2e] dark:text-amber-300" />
        <p className="mt-4 text-sm text-muted-foreground">{label}</p>
        <p className="mt-1 font-semibold">{value}</p>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">{detail}</p>
      </CardContent>
    </Card>
  );
}
