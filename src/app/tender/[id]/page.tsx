"use client";

import { useParams, useRouter } from "next/navigation";
import { getTenderById } from "@/lib/data";
import { EvidenceCard } from "@/components/EvidenceCard";
import { BenignChecks } from "@/components/BenignChecks";
import { CytoscapeGraph } from "@/components/CytoscapeGraph";
import { buildTenderGraph } from "@/lib/graph";
import EnhancedVoiceCopilot from "@/components/EnhancedVoiceCopilot";
import { RoleGate } from "@/components/WorkspaceSidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, ArrowLeft, Download, Share2, Users, TrendingUp, Shield, IndianRupee, Award } from "lucide-react";
import Link from "next/link";
import { cn, exportToJSON, formatCurrency, getRiskColors } from "@/lib/utils";

function TenderDetailContent() {
  const params = useParams();
  const router = useRouter();
  const tenderId = params.id as string;
  const tender = getTenderById(tenderId);
  const graphElements = tender ? buildTenderGraph(tenderId) : { nodes: [], edges: [] };

  if (!tender) {
    return (
      <div className="container mx-auto px-4 py-12 text-center">
        <AlertTriangle className="w-16 h-16 mx-auto text-destructive/50 mb-4" />
        <h1 className="text-2xl font-bold mb-2">Tender Not Found</h1>
        <p className="text-muted-foreground mb-4">No tender found with ID: {tenderId}</p>
        <Link href="/dashboard">
          <Button variant="outline"><ArrowLeft className="w-4 h-4 mr-2" /> Back to Dashboard</Button>
        </Link>
      </div>
    );
  }

  const colors = getRiskColors(tender.riskBand);
  const winnerBid = tender.bids.find((b) => b.isWinner);
  const totalPaid = tender.payments.reduce((s, p) => s + p.amount.amount, 0);
  const totalAmendments = tender.amendments.reduce((s, a) => s + (a.revisedValue.amount - a.originalValue.amount), 0);

  return (
    <div className="min-h-screen bg-background">
      <main className="container mx-auto px-4 py-6">
        {/* Page Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="hover:opacity-80">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <p className="text-sm text-muted-foreground">Tender Dossier</p>
              <h1 className="text-2xl font-bold">{tenderId}</h1>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="outline" className={cn("text-white text-lg px-3 py-1", colors.solid, colors.border)}>
              {tender.riskBand} — Score: {tender.riskScore}/100
            </Badge>
            <Link href={`/tender/${tenderId}?tab=benign`}>
              <Button variant="outline" size="sm">
                <Shield className="w-4 h-4 mr-1" /> Benign Checks
              </Button>
            </Link>
            <Button variant="outline" size="sm" onClick={() => exportToJSON(tender, `${tender.id}-dossier.json`)}>
              <Download className="w-4 h-4 mr-1" /> Export JSON
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (typeof navigator !== "undefined" && navigator.clipboard) {
                  void navigator.clipboard.writeText(window.location.href);
                }
              }}
            >
              <Share2 className="w-4 h-4 mr-1" /> Copy Link
            </Button>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <QuickStat label="Estimated Value" value={formatCurrency(tender.estimatedValue)} icon={IndianRupee} color="blue" />
          <QuickStat label="Awarded Value" value={formatCurrency(winnerBid?.value.amount || 0)} icon={Award} color="green" />
          <QuickStat label="Total Paid" value={formatCurrency(totalPaid)} icon={IndianRupee} color="purple" />
          <QuickStat label="Amendment Impact" value={totalAmendments > 0 ? `+${((totalAmendments / tender.estimatedValue) * 100).toFixed(1)}%` : "None"} icon={TrendingUp} color={totalAmendments > 0 ? "red" : "green"} />
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Evidence Card (full width on mobile, 2/3 on desktop) */}
          <div className="lg:col-span-2 space-y-6">
            <EvidenceCard tender={tender} />
            <BenignChecks tender={tender} />
          </div>

          {/* Right: Graph + Voice */}
          <div className="space-y-6">
            <Card className="h-[500px] flex flex-col">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  Relationship Graph
                </CardTitle>
                <Badge variant="secondary">{graphElements.nodes.length} nodes, {graphElements.edges.length} edges</Badge>
              </CardHeader>
              <CardContent className="flex-1 p-0">
                <CytoscapeGraph
                  elements={graphElements}
                  height={440}
                  onNodeClick={(node) => {
                    const type = node.data("type");
                    const id = node.id();
                    if (type === "vendor") {
                      // Could open vendor detail
                    } else if (type === "tender") {
                      router.push(`/tender/${id.replace("tender-", "")}`);
                    }
                  }}
                />
              </CardContent>
            </Card>

            <Suspense fallback={<div className="h-64 flex items-center justify-center text-muted-foreground">Loading Voice Copilot...</div>}>
              <EnhancedVoiceCopilot initialMode="auditor" tenderContext={{ id: tender.id, title: tender.title }} />
            </Suspense>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function TenderDetailPage() {
  return (
    <RoleGate requiredRole="government">
      <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
        <TenderDetailContent />
      </Suspense>
    </RoleGate>
  );
}

function QuickStat({ label, value, icon: Icon, color }: { label: string; value: string; icon: React.ComponentType<{ className?: string }>; color: string }) {
  const colors = {
    blue: "bg-blue-500/10 text-blue-500 border-blue-500/20",
    green: "bg-green-500/10 text-green-500 border-green-500/20",
    purple: "bg-purple-500/10 text-purple-500 border-purple-500/20",
    red: "bg-destructive/10 text-destructive border-destructive/20",
  };

  return (
    <Card className={cn("border-border/50", colors[color as keyof typeof colors])}>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="text-xl font-bold mt-1">{value}</p>
          </div>
          <Icon className="w-7 h-7 opacity-50" />
        </div>
      </CardContent>
    </Card>
  );
}