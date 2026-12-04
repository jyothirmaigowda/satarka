"use client";

import { Tender } from "./data";

// ============================================================
// FEATURE ENGINEERING
// ============================================================

export interface RiskFeatures {
  bidCount: number;
  singleBidder: boolean;
  bidSpreadRatio: number; // max bid / min bid
  winnerBidVsEstimate: number; // winner bid / estimated value
  coverBidRatio: number; // % of bids > 1.15 * estimate
  amendmentCount: number;
  amendmentSpikeRatio: number; // max revised / original
  amendmentTotalIncrease: number; // total % increase
  citizenReportCount: number;
  citizenClusteredCount: number;
  citizenClusterMaxSize: number;
  sharedDirectorCount: number;
  sharedAddressCount: number;
  suspiciousVendorCount: number;
  departmentAvgRisk: number;
  categoryAvgRisk: number;
  fyAvgRisk: number;
}

export function extractFeatures(tender: Tender): RiskFeatures {
  const bids = tender.bids;
  const amendments = tender.amendments;
  const reports = tender.citizenReports;

  const bidAmounts = bids.map((b) => b.value.amount);
  const minBid = Math.min(...bidAmounts);
  const maxBid = Math.max(...bidAmounts);
  const winnerBid = bids.find((b) => b.isWinner)?.value.amount || 0;

  return {
    bidCount: bids.length,
    singleBidder: bids.length === 1,
    bidSpreadRatio: minBid > 0 ? maxBid / minBid : 1,
    winnerBidVsEstimate: tender.estimatedValue > 0 ? winnerBid / tender.estimatedValue : 1,
    coverBidRatio: bids.filter((b) => b.value.amount > tender.estimatedValue * 1.15).length / Math.max(bids.length, 1),
    amendmentCount: amendments.length,
    amendmentSpikeRatio:
      amendments.length > 0
        ? Math.max(...amendments.map((a) => a.revisedValue.amount / Math.max(a.originalValue.amount, 1)))
        : 1,
    amendmentTotalIncrease:
      amendments.length > 0
        ? amendments.reduce((sum, a) => sum + (a.revisedValue.amount - a.originalValue.amount) / Math.max(a.originalValue.amount, 1), 0)
        : 0,
    citizenReportCount: reports.length,
    citizenClusteredCount: reports.filter((r) => r.isClustered).length,
    citizenClusterMaxSize: Math.max(0, ...reports.map((r) => r.clusterSize)),
    sharedDirectorCount: 0, // Would need graph analysis
    sharedAddressCount: 0,
    suspiciousVendorCount: bids.filter(() => {
      // This would need vendor lookup
      return false;
    }).length,
    departmentAvgRisk: 0, // Would need aggregation
    categoryAvgRisk: 0,
    fyAvgRisk: 0,
  };
}

// ============================================================
// SHAP-LIKE EXPLANATIONS (deterministic for demo)
// ============================================================

export interface FeatureContribution {
  feature: string;
  value: number;
  contribution: number; // positive = increases risk
  description: string;
}

export function explainRiskScore(tender: Tender): FeatureContribution[] {
  const features = extractFeatures(tender);
  const contributions: FeatureContribution[] = [];

  // Bid count
  if (features.singleBidder) {
    contributions.push({
      feature: "single_bidder",
      value: 1,
      contribution: 15,
      description: "Only one bidder — no competitive pressure",
    });
  } else if (features.bidCount >= 5) {
    contributions.push({
      feature: "healthy_competition",
      value: features.bidCount,
      contribution: -10,
      description: `${features.bidCount} bidders — healthy competition`,
    });
  }

  // Bid spread
  if (features.bidSpreadRatio > 1.5) {
    contributions.push({
      feature: "high_bid_spread",
      value: features.bidSpreadRatio,
      contribution: 12,
      description: `Bid spread ${(features.bidSpreadRatio * 100).toFixed(0)}% — possible cover bidding`,
    });
  }

  // Winner vs estimate
  if (features.winnerBidVsEstimate < 0.9) {
    contributions.push({
      feature: "low_winning_bid",
      value: features.winnerBidVsEstimate,
      contribution: 8,
      description: `Winning bid ${((1 - features.winnerBidVsEstimate) * 100).toFixed(0)}% below estimate — possible lowballing`,
    });
  } else if (features.winnerBidVsEstimate > 1.1) {
    contributions.push({
      feature: "high_winning_bid",
      value: features.winnerBidVsEstimate,
      contribution: 10,
      description: `Winning bid ${((features.winnerBidVsEstimate - 1) * 100).toFixed(0)}% above estimate`,
    });
  }

  // Cover bids
  if (features.coverBidRatio > 0.3) {
    contributions.push({
      feature: "cover_bids",
      value: features.coverBidRatio,
      contribution: 15,
      description: `${(features.coverBidRatio * 100).toFixed(0)}% of bids >15% above estimate — likely cover bids`,
    });
  }

  // Amendments
  if (features.amendmentCount > 0) {
    if (features.amendmentSpikeRatio > 1.5) {
      contributions.push({
        feature: "amendment_spike",
        value: features.amendmentSpikeRatio,
        contribution: 20,
        description: `Post-award amendment increased value by ${((features.amendmentSpikeRatio - 1) * 100).toFixed(0)}%`,
      });
    } else if (features.amendmentTotalIncrease > 0.2) {
      contributions.push({
        feature: "cumulative_amendments",
        value: features.amendmentTotalIncrease,
        contribution: 10,
        description: `Cumulative amendments increased value by ${(features.amendmentTotalIncrease * 100).toFixed(0)}%`,
      });
    }
  }

  // Citizen reports
  if (features.citizenClusteredCount > 0) {
    contributions.push({
      feature: "citizen_cluster",
      value: features.citizenClusterMaxSize,
      contribution: 18,
      description: `${features.citizenClusteredCount} clustered citizen reports (max ${features.citizenClusterMaxSize} per location) — ground truth corroboration`,
    });
  } else if (features.citizenReportCount > 0) {
    contributions.push({
      feature: "isolated_reports",
      value: features.citizenReportCount,
      contribution: 5,
      description: `${features.citizenReportCount} isolated citizen complaints — verify independently`,
    });
  }

  // Shared director/address (from signals)
  if (tender.signals.includes("shared_director_address")) {
    contributions.push({
      feature: "shared_director_address",
      value: 1,
      contribution: 25,
      description: "Winning vendor shares director/address with other bidders — collusion indicator",
    });
  }

  // Sort by contribution magnitude
  return contributions.sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));
}

// ============================================================
// RISK SCORE CALCULATION (matches Python generator)
// ============================================================

export interface RiskScoreFactor {
  id: string;
  label: string;
  points: number;
  explanation: string;
}

export function getRiskScoreBreakdown(tender: Tender): { score: number; factors: RiskScoreFactor[] } {
  const factors: RiskScoreFactor[] = [];
  const hasSignal = (signal: string) => tender.signals.includes(signal);

  if (hasSignal("shared_director_address") || hasSignal("cover_bidding_pattern")) {
    factors.push({
      id: "linked-bidders",
      label: "Linked bidders / possible coordinated bids",
      points: 40,
      explanation: "Shared director or address, or a cover-bid pattern, was flagged.",
    });
  }
  if (hasSignal("amendment_spike")) {
    factors.push({
      id: "amendment-spike",
      label: "Large post-award amendment",
      points: 25,
      explanation: "At least one amendment increased the value by more than 30%.",
    });
  }
  if (hasSignal("citizen_complaint_cluster")) {
    factors.push({
      id: "citizen-cluster",
      label: "Grouped citizen reports",
      points: 20,
      explanation: "Multiple reports were clustered for this tender.",
    });
  }
  if (hasSignal("single_bidder")) {
    factors.push({
      id: "single-bidder",
      label: "Only one bid received",
      points: 10,
      explanation: "There was no competing bid in the dataset.",
    });
  }
  if (hasSignal("high_bid_spread")) {
    factors.push({
      id: "high-bid",
      label: "Bid substantially above estimate",
      points: 10,
      explanation: "At least one bid was more than 30% above the estimate.",
    });
  }

  const benignReason = tender.benignChecks.find((check) => /specialty|tunnel|proton/i.test(check));
  if (benignReason) {
    factors.push({
      id: "specialty-adjustment",
      label: "Specialist-work adjustment",
      points: -15,
      explanation: benignReason,
    });
  }

  const rawScore = factors.reduce((total, factor) => total + factor.points, 0);
  return { score: Math.max(0, Math.min(100, rawScore)), factors };
}

export function calculateRiskScore(tender: Tender): number {
  return getRiskScoreBreakdown(tender).score;
}

export function getRiskBand(score: number): Tender["riskBand"] {
  if (score <= 30) return "Low";
  if (score <= 60) return "Medium";
  if (score <= 80) return "High";
  return "Critical";
}

// ============================================================
// PEER BENCHMARKING (z-scores)
// ============================================================

export interface PeerBenchmark {
  tenderId: string;
  peerGroup: string; // "dept|category|fy"
  peerCount: number;
  peerMean: number;
  peerStd: number;
  zScore: number;
  percentile: number;
}

export function calculatePeerZScores(tender: Tender, allTenders: Tender[]): PeerBenchmark[] {
  const benchmarks: PeerBenchmark[] = [];
  const dimensions = [
    { key: "department", label: "Department" },
    { key: "category", label: "Category" },
    { key: "financialYear", label: "FY" },
  ];

  for (const dim of dimensions) {
    const peers = allTenders.filter((t) => t[dim.key as keyof Tender] === tender[dim.key as keyof Tender] && t.id !== tender.id);
    if (peers.length < 5) continue;

    const values = peers.map((p) => p.riskScore);
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const std = Math.sqrt(values.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / values.length);
    const zScore = std > 0 ? (tender.riskScore - mean) / std : 0;
    const percentile = (values.filter((v) => v <= tender.riskScore).length / values.length) * 100;

    benchmarks.push({
      tenderId: tender.id,
      peerGroup: `${dim.label}: ${tender[dim.key as keyof Tender]}`,
      peerCount: peers.length,
      peerMean: Math.round(mean),
      peerStd: Math.round(std),
      zScore: Math.round(zScore * 100) / 100,
      percentile: Math.round(percentile),
    });
  }

  return benchmarks;
}

// ============================================================
// COVER BID DETECTION
// ============================================================

export interface CoverBidAnalysis {
  isCoverBid: boolean;
  coverBidCount: number;
  suspectedCoverBids: Array<{ bidId: string; vendorName: string; ratio: number }>;
  winnerMargin: number; // (L2 - L1) / L1
}

export function analyzeCoverBids(tender: Tender): CoverBidAnalysis {
  const sortedBids = [...tender.bids].sort((a, b) => a.value.amount - b.value.amount);
  const winner = sortedBids[0];
  const runnerUp = sortedBids[1];

  const winnerMargin = runnerUp ? (runnerUp.value.amount - winner.value.amount) / winner.value.amount : 0;

  const suspectedCoverBids = sortedBids
    .slice(1)
    .filter((b) => b.value.amount > tender.estimatedValue * 1.15)
    .map((b) => ({
      bidId: b.bidId,
      vendorName: b.supplier.name,
      ratio: b.value.amount / tender.estimatedValue,
    }));

  return {
    isCoverBid: suspectedCoverBids.length >= 2 && winnerMargin < 0.05,
    coverBidCount: suspectedCoverBids.length,
    suspectedCoverBids,
    winnerMargin,
  };
}