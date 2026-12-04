"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, Eye, ShieldAlert, UserCheck } from "lucide-react";
import { CytoscapeGraph } from "@/components/CytoscapeGraph";
import { RoleGate } from "@/components/WorkspaceSidebar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buildCleanRingGraph, getCollusionRingSummaries } from "@/lib/graph";
import { cn, formatCurrency } from "@/lib/utils";

export default function GraphExplorerPage() {
  return (
    <RoleGate requiredRole="government">
      <GraphExplorerContent />
    </RoleGate>
  );
}

function GraphExplorerContent() {
  const router = useRouter();
  const ringSummaries = useMemo(() => getCollusionRingSummaries(), []);
  const [selectedRing, setSelectedRing] = useState<string>(
    () => ringSummaries[0]?.ring ?? "all"
  );
  const [showTenders, setShowTenders] = useState(false);

  const graphElements = useMemo(
    () =>
      buildCleanRingGraph({
        ring: selectedRing,
        includeTenders: showTenders,
      }),
    [selectedRing, showTenders]
  );

  const activeRing = ringSummaries.find((r) => r.ring === selectedRing) ?? null;

  return (
    <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      {/* Simple Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Collusion Network</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            See which bidding companies share the same director or office address.
          </p>
        </div>
        <Button
          variant={showTenders ? "default" : "outline"}
          size="sm"
          onClick={() => setShowTenders((v) => !v)}
          className="gap-1.5"
        >
          <Eye className="size-4" />
          {showTenders ? "Hide Linked Tenders" : "Show Linked Tenders"}
        </Button>
      </div>

      {/* Simple 2-Column Layout */}
      <div className="grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        {/* Left: Flagged Rings */}
        <Card className="overflow-hidden">
          <CardHeader className="border-b pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldAlert className="size-4 text-rose-500" />
              Flagged Groups ({ringSummaries.length})
            </CardTitle>
            <CardDescription className="text-xs">Pick a group to view its links.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 p-3">
            <button
              type="button"
              onClick={() => setSelectedRing("all")}
              className={cn(
                "w-full rounded-xl border p-3 text-left transition",
                selectedRing === "all"
                  ? "border-primary bg-primary/10 font-medium"
                  : "hover:bg-muted/50"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">All Flagged Groups</span>
                <Badge variant="secondary" className="text-[10px]">
                  {ringSummaries.length} rings
                </Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">Overview of every linked ring</p>
            </button>

            {ringSummaries.map((ring) => {
              const active = selectedRing === ring.ring;
              return (
                <button
                  key={ring.ring}
                  type="button"
                  onClick={() => setSelectedRing(ring.ring)}
                  className={cn(
                    "w-full rounded-xl border p-3 text-left transition space-y-1",
                    active
                      ? "border-rose-500/50 bg-rose-500/[0.08]"
                      : "hover:bg-muted/50"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">{ring.ring}</span>
                    <Badge variant="destructive" className="text-[10px]">
                      Risk {ring.maxRiskScore}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {ring.vendors.length} companies · {ring.tenderIds.length} tenders
                  </p>
                  <p className="font-mono text-xs font-semibold text-foreground">
                    {formatCurrency(ring.totalExposure)}
                  </p>
                </button>
              );
            })}
          </CardContent>
        </Card>

        {/* Right: Plain-English Summary + Clean Graph */}
        <div className="space-y-4">
          {activeRing && (
            <Card className="border-rose-500/25 bg-rose-500/[0.04]">
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1.5">
                  <p className="text-sm font-semibold text-foreground">
                    Why {activeRing.ring} is flagged:
                  </p>
                  <p className="text-sm text-muted-foreground">
                    <strong className="text-foreground">{activeRing.vendors.length} companies</strong> (
                    {activeRing.vendors.map((v) => v.name).join(", ")}) bid on the same contracts while sharing{" "}
                    <span className="inline-flex items-center gap-1 font-medium text-foreground">
                      <UserCheck className="size-3.5 text-violet-500" />
                      {activeRing.sharedDirectors.length || 1} director
                    </span>{" "}
                    and{" "}
                    <span className="inline-flex items-center gap-1 font-medium text-foreground">
                      <Building2 className="size-3.5 text-cyan-500" />
                      {activeRing.sharedAddresses[0] || "1 shared office"}
                    </span>
                    .
                  </p>
                </div>
                {activeRing.tenderIds[0] && (
                  <Link href={`/tender/${activeRing.tenderIds[0]}`} className="shrink-0">
                    <Button size="sm" variant="outline" className="gap-1.5">
                      Inspect Top Tender <ArrowRight className="size-3.5" />
                    </Button>
                  </Link>
                )}
              </CardContent>
            </Card>
          )}

          <Card className="overflow-hidden">
            <CardContent className="p-0">
              <CytoscapeGraph
                elements={graphElements}
                height={520}
                simpleToolbar={true}
                onNodeClick={(node) => {
                  if (node.data("type") === "tender") {
                    router.push(`/tender/${node.id().replace("tender-", "")}`);
                  }
                }}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
