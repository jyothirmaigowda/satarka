"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  Check,
  FileSearch,
  FileText,
  IndianRupee,
  Search,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";
import { EvidenceCard } from "@/components/EvidenceCard";
import { BidderRiskAnalytics } from "@/components/BidderRiskAnalytics";
import { ProjectProgressTracker } from "@/components/ProjectProgressTracker";
import EnhancedVoiceCopilot from "@/components/EnhancedVoiceCopilot";
import { Heatmap } from "@/components/Heatmap";
import { RiskScoreExplanation } from "@/components/RiskScoreExplanation";
import { RoleGate } from "@/components/WorkspaceSidebar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getDeptFYHeatmap, getMeta, getTenders, getVendors, type Tender } from "@/lib/data";
import { readTenderDecisions, saveTenderDecision, type TenderDecision } from "@/lib/tender-decisions";
import { cn, formatCurrency, formatNumber } from "@/lib/utils";

type SortKey = "risk" | "value" | "title";

const riskOrder: Record<Tender["riskBand"], number> = {
  Low: 0,
  Medium: 1,
  High: 2,
  Critical: 3,
};

const riskStyles: Record<Tender["riskBand"], string> = {
  Low: "border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-400",
  Medium: "border-yellow-500/30 bg-yellow-500/10 text-yellow-700 dark:text-yellow-400",
  High: "border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-400",
  Critical: "border-destructive/30 bg-destructive/10 text-destructive",
};

export default function Dashboard() {
  return (
    <RoleGate requiredRole="government">
      <Suspense fallback={<div className="flex min-h-[50vh] items-center justify-center text-sm text-muted-foreground">Loading dashboard…</div>}>
        <DashboardQuery />
      </Suspense>
    </RoleGate>
  );
}

function DashboardQuery() {
  const searchParams = useSearchParams();
  const meta = getMeta();
  const requestedBands = searchParams.get("risk")?.split(",") ?? [];
  const initialRiskFilter =
    requestedBands.includes("High") && requestedBands.includes("Critical")
      ? "high-critical"
      : requestedBands.find((band) => band === "Critical" || band === "High" || band === "Medium" || band === "Low") ?? "all";
  const department = searchParams.get("dept") ?? "all";
  const year = searchParams.get("fy") ?? "all";

  return (
    <DashboardWorkspace
      key={searchParams.toString()}
      initialRiskFilter={initialRiskFilter}
      initialDepartmentFilter={meta.departments.includes(department) ? department : "all"}
      initialFinancialYearFilter={meta.financialYears.includes(year) ? year : "all"}
    />
  );
}

function DashboardWorkspace({
  initialRiskFilter,
  initialDepartmentFilter,
  initialFinancialYearFilter,
}: {
  initialRiskFilter: string;
  initialDepartmentFilter: string;
  initialFinancialYearFilter: string;
}) {
  const tenders = getTenders();
  const vendors = getVendors();
  const meta = getMeta();
  const [selectedTenderId, setSelectedTenderId] = useState(
    () => tenders.find((tender) => tender.riskBand === "Critical" || tender.riskBand === "High")?.id ?? tenders[0]?.id ?? ""
  );
  const [search, setSearch] = useState("");
  const [riskFilter, setRiskFilter] = useState(initialRiskFilter);
  const [departmentFilter, setDepartmentFilter] = useState(initialDepartmentFilter);
  const [financialYearFilter, setFinancialYearFilter] = useState(initialFinancialYearFilter);
  const [sortKey, setSortKey] = useState<SortKey>("risk");
  const [sortDescending, setSortDescending] = useState(true);
  const [decisions, setDecisions] = useState<Record<string, TenderDecision>>({});
  const [decisionMessage, setDecisionMessage] = useState("");
  const [showHeatmap, setShowHeatmap] = useState(false);
  const hasUrlFilters =
    initialRiskFilter !== "all" ||
    initialDepartmentFilter !== "all" ||
    initialFinancialYearFilter !== "all";
  const [workspaceTab, setWorkspaceTab] = useState<"bidders" | "progress" | "tenders">(
    hasUrlFilters ? "tenders" : "bidders"
  );
  const deptHeatmap = useMemo(() => getDeptFYHeatmap(), []);

  useEffect(() => {
    try {
      setDecisions(readTenderDecisions());
    } catch (error) {
      console.error("Could not load saved tender decisions:", error);
      setDecisionMessage("Saved review decisions could not be loaded.");
    }
  }, []);

  const departments = useMemo(
    () => [...new Set(tenders.map((tender) => tender.department))].sort((a, b) => a.localeCompare(b)),
    [tenders]
  );

  const filteredTenders = useMemo(() => {
    const query = search.trim().toLowerCase();
    return tenders
      .filter((tender) => {
        if (riskFilter === "high-critical" && tender.riskBand !== "High" && tender.riskBand !== "Critical") return false;
        if (riskFilter !== "all" && riskFilter !== "high-critical" && tender.riskBand !== riskFilter) return false;
        if (departmentFilter !== "all" && tender.department !== departmentFilter) return false;
        if (financialYearFilter !== "all" && tender.financialYear !== financialYearFilter) return false;
        if (!query) return true;
        return [
          tender.id,
          tender.title,
          tender.department,
          tender.category,
          ...tender.bids.map((bid) => bid.supplier.name),
        ].some((value) => value.toLowerCase().includes(query));
      })
      .sort((a, b) => {
        let comparison = 0;
        if (sortKey === "risk") comparison = riskOrder[a.riskBand] - riskOrder[b.riskBand];
        if (sortKey === "value") comparison = a.estimatedValue - b.estimatedValue;
        if (sortKey === "title") comparison = a.title.localeCompare(b.title);
        if (comparison === 0) comparison = b.riskScore - a.riskScore;
        return sortDescending ? -comparison : comparison;
      });
  }, [tenders, search, riskFilter, departmentFilter, financialYearFilter, sortKey, sortDescending]);

  const selectedTender =
    filteredTenders.find((tender) => tender.id === selectedTenderId) ??
    filteredTenders[0] ??
    tenders.find((tender) => tender.id === selectedTenderId) ??
    tenders[0];

  const stats = useMemo(() => {
    const flagged = tenders.filter((tender) => tender.riskBand === "Critical" || tender.riskBand === "High");
    const rings = new Set(
      vendors.filter((vendor) => vendor.is_suspicious && vendor.ring).map((vendor) => vendor.ring)
    );
    return {
      total: tenders.length,
      highRisk: flagged.length,
      flaggedValue: flagged.reduce((total, tender) => total + tender.estimatedValue, 0),
      rings: rings.size,
    };
  }, [tenders, vendors]);

  const changeSort = (key: SortKey) => {
    if (sortKey === key) setSortDescending((descending) => !descending);
    else {
      setSortKey(key);
      setSortDescending(key !== "title");
    }
  };

  const recordDecision = (tender: Tender, decision: "Approved" | "Rejected") => {
    const winner = tender.bids.find((bid) => bid.isWinner);
    try {
      const savedDecisions = saveTenderDecision(tender.id, {
        status: decision,
        riskScore: tender.riskScore,
        bidderId: winner?.supplier.id ?? "",
        bidderName: winner?.supplier.name ?? "Unknown bidder",
        decidedAt: new Date().toISOString(),
      });
      setDecisions(savedDecisions);
      setDecisionMessage(`${tender.id} marked ${decision.toLowerCase()} and saved.`);
    } catch (error) {
      console.error("Could not save tender decision:", error);
      setDecisionMessage(`Could not save the ${decision.toLowerCase()} decision for ${tender.id}.`);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <main className="container mx-auto space-y-6 px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Procurement Dashboard</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Review bidder risk scores, track live site progress, and inspect flagged tenders.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowHeatmap((v) => !v)} className="gap-1.5">
              <BarChart3 className="size-4" />
              {showHeatmap ? "Hide Heatmap" : "Dept Heatmap"}
            </Button>
            <Link href="/government/analyze">
              <Button size="sm" className="gap-1.5 bg-[#0f2922] text-white hover:bg-[#173d33]">
                <FileSearch className="size-4" />
                Analyze Documents
              </Button>
            </Link>
          </div>
        </div>

        <section aria-label="Tender risk metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            icon={FileText}
            label="Total tenders"
            value={formatNumber(stats.total)}
            detail="Across all departments"
            color="text-blue-600 dark:text-blue-400"
          />
          <KpiCard
            icon={ShieldAlert}
            label="Active high-risk"
            value={formatNumber(stats.highRisk)}
            detail="High or critical risk band"
            color="text-orange-600 dark:text-orange-400"
          />
          <KpiCard
            icon={IndianRupee}
            label="Flagged value"
            value={formatCurrency(stats.flaggedValue)}
            detail="Estimated value of flagged tenders"
            color="text-destructive"
          />
          <KpiCard
            icon={Users}
            label="Collusion rings"
            value={formatNumber(stats.rings)}
            detail="Distinct flagged vendor networks"
            color="text-violet-600 dark:text-violet-400"
          />
        </section>

        {showHeatmap && (
          <section aria-label="Department and financial year risk heatmap">
            <Heatmap
              data={deptHeatmap}
              title="Department × Financial Year Risk Heatmap (click any cell to filter queue)"
              xLabel="Department"
              yLabel="Financial Year"
              onCellClick={(cell) => {
                setDepartmentFilter(cell.x);
                setFinancialYearFilter(cell.y);
                setWorkspaceTab("tenders");
              }}
            />
          </section>
        )}

        <Tabs value={workspaceTab} onValueChange={(v) => v && setWorkspaceTab(v as "bidders" | "progress" | "tenders")} className="space-y-4">
          <TabsList className="grid w-full max-w-lg grid-cols-3">
            <TabsTrigger value="bidders">Bidder Risk</TabsTrigger>
            <TabsTrigger value="progress">Site Progress</TabsTrigger>
            <TabsTrigger value="tenders">All Tenders ({filteredTenders.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="bidders">
            <BidderRiskAnalytics defaultView="overview" />
          </TabsContent>

          <TabsContent value="progress">
            <ProjectProgressTracker allowContractorUpdate={true} />
          </TabsContent>

          <TabsContent value="tenders">
        <section className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
          <Card className="min-w-0">
            <CardHeader className="gap-4 border-b">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle>Risk queue</CardTitle>
                  <CardDescription className="mt-1">
                    {filteredTenders.length} of {tenders.length} tenders · select a row to inspect
                  </CardDescription>
                </div>
                <Badge variant="secondary">{stats.highRisk} need attention</Badge>
              </div>
              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_140px_170px_130px]">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    aria-label="Search tenders and bidders"
                    className="pl-9"
                    placeholder="Search tenders or bidders"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </div>
                <Select value={riskFilter} onValueChange={(value) => value && setRiskFilter(value)}>
                  <SelectTrigger aria-label="Filter by risk">
                    <SelectValue placeholder="All risk levels" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All risk levels</SelectItem>
                    <SelectItem value="high-critical">High or critical</SelectItem>
                    <SelectItem value="Critical">Critical</SelectItem>
                    <SelectItem value="High">High</SelectItem>
                    <SelectItem value="Medium">Medium</SelectItem>
                    <SelectItem value="Low">Low</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={departmentFilter} onValueChange={(value) => value && setDepartmentFilter(value)}>
                  <SelectTrigger aria-label="Filter by department">
                    <SelectValue placeholder="All departments" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All departments</SelectItem>
                    {departments.map((department) => (
                      <SelectItem key={department} value={department}>{department}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={financialYearFilter} onValueChange={(value) => value && setFinancialYearFilter(value)}>
                  <SelectTrigger aria-label="Filter by financial year">
                    <SelectValue placeholder="All years" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All years</SelectItem>
                    {meta.financialYears.map((year) => <SelectItem key={year} value={year}>{year}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>

            {decisionMessage && (
              <div role="status" className="border-b bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
                {decisionMessage}
              </div>
            )}

            <CardContent className="p-0">
              <ScrollArea className="h-[680px]">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] text-sm">
                    <thead className="sticky top-0 z-10 bg-muted/95 text-left text-xs text-muted-foreground backdrop-blur">
                      <tr className="border-b">
                        <th className="px-3 py-3 font-medium">
                          <SortButton label="Tender" active={sortKey === "title"} descending={sortDescending} onClick={() => changeSort("title")} />
                        </th>
                        <th className="px-3 py-3 font-medium">Department</th>
                        <th className="px-3 py-3 text-right font-medium">
                          <SortButton label="Est. value" active={sortKey === "value"} descending={sortDescending} onClick={() => changeSort("value")} />
                        </th>
                        <th className="px-3 py-3 font-medium">
                          <SortButton label="Risk" active={sortKey === "risk"} descending={sortDescending} onClick={() => changeSort("risk")} />
                        </th>
                        <th className="px-3 py-3 text-right font-medium">Quick actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTenders.map((tender) => {
                        const isSelected = selectedTender?.id === tender.id;
                        const decision = decisions[tender.id]?.status;
                        return (
                          <tr
                            key={tender.id}
                            aria-selected={isSelected}
                            onClick={() => setSelectedTenderId(tender.id)}
                            className={cn(
                              "cursor-pointer border-b transition-colors hover:bg-muted/50",
                              isSelected && "bg-primary/5"
                            )}
                          >
                            <td className="max-w-[230px] px-3 py-3">
                              <div className="font-mono text-xs font-semibold text-primary">{tender.id}</div>
                              <div className="mt-1 truncate font-medium" title={tender.title}>{tender.title}</div>
                            </td>
                            <td className="max-w-[150px] truncate px-3 py-3 text-xs text-muted-foreground" title={tender.department}>
                              {tender.department}
                            </td>
                            <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-xs">
                              {formatCurrency(tender.estimatedValue)}
                            </td>
                            <td className="px-3 py-3">
                              <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-1 text-xs font-medium", riskStyles[tender.riskBand])}>
                                {tender.riskBand}
                                <span className="opacity-75">{tender.riskScore}</span>
                              </span>
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex justify-end gap-1" onClick={(event) => event.stopPropagation()}>
                                <Button render={<Link href={`/tender/${tender.id}`} />} nativeButton={false} size="sm" variant="ghost" className="h-7 px-2 text-xs">
                                  View
                                </Button>
                                <Button render={<Link href={`/government/analyze?tender=${encodeURIComponent(tender.id)}`} />} nativeButton={false} size="sm" variant="ghost" className="h-7 px-2 text-xs">
                                  Analyze
                                </Button>
                                {decision ? (
                                  <Badge variant={decision === "Approved" ? "secondary" : "destructive"} className="h-7">
                                    {decision}
                                  </Badge>
                                ) : (
                                  <>
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      className="size-7 text-green-700 hover:bg-green-500/10 hover:text-green-700 dark:text-green-400"
                                      aria-label={`Approve ${tender.id}`}
                                      title="Approve for this session"
                                      onClick={() => recordDecision(tender, "Approved")}
                                    >
                                      <Check className="size-4" />
                                    </Button>
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      className="size-7 text-destructive hover:bg-destructive/10"
                                      aria-label={`Reject ${tender.id}`}
                                      title="Reject for this session"
                                      onClick={() => recordDecision(tender, "Rejected")}
                                    >
                                      <X className="size-4" />
                                    </Button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {filteredTenders.length === 0 && (
                        <tr>
                          <td colSpan={5} className="px-4 py-12 text-center text-muted-foreground">
                            No tenders match these filters.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          <Card className="min-w-0">
            {selectedTender ? (
              <>
                <CardHeader className="border-b">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <CardDescription className="font-mono">{selectedTender.id}</CardDescription>
                      <CardTitle className="mt-1 text-lg leading-snug">{selectedTender.title}</CardTitle>
                      <CardDescription className="mt-1">
                        {selectedTender.department} · {selectedTender.category} · FY {selectedTender.financialYear}
                      </CardDescription>
                    </div>
                    <span className={cn("shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold", riskStyles[selectedTender.riskBand])}>
                      {selectedTender.riskBand} · {selectedTender.riskScore}
                    </span>
                  </div>
                  <RiskScoreExplanation tender={selectedTender} />
                </CardHeader>
                <Tabs defaultValue="bidders" className="min-w-0">
                  <div className="overflow-x-auto border-b px-4">
                    <TabsList className="w-full min-w-[350px]">
                      <TabsTrigger value="bidders">Bidder comparison</TabsTrigger>
                      <TabsTrigger value="evidence">Evidence</TabsTrigger>
                      <TabsTrigger value="copilot">Voice copilot</TabsTrigger>
                    </TabsList>
                  </div>
                  <TabsContent value="bidders" className="p-4">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <div>
                        <h2 className="font-semibold">Bid comparison</h2>
                        <p className="text-xs text-muted-foreground">{selectedTender.bids.length} bids · estimate {formatCurrency(selectedTender.estimatedValue)}</p>
                      </div>
                      <Badge variant="outline">{selectedTender.bids.filter((bid) => bid.isWinner).length} awarded</Badge>
                    </div>
                    {selectedTender.bids.length > 0 ? (
                      <div className="grid gap-3 sm:grid-cols-2">
                        {[...selectedTender.bids]
                          .sort((a, b) => a.value.amount - b.value.amount)
                          .map((bid) => (
                            <div
                              key={bid.bidId}
                              className={cn(
                                "min-w-0 rounded-lg border p-3",
                                bid.isWinner ? "border-green-500/40 bg-green-500/5" : "border-border/70"
                              )}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="line-clamp-2 text-sm font-medium">{bid.supplier.name}</p>
                                {bid.isWinner && <Badge className="shrink-0 bg-green-600 text-white">Winner</Badge>}
                              </div>
                              <p className="mt-3 font-mono text-base font-semibold">{formatCurrency(bid.value.amount)}</p>
                              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                                <div>
                                  <p className="text-muted-foreground">vs estimate</p>
                                  <p className="mt-0.5 font-medium">
                                    {selectedTender.estimatedValue > 0
                                      ? `${((bid.value.amount / selectedTender.estimatedValue - 1) * 100).toFixed(1)}%`
                                      : "—"}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-muted-foreground">Tech / financial</p>
                                  <p className="mt-0.5 font-medium">{bid.technicalScore} / {bid.financialScore}</p>
                                </div>
                              </div>
                            </div>
                          ))}
                      </div>
                    ) : (
                      <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                        No bid records are available for this tender.
                      </p>
                    )}
                  </TabsContent>
                  <TabsContent value="evidence" className="p-3 sm:p-4">
                    <EvidenceCard tender={selectedTender} className="border-0 shadow-none ring-0" />
                  </TabsContent>
                  <TabsContent value="copilot" className="p-3 sm:p-4">
                    <Suspense fallback={<div className="py-12 text-center text-sm text-muted-foreground">Loading Voice Copilot…</div>}>
                      <EnhancedVoiceCopilot
                        key={selectedTender.id}
                        initialMode="auditor"
                        tenderContext={{ id: selectedTender.id, title: selectedTender.title }}
                      />
                    </Suspense>
                  </TabsContent>
                </Tabs>
              </>
            ) : (
              <CardContent className="py-16 text-center text-sm text-muted-foreground">
                Select a tender to review its bids, evidence, and copilot.
              </CardContent>
            )}
          </Card>
        </section>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  detail,
  color,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  detail: string;
  color: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-3 p-4">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-1 truncate text-2xl font-bold tracking-tight" title={value}>{value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
        </div>
        <Icon className={cn("mt-0.5 size-5 shrink-0", color)} />
      </CardContent>
    </Card>
  );
}

function SortButton({
  label,
  active,
  descending,
  onClick,
}: {
  label: string;
  active: boolean;
  descending: boolean;
  onClick: () => void;
}) {
  const Icon = active ? (descending ? ArrowDown : ArrowUp) : ArrowUpDown;
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 hover:text-foreground"
      aria-label={`Sort by ${label}`}
    >
      {label}
      <Icon className="size-3.5" />
    </button>
  );
}
