"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Ban,
  Check,
  ExternalLink,
  PauseCircle,
  Search,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getTenders, getVendorById, getVendors } from "@/lib/data";
import { cn } from "@/lib/utils";

export type BidderDecisionStatus = "Accept" | "Hold" | "Reject";

export interface WeightedFactor {
  key: string;
  label: string;
  weightPct: number;
  score: number; // 0..100
}

export interface BidderRiskProfile {
  id: string;
  vendorId: string;
  name: string;
  shortName: string;
  city: string;
  bidCrore: number;
  vsMedianPct: number;
  tenderId: string;
  department: string;
  fraudRisk: number; // 0..100 weighted
  recommendation: BidderDecisionStatus;
  primaryReason: string;
  factors: WeightedFactor[];
}

const DECISIONS_STORAGE_KEY = "satarka_bidder_decisions_v1";

function loadStoredDecisions(): Record<string, BidderDecisionStatus> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(DECISIONS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, BidderDecisionStatus>) : {};
  } catch {
    return {};
  }
}

function extractCity(address: string): string {
  if (!address) return "Karnataka";
  const parts = address
    .split(/[,\n-]+/)
    .map((p) => p.trim())
    .filter((p) => p && !/^\d{6}$/.test(p));
  const last = parts[parts.length - 1] || "Bengaluru";
  return last.length > 18 ? last.slice(0, 18) : last;
}

function statusFromRisk(risk: number): BidderDecisionStatus {
  if (risk >= 65) return "Reject";
  if (risk >= 35) return "Hold";
  return "Accept";
}

function colorForStatus(status: BidderDecisionStatus) {
  if (status === "Reject") {
    return {
      hex: "#c53030",
      text: "text-[#c53030] dark:text-red-400",
      bg: "bg-[#c53030] text-white",
      softBg: "bg-red-50/80 dark:bg-red-950/20",
      bar: "bg-[#c53030]",
    };
  }
  if (status === "Hold") {
    return {
      hex: "#d97706",
      text: "text-[#d97706] dark:text-amber-400",
      bg: "bg-[#d97706] text-white",
      softBg: "bg-amber-50/80 dark:bg-amber-950/20",
      bar: "bg-[#d97706]",
    };
  }
  return {
    hex: "#15803d",
    text: "text-[#15803d] dark:text-emerald-400",
    bg: "bg-[#15803d] text-white",
    softBg: "bg-emerald-50/80 dark:bg-emerald-950/20",
    bar: "bg-[#15803d]",
  };
}

function buildBidderProfiles(tenderFilter: string): BidderRiskProfile[] {
  const tenders = getTenders();
  const vendors = getVendors();

  // Precompute vendor-level stats from OCDS tenders
  const vendorAgg = new Map<
    string,
    {
      tenderCount: number;
      amendmentsCount: number;
      spikeCount: number;
      citizenReports: number;
      clusteredReports: number;
      uncompletedCount: number;
      coverOrSpreadCount: number;
      sampleBidAmount: number;
      sampleEstimate: number;
      sampleTenderId: string;
      sampleDept: string;
      allBidsForTender: number[];
    }
  >();

  for (const t of tenders) {
    if (tenderFilter !== "all" && t.id !== tenderFilter) continue;
    const bidAmounts = t.bids.map((b) => b.value.amount);
    for (const bid of t.bids) {
      const vid = bid.supplier.id;
      const cur = vendorAgg.get(vid) || {
        tenderCount: 0,
        amendmentsCount: 0,
        spikeCount: 0,
        citizenReports: 0,
        clusteredReports: 0,
        uncompletedCount: 0,
        coverOrSpreadCount: 0,
        sampleBidAmount: bid.value.amount,
        sampleEstimate: t.estimatedValue,
        sampleTenderId: t.id,
        sampleDept: t.department,
        allBidsForTender: bidAmounts,
      };
      cur.tenderCount += 1;
      cur.amendmentsCount += t.amendments.length;
      if (t.signals.includes("amendment_spike")) cur.spikeCount += 1;
      cur.citizenReports += t.citizenReports.length;
      cur.clusteredReports += t.citizenReports.filter((r) => r.isClustered).length;
      if (t.status !== "completed") cur.uncompletedCount += 1;
      if (t.signals.includes("cover_bidding_pattern") || t.signals.includes("high_bid_spread")) {
        cur.coverOrSpreadCount += 1;
      }
      // Prefer keeping the highest-signal tender as sample context
      if (t.riskScore >= 50) {
        cur.sampleBidAmount = bid.value.amount;
        cur.sampleEstimate = t.estimatedValue;
        cur.sampleTenderId = t.id;
        cur.sampleDept = t.department;
        cur.allBidsForTender = bidAmounts;
      }
      vendorAgg.set(vid, cur);
    }
  }

  // Count shared directors & addresses across vendor registry
  const dirCounts = new Map<string, string[]>();
  const addrCounts = new Map<string, string[]>();
  for (const v of vendors) {
    for (const d of v.directors) {
      dirCounts.set(d, [...(dirCounts.get(d) || []), v.name]);
    }
    addrCounts.set(v.registered_address, [...(addrCounts.get(v.registered_address) || []), v.name]);
  }

  const profiles: BidderRiskProfile[] = [];
  for (const [vid, agg] of vendorAgg.entries()) {
    const vendor = getVendorById(vid);
    const name = vendor?.name || vid;
    const shortName = name.split(/\s+/).slice(0, 2).join(" ");
    const city = extractCity(vendor?.registered_address || agg.sampleDept);

    const sortedBids = [...agg.allBidsForTender].sort((a, b) => a - b);
    const medianBid =
      sortedBids.length > 0 ? sortedBids[Math.floor(sortedBids.length / 2)] : agg.sampleEstimate;
    const vsMedianPct = medianBid > 0 ? Math.round(((agg.sampleBidAmount - medianBid) / medianBid) * 100) : 0;

    // Deterministic 6-factor scoring (0..100 each)
    const delaysScore = Math.min(95, Math.round(12 + (agg.amendmentsCount / Math.max(agg.tenderCount, 1)) * 22 + agg.spikeCount * 16));
    const abandonedScore = Math.min(95, Math.round(8 + (agg.uncompletedCount / Math.max(agg.tenderCount, 1)) * 34 + (agg.clusteredReports > 0 ? 32 : 0)));
    const docMismatchScore = Math.min(95, Math.round(10 + agg.spikeCount * 28 + (vendor?.is_suspicious ? 28 : 0)));

    const sharedPeersDir = (vendor?.directors || []).flatMap((d) => (dirCounts.get(d) || []).filter((n) => n !== name));
    const sharedPeersAddr = (addrCounts.get(vendor?.registered_address || "") || []).filter((n) => n !== name);
    const hasLink = sharedPeersDir.length > 0 || sharedPeersAddr.length > 0 || Boolean(vendor?.ring);
    const linksScore = Math.min(
      96,
      vendor?.is_suspicious ? 76 + Math.min(20, sharedPeersDir.length * 10) : hasLink ? 46 : 10
    );

    const absSpread = Math.abs(vsMedianPct);
    const priceScore = Math.min(
      95,
      Math.round(12 + Math.min(48, absSpread * 1.9) + (agg.coverOrSpreadCount > 0 ? 22 : 0))
    );

    const publicRatingScore = Math.min(
      95,
      Math.round(10 + agg.clusteredReports * 24 + agg.citizenReports * 8)
    );

    const factors: WeightedFactor[] = [
      { key: "delays", label: "History of delays", weightPct: 20, score: delaysScore },
      { key: "abandoned", label: "Abandoned projects", weightPct: 15, score: abandonedScore },
      { key: "mismatch", label: "Document mismatch", weightPct: 20, score: docMismatchScore },
      { key: "links", label: "Links to other bidders", weightPct: 15, score: linksScore },
      { key: "price", label: "Price vs similar projects", weightPct: 15, score: priceScore },
      { key: "public", label: "Public rating", weightPct: 15, score: publicRatingScore },
    ];

    const fraudRisk = Math.min(
      99,
      Math.max(
        4,
        Math.round(factors.reduce((sum, f) => sum + f.score * (f.weightPct / 100), 0))
      )
    );
    const recommendation = statusFromRisk(fraudRisk);

    let primaryReason = "Clean compliance & competitive bid pricing";
    if (sharedPeersDir.length > 0) {
      primaryReason = `Shares director with ${sharedPeersDir[0]}`;
    } else if (sharedPeersAddr.length > 0) {
      primaryReason = `Shares registered address with ${sharedPeersAddr[0]}`;
    } else if (agg.clusteredReports > 0) {
      primaryReason = `${agg.clusteredReports} clustered citizen field complaints`;
    } else if (agg.spikeCount > 0) {
      primaryReason = `Post-award amendment value spike (+30%)`;
    } else if (vsMedianPct <= -12) {
      primaryReason = `Bid ${Math.abs(vsMedianPct)}% below median`;
    } else if (vsMedianPct >= 12) {
      primaryReason = `Bid ${vsMedianPct}% above median`;
    } else if (agg.uncompletedCount > 0 && fraudRisk >= 35) {
      primaryReason = `${agg.uncompletedCount} pending / delayed contract milestone(s)`;
    }

    profiles.push({
      id: `${agg.sampleTenderId}-${vid}`,
      vendorId: vid,
      name,
      shortName,
      city,
      bidCrore: Math.round((agg.sampleBidAmount / 1e7) * 10) / 10,
      vsMedianPct,
      tenderId: agg.sampleTenderId,
      department: agg.sampleDept,
      fraudRisk,
      recommendation,
      primaryReason,
      factors,
    });
  }

  // Sort highest risk first; when showing "all", select a balanced top slice (Reject + Hold + Accept) so charts mirror real portfolio distribution
  profiles.sort((a, b) => b.fraudRisk - a.fraudRisk);

  if (tenderFilter === "all" && profiles.length > 18) {
    const rejects = profiles.filter((p) => p.recommendation === "Reject").slice(0, 6);
    const holds = profiles.filter((p) => p.recommendation === "Hold").slice(0, 6);
    const accepts = profiles.filter((p) => p.recommendation === "Accept").slice(0, 6);
    return [...rejects, ...holds, ...accepts].sort((a, b) => b.fraudRisk - a.fraudRisk);
  }

  return profiles;
}

function SemiCircleGauge({ score, status }: { score: number; status: BidderDecisionStatus }) {
  const color = colorForStatus(status).hex;
  // Semi-circle path length for r=72: pi * 72 ≈ 226.19
  const radius = 72;
  const arcLen = Math.PI * radius;
  const filled = (Math.max(0, Math.min(100, score)) / 100) * arcLen;

  return (
    <div className="relative flex flex-col items-center justify-center">
      <svg viewBox="0 0 180 105" className="w-44 overflow-visible" aria-label={`Fraud risk ${score}%`}>
        <path
          d="M 18 90 A 72 72 0 0 1 162 90"
          fill="none"
          stroke="currentColor"
          strokeWidth="15"
          strokeLinecap="round"
          className="text-slate-200 dark:text-slate-800"
        />
        <path
          d="M 18 90 A 72 72 0 0 1 162 90"
          fill="none"
          stroke={color}
          strokeWidth="15"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${arcLen}`}
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute bottom-2 flex flex-col items-center text-center">
        <span className="text-3xl font-bold tracking-tight text-foreground">{score}%</span>
        <span className="text-xs text-muted-foreground">fraud risk</span>
      </div>
    </div>
  );
}

export function BidderRiskAnalytics({
  defaultView = "overview",
}: {
  defaultView?: "overview" | "inspector";
}) {
  const tenders = useMemo(
    () => getTenders().filter((t) => t.bids.length >= 3).slice(0, 40),
    []
  );
  const [selectedTenderScope, setSelectedTenderScope] = useState<string>("all");
  const [view, setView] = useState<"overview" | "inspector">(defaultView);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | BidderDecisionStatus>("All");
  const [decisions, setDecisions] = useState<Record<string, BidderDecisionStatus>>(loadStoredDecisions);
  const [selectedBidderId, setSelectedBidderId] = useState<string>("");

  const profiles = useMemo(() => {
    return buildBidderProfiles(selectedTenderScope).map((p) => {
      const override = decisions[p.vendorId];
      return override ? { ...p, recommendation: override } : p;
    });
  }, [selectedTenderScope, decisions]);

  const filteredProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return profiles.filter((p) => {
      if (statusFilter !== "All" && p.recommendation !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.tenderId.toLowerCase().includes(q)
      );
    });
  }, [profiles, searchQuery, statusFilter]);

  const activeBidder =
    filteredProfiles.find((p) => p.id === selectedBidderId) ??
    filteredProfiles[0] ??
    profiles[0] ??
    null;

  const setDecision = (vendorId: string, status: BidderDecisionStatus) => {
    const next = { ...decisions, [vendorId]: status };
    setDecisions(next);
    try {
      localStorage.setItem(DECISIONS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  // Donut data: Recommendation split
  const splitData = useMemo(() => {
    const accept = profiles.filter((p) => p.recommendation === "Accept").length;
    const hold = profiles.filter((p) => p.recommendation === "Hold").length;
    const reject = profiles.filter((p) => p.recommendation === "Reject").length;
    return [
      { name: "Accept", value: accept, color: "#15803d" },
      { name: "Hold", value: hold, color: "#d97706" },
      { name: "Reject", value: reject, color: "#c53030" },
    ].filter((d) => d.value > 0);
  }, [profiles]);

  // Bar chart data: top 6-8 bidders sorted highest risk first
  const barChartData = useMemo(() => {
    return profiles.slice(0, 8).map((p) => ({
      name: p.shortName.split(" ")[0],
      fullName: p.name,
      risk: p.fraudRisk,
      color: colorForStatus(p.recommendation).hex,
      id: p.id,
    }));
  }, [profiles]);

  const openBidderInInspector = (id: string) => {
    setSelectedBidderId(id);
    setView("inspector");
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar: View Switcher & Scope */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={view === "overview" ? "default" : "outline"}
            onClick={() => setView("overview")}
            className={cn(view === "overview" && "bg-[#0f2922] text-white hover:bg-[#163b31]")}
          >
            Risk Overview &amp; Charts
          </Button>
          <Button
            type="button"
            size="sm"
            variant={view === "inspector" ? "default" : "outline"}
            onClick={() => setView("inspector")}
            className={cn(view === "inspector" && "bg-[#0f2922] text-white hover:bg-[#163b31]")}
          >
            Bidder Risk Inspector ({profiles.length})
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Scope:</span>
          <Select value={selectedTenderScope} onValueChange={(v) => v && setSelectedTenderScope(v)}>
            <SelectTrigger className="h-8 w-[240px] text-xs">
              <SelectValue placeholder="Portfolio bidders" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Portfolio Mix (18 Representative Bidders)</SelectItem>
              {tenders.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.id} ({t.bids.length} bidders · {t.riskBand})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* VIEW 1: OVERVIEW CHARTS + HIGHEST RISK FIRST */}
      {view === "overview" && (
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]">
            {/* Donut: Recommendation split */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">Recommendation split</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col items-center">
                <div className="h-[220px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={splitData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={56}
                        outerRadius={86}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {splitData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value, name) => [`${value} bidder(s)`, String(name)]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-1 flex flex-wrap items-center justify-center gap-5 text-sm">
                  {[
                    { label: "Accept", color: "#15803d", count: splitData.find((d) => d.name === "Accept")?.value ?? 0 },
                    { label: "Hold", color: "#d97706", count: splitData.find((d) => d.name === "Hold")?.value ?? 0 },
                    { label: "Reject", color: "#c53030", count: splitData.find((d) => d.name === "Reject")?.value ?? 0 },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setStatusFilter(item.label as BidderDecisionStatus);
                        setView("inspector");
                      }}
                      className="inline-flex items-center gap-1.5 hover:opacity-80"
                    >
                      <span className="size-3 rounded-[2px]" style={{ backgroundColor: item.color }} />
                      <span className="font-medium" style={{ color: item.color }}>
                        {item.label} ({item.count})
                      </span>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Bar Chart: Risk by bidder with 35 & 65 threshold lines */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">Risk by bidder</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={barChartData} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.35} />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={{ fontSize: 12 }} />
                      <Tooltip
                        formatter={(value) => [`${value}% fraud risk`, "Score"]}
                        labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName || ""}
                      />
                      <ReferenceLine y={65} stroke="#c53030" strokeDasharray="4 4" strokeOpacity={0.6} />
                      <ReferenceLine y={35} stroke="#15803d" strokeDasharray="4 4" strokeOpacity={0.6} />
                      <Bar
                        dataKey="risk"
                        radius={[6, 6, 0, 0]}
                        className="cursor-pointer"
                        onClick={(entry) => {
                          if (entry && entry.id) openBidderInInspector(String(entry.id));
                        }}
                      >
                        {barChartData.map((entry) => (
                          <Cell key={entry.id} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Bottom List: Highest risk first */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between border-b pb-3">
              <CardTitle className="text-base font-semibold">Highest risk first</CardTitle>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("All");
                  setView("inspector");
                }}
                className="text-sm font-medium text-[#15803d] hover:underline dark:text-emerald-400"
              >
                View all
              </button>
            </CardHeader>
            <CardContent className="divide-y p-0">
              {profiles.slice(0, 6).map((p) => {
                const styles = colorForStatus(p.recommendation);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => openBidderInInspector(p.id)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition hover:bg-muted/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-sm text-foreground">{p.name}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">{p.primaryReason}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className={cn("font-mono text-sm font-bold", styles.text)}>
                        {p.fraudRisk}%
                      </span>
                      <span
                        className={cn(
                          "inline-flex min-w-[78px] items-center justify-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
                          styles.bg
                        )}
                      >
                        {p.recommendation === "Reject" && <XCircle className="size-3.5" />}
                        {p.recommendation === "Hold" && <PauseCircle className="size-3.5" />}
                        {p.recommendation === "Accept" && <Check className="size-3.5" />}
                        {p.recommendation}
                      </span>
                    </div>
                  </button>
                );
              })}
            </CardContent>
          </Card>
        </div>
      )}

      {/* VIEW 2: INTERACTIVE BIDDER RISK INSPECTOR */}
      {view === "inspector" && (
        <div className="grid items-start gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
          {/* Left Panel: Search + Pills + Bidder List */}
          <Card className="overflow-hidden">
            <CardContent className="space-y-3 p-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search bidder"
                  className="pl-9"
                  aria-label="Search bidder"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(["All", "Accept", "Hold", "Reject"] as const).map((pill) => {
                  const active = statusFilter === pill;
                  return (
                    <button
                      key={pill}
                      type="button"
                      onClick={() => setStatusFilter(pill)}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-medium transition",
                        active
                          ? "border-[#0f2922] bg-[#0f2922] text-white dark:border-emerald-400 dark:bg-emerald-500 dark:text-slate-950"
                          : "border-border bg-background text-muted-foreground hover:bg-muted"
                      )}
                    >
                      {pill}
                    </button>
                  );
                })}
              </div>

              <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
                {filteredProfiles.map((p) => {
                  const selected = activeBidder?.id === p.id;
                  const styles = colorForStatus(p.recommendation);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedBidderId(p.id)}
                      className={cn(
                        "flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition",
                        selected
                          ? "border-emerald-600/40 bg-emerald-500/[0.08] shadow-sm"
                          : "border-border bg-card hover:bg-muted/40"
                      )}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">{p.name}</p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          ₹{p.bidCrore} cr · {p.city}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className={cn("font-mono text-sm font-bold", styles.text)}>{p.fraudRisk}%</p>
                        <p className={cn("text-[11px] font-medium", styles.text)}>{p.recommendation}</p>
                      </div>
                    </button>
                  );
                })}
                {filteredProfiles.length === 0 && (
                  <p className="py-10 text-center text-xs text-muted-foreground">
                    No bidders match this filter.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Right Panel: Gauge + Action Buttons + Why this score */}
          {activeBidder ? (
            <div className="space-y-5">
              {/* Top Card: Arc Gauge + Decision Buttons */}
              <Card>
                <CardContent className="p-6">
                  <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
                    <SemiCircleGauge score={activeBidder.fraudRisk} status={activeBidder.recommendation} />

                    <div className="flex-1 space-y-3 text-center sm:text-left">
                      <div>
                        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-between">
                          <h2 className="text-2xl font-bold tracking-tight">{activeBidder.name}</h2>
                          <Link
                            href={`/tender/${activeBidder.tenderId}`}
                            className="inline-flex items-center gap-1 font-mono text-xs font-medium text-primary hover:underline"
                          >
                            {activeBidder.tenderId} <ExternalLink className="size-3" />
                          </Link>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {activeBidder.city} · bid ₹{activeBidder.bidCrore} crore (
                          {activeBidder.vsMedianPct > 0 ? `+${activeBidder.vsMedianPct}%` : `${activeBidder.vsMedianPct}%`} vs median)
                        </p>
                      </div>

                      <div>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
                            colorForStatus(activeBidder.recommendation).bg
                          )}
                        >
                          {activeBidder.recommendation === "Reject" && <Ban className="size-3.5" />}
                          {activeBidder.recommendation === "Hold" && <PauseCircle className="size-3.5" />}
                          {activeBidder.recommendation === "Accept" && <Check className="size-3.5" />}
                          {activeBidder.recommendation}
                        </span>
                      </div>

                      <div className="flex flex-wrap justify-center gap-2 pt-1 sm:justify-start">
                        <Button
                          type="button"
                          size="sm"
                          variant={activeBidder.recommendation === "Accept" ? "default" : "outline"}
                          onClick={() => setDecision(activeBidder.vendorId, "Accept")}
                          className={cn(
                            activeBidder.recommendation === "Accept"
                              ? "bg-[#15803d] text-white hover:bg-[#166534]"
                              : "border-[#15803d]/50 text-[#15803d] hover:bg-emerald-50 dark:text-emerald-400"
                          )}
                        >
                          Mark accept
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant={activeBidder.recommendation === "Hold" ? "default" : "outline"}
                          onClick={() => setDecision(activeBidder.vendorId, "Hold")}
                          className={cn(
                            activeBidder.recommendation === "Hold"
                              ? "bg-[#d97706] text-white hover:bg-[#b45309]"
                              : "border-[#d97706]/50 text-[#d97706] hover:bg-amber-50 dark:text-amber-400"
                          )}
                        >
                          Mark hold
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant={activeBidder.recommendation === "Reject" ? "default" : "outline"}
                          onClick={() => setDecision(activeBidder.vendorId, "Reject")}
                          className={cn(
                            activeBidder.recommendation === "Reject"
                              ? "bg-[#c53030] text-white hover:bg-[#9b2c2c]"
                              : "border-[#c53030]/50 text-[#c53030] hover:bg-red-50 dark:text-red-400"
                          )}
                        >
                          Mark reject
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Bottom Card: Why this score (6 Weighted Criteria Bars) */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-semibold">Why this score</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {activeBidder.factors.map((factor) => {
                    const barStatus = statusFromRisk(factor.score);
                    const styles = colorForStatus(barStatus);
                    return (
                      <div key={factor.key} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <span>
                            <span className="font-medium text-foreground">{factor.label}</span>{" "}
                            <span className="text-muted-foreground">(weight {factor.weightPct}%)</span>
                          </span>
                          <span className={cn("font-mono font-bold", styles.text)}>
                            {factor.score}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                          <div
                            className={cn("h-full rounded-full transition-all duration-500", styles.bar)}
                            style={{ width: `${factor.score}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            </div>
          ) : (
            <Card>
              <CardContent className="py-16 text-center text-sm text-muted-foreground">
                Select a bidder to inspect its fraud risk gauge and 6-factor score breakdown.
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
