"use client";

import tendersData from "@/../public/data/tenders.json";

// ============================================================
// TYPES (aligned with OCDS + SATARKA extensions)
// ============================================================

export interface SourceRef {
  tenderNotice: string;
  bidSheet: string;
  awardLetter: string;
  amendments: string;
  payments: string;
}

export interface Bid {
  bidId: string;
  tenderId: string;
  supplier: { id: string; name: string };
  value: { amount: number; currency: string };
  isWinner: boolean;
  technicalScore: number;
  financialScore: number;
}

export interface Amendment {
  id: string;
  tenderId: string;
  date: string;
  originalValue: { amount: number; currency: string };
  revisedValue: { amount: number; currency: string };
  justification: string;
}

export interface Payment {
  id: string;
  tenderId: string;
  date: string;
  amount: { amount: number; currency: string };
  milestone: string;
  status: string;
}

export interface CitizenReport {
  id: string;
  tenderId: string;
  date: string;
  issueType: string;
  description: string;
  location: string;
  language: string;
  mediaUrls: string[];
  isClustered: boolean;
  clusterSize: number;
}

export interface Tender {
  id: string;
  title: string;
  department: string;
  category: string;
  financialYear: string;
  estimatedValue: number;
  currency: string;
  status: string;
  dates: { published: string; bidDeadline: string; awarded: string };
  buyer: { name: string; id: string };
  awards: Array<{ bidId: string; supplier: { id: string; name: string }; value: { amount: number; currency: string }; date: string }>;
  bids: Bid[];
  amendments: Amendment[];
  payments: Payment[];
  citizenReports: CitizenReport[];
  riskScore: number;
  riskBand: "Low" | "Medium" | "High" | "Critical";
  signals: string[];
  benignChecks: string[];
  sourceRef: SourceRef;
}

export interface Vendor {
  id: string;
  name: string;
  canonical_name: string;
  registered_address: string;
  directors: string[];
  contacts: string[];
  gstin: string;
  pan: string;
  udyam: string;
  is_suspicious: boolean;
  ring: string | null;
}

export interface Meta {
  generatedAt: string;
  totalTenders: number;
  totalVendors: number;
  financialYears: string[];
  departments: string[];
  categories: string[];
}

export interface TendData {
  meta: Meta;
  tenders: Tender[];
  vendors: Vendor[];
}

// ============================================================
// DATA ACCESS
// ============================================================

let cachedData: TendData | null = null;

export function getData(): TendData {
  if (!cachedData) {
    cachedData = tendersData as unknown as TendData;
  }
  return cachedData;
}

export function getTenders(): Tender[] {
  return getData().tenders;
}

export function getVendors(): Vendor[] {
  return getData().vendors;
}

export function getMeta(): Meta {
  return getData().meta;
}

export function getTenderById(id: string): Tender | undefined {
  return getTenders().find((t) => t.id === id);
}

export function getTendersByDepartment(dept: string): Tender[] {
  return getTenders().filter((t) => t.department === dept);
}

export function getTendersByFY(fy: string): Tender[] {
  return getTenders().filter((t) => t.financialYear === fy);
}

export function getTendersByCategory(cat: string): Tender[] {
  return getTenders().filter((t) => t.category === cat);
}

export function getTendersByRiskBand(band: Tender["riskBand"]): Tender[] {
  return getTenders().filter((t) => t.riskBand === band);
}

export function getCriticalTenders(limit = 10): Tender[] {
  return getTenders()
    .filter((t) => t.riskBand === "Critical" || t.riskBand === "High")
    .sort((a, b) => b.riskScore - a.riskScore)
    .slice(0, limit);
}

// ============================================================
// AGGREGATIONS FOR HEATMAPS
// ============================================================

export interface HeatmapCell {
  x: string; // department or category
  y: string; // financial year
  value: number; // avg risk score or count
  count: number;
  criticalCount: number;
}

export function getDeptFYHeatmap(): HeatmapCell[] {
  const tenders = getTenders();
  const depts = getMeta().departments;
  const fys = getMeta().financialYears;
  const cells: HeatmapCell[] = [];

  for (const dept of depts) {
    for (const fy of fys) {
      const subset = tenders.filter((t) => t.department === dept && t.financialYear === fy);
      const count = subset.length;
      if (count === 0) continue;
      const avgRisk = subset.reduce((s, t) => s + t.riskScore, 0) / count;
      const criticalCount = subset.filter((t) => t.riskBand === "Critical" || t.riskBand === "High").length;
      cells.push({ x: dept, y: fy, value: Math.round(avgRisk), count, criticalCount });
    }
  }
  return cells;
}

export function getCategoryFYHeatmap(): HeatmapCell[] {
  const tenders = getTenders();
  const cats = getMeta().categories;
  const fys = getMeta().financialYears;
  const cells: HeatmapCell[] = [];

  for (const cat of cats) {
    for (const fy of fys) {
      const subset = tenders.filter((t) => t.category === cat && t.financialYear === fy);
      const count = subset.length;
      if (count === 0) continue;
      const avgRisk = subset.reduce((s, t) => s + t.riskScore, 0) / count;
      const criticalCount = subset.filter((t) => t.riskBand === "Critical" || t.riskBand === "High").length;
      cells.push({ x: cat, y: fy, value: Math.round(avgRisk), count, criticalCount });
    }
  }
  return cells;
}

// ============================================================
// VENDOR LOOKUPS
// ============================================================

export function getVendorById(id: string): Vendor | undefined {
  return getVendors().find((v) => v.id === id);
}

export function getVendorsByDirector(directorId: string): Vendor[] {
  return getVendors().filter((v) => v.directors.includes(directorId));
}

export function getVendorsByAddress(address: string): Vendor[] {
  return getVendors().filter((v) => v.registered_address === address);
}

export function getSuspiciousVendors(): Vendor[] {
  return getVendors().filter((v) => v.is_suspicious);
}

// ============================================================
// RISK HELPERS
// ============================================================

export function getRiskBandColor(band: Tender["riskBand"]): string {
  switch (band) {
    case "Critical":
      return "bg-destructive text-destructive-foreground";
    case "High":
      return "bg-orange-500 text-white";
    case "Medium":
      return "bg-yellow-500 text-black";
    case "Low":
      return "bg-green-500 text-white";
  }
}

export function getRiskBandVariant(band: Tender["riskBand"]): "default" | "destructive" | "secondary" | "outline" {
  switch (band) {
    case "Critical":
      return "destructive";
    case "High":
      return "default";
    case "Medium":
      return "secondary";
    case "Low":
      return "outline";
  }
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat("en-IN").format(num);
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}