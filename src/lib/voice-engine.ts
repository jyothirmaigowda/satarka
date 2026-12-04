"use client";

import {
  getCriticalTenders,
  getMeta,
  getSuspiciousVendors,
  getTenderById,
  getTenders,
  getTendersByRiskBand,
  getVendors,
} from "@/lib/data";
import { getRiskScoreBreakdown } from "@/lib/ml";
import { SAMPLE_DOCUMENT_CASES } from "@/lib/sample-cases";
import { formatCurrency } from "@/lib/utils";

export type VoiceMode = "auditor" | "bidder" | "citizen";

export type WakeWordOption = "hey jo" | "ok jo" | "jo";

export interface WakeWordMatch {
  matched: boolean;
  wakePhrase: string | null;
  remainder: string;
  isWakeOnly: boolean;
}

export interface ParsedVoiceIntent {
  intent: string;
  category: "Wake Word" | "Navigation" | "Risk Filtering" | "Forensic AI" | "Collusion & Vendor" | "Assistant & Q&A";
  confidence: number;
  entities: Record<string, string>;
  action: "wake" | "navigate" | "query" | "analyze" | "check_bidder" | "set_mode" | "help" | "ai_qa";
  navigateTo?: string;
  matchedPattern: string;
  proofId?: string;
}

export interface VoiceExecutionTrace {
  id: string;
  timestamp: string;
  source: "mic" | "typed" | "quick" | "selftest";
  rawTranscript: string;
  wakeWordRequired: boolean;
  wakeWordMatched: boolean;
  matchedWakePhrase: string | null;
  strippedCommand: string;
  parsed: ParsedVoiceIntent;
  responseText: string;
  navigatedTo: string | null;
  latencyMs: number;
  success: boolean;
}

export interface VoiceProofCommandSpec {
  id: string;
  category: ParsedVoiceIntent["category"];
  label: string;
  samplePhrase: string;
  expectedIntent: string;
  expectedEffect: string;
}

export const VOICE_PROOF_CATALOG: VoiceProofCommandSpec[] = [
  {
    id: "wake_word",
    category: "Wake Word",
    label: "Wake Word Activation",
    samplePhrase: "Hey Jo",
    expectedIntent: "wake_only",
    expectedEffect: "Arms assistant with chime & visual pulse",
  },
  {
    id: "nav_dashboard",
    category: "Navigation",
    label: "Open Risk Dashboard",
    samplePhrase: "Hey Jo, open dashboard",
    expectedIntent: "navigate_dashboard",
    expectedEffect: "Navigates to /dashboard",
  },
  {
    id: "nav_analyze",
    category: "Navigation",
    label: "Open AI Fraud Analyzer",
    samplePhrase: "Hey Jo, open fraud analyzer",
    expectedIntent: "navigate_analyze",
    expectedEffect: "Navigates to /government/analyze",
  },
  {
    id: "nav_portal",
    category: "Navigation",
    label: "Open Tender Wizard",
    samplePhrase: "Hey Jo, open tender portal",
    expectedIntent: "navigate_portal",
    expectedEffect: "Navigates to /government/portal",
  },
  {
    id: "nav_graph",
    category: "Navigation",
    label: "Open Collusion Network Graph",
    samplePhrase: "Hey Jo, open network graph",
    expectedIntent: "navigate_graph",
    expectedEffect: "Navigates to /graph",
  },
  {
    id: "nav_citizen",
    category: "Navigation",
    label: "Open Citizen Social Audit",
    samplePhrase: "Hey Jo, open citizen portal",
    expectedIntent: "navigate_citizen",
    expectedEffect: "Navigates to /citizen",
  },
  {
    id: "filter_critical",
    category: "Risk Filtering",
    label: "Filter Critical & High Risk",
    samplePhrase: "Hey Jo, show critical tenders",
    expectedIntent: "high_risk_tenders",
    expectedEffect: "Filters /dashboard?risk=Critical,High & reads top flagged IDs",
  },
  {
    id: "filter_dept",
    category: "Risk Filtering",
    label: "Filter by Department",
    samplePhrase: "Hey Jo, show Public Works Department tenders",
    expectedIntent: "filter_department",
    expectedEffect: "Filters /dashboard?dept=Public Works Department",
  },
  {
    id: "filter_fy",
    category: "Risk Filtering",
    label: "Filter by Financial Year",
    samplePhrase: "Hey Jo, filter financial year 2024-25",
    expectedIntent: "filter_fy",
    expectedEffect: "Filters /dashboard?fy=2024-25",
  },
  {
    id: "reset_filters",
    category: "Risk Filtering",
    label: "Reset All Filters",
    samplePhrase: "Hey Jo, reset filters",
    expectedIntent: "reset_filters",
    expectedEffect: "Clears filters & opens /dashboard",
  },
  {
    id: "analyze_sample",
    category: "Forensic AI",
    label: "Analyze Bill-Inflation Case",
    samplePhrase: "Hey Jo, analyze tender TND-2026-102",
    expectedIntent: "analyze_tender",
    expectedEffect: "Opens /government/analyze?case=TND-2026-102 & summarizes forensic check",
  },
  {
    id: "explain_tender",
    category: "Forensic AI",
    label: "Explain Tender Risk Score",
    samplePhrase: "Hey Jo, explain risk for EDU-2023-0009",
    expectedIntent: "explain_tender_risk",
    expectedEffect: "Computes factor breakdown (+pts / -pts) & benign checks",
  },
  {
    id: "compare_bidders",
    category: "Forensic AI",
    label: "Compare Tender Bids",
    samplePhrase: "Hey Jo, compare bidders for EDU-2023-0009",
    expectedIntent: "compare_bidders",
    expectedEffect: "Compares L1/L2 bids & spread % from OCDS ledger",
  },
  {
    id: "collusion_check",
    category: "Collusion & Vendor",
    label: "Detect Collusion Rings",
    samplePhrase: "Hey Jo, check for collusion rings",
    expectedIntent: "collusion_alert",
    expectedEffect: "Queries 162 vendors & reports active collusion rings",
  },
  {
    id: "check_vendor",
    category: "Collusion & Vendor",
    label: "Verify Specific Vendor",
    samplePhrase: "Hey Jo, check bidder Urban Developers",
    expectedIntent: "check_bidder",
    expectedEffect: "Looks up PAN, GSTIN, directors & suspicious flags",
  },
  {
    id: "system_brief",
    category: "Assistant & Q&A",
    label: "Live Portfolio Summary",
    samplePhrase: "Hey Jo, give me system summary",
    expectedIntent: "system_summary",
    expectedEffect: "Speaks live stats across all 500 tenders & ₹ exposure",
  },
];

const WAKE_PHONETIC_VARIANTS = [
  "hey jo",
  "hey joe",
  "hey joh",
  "hey jio",
  "hey geo",
  "hey yo",
  "hey go",
  "ok jo",
  "ok joe",
  "okay jo",
  "okay joe",
  "hi jo",
  "hi joe",
  "hello jo",
  "hello joe",
  "a jo",
  "a joe",
  "he jo",
  "he joe",
  "jo",
  "joe",
];

export function detectWakeWord(transcript: string, preferredWakeWord: WakeWordOption = "hey jo"): WakeWordMatch {
  const normalized = transcript
    .toLowerCase()
    .replace(/[.,!?;:'"()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) {
    return { matched: false, wakePhrase: null, remainder: "", isWakeOnly: false };
  }

  // Prioritize preferred wake word and longer phrases first
  const candidates = [
    preferredWakeWord,
    ...WAKE_PHONETIC_VARIANTS.filter((v) => v !== preferredWakeWord),
  ].sort((a, b) => b.length - a.length);

  for (const variant of candidates) {
    // Allow matching at start or anywhere near start (e.g. "um hey satarka show...")
    const escaped = variant.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(?:^|\\b)${escaped}(?:\\b|$)`, "i");
    const match = normalized.match(regex);
    if (match && match.index !== undefined) {
      const after = normalized.slice(match.index + match[0].length).trim();
      return {
        matched: true,
        wakePhrase: match[0].trim(),
        remainder: after,
        isWakeOnly: after.length === 0,
      };
    }
  }

  return { matched: false, wakePhrase: null, remainder: normalized, isWakeOnly: false };
}

export function playWakeChime(type: "wake" | "success" = "wake") {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(type === "wake" ? 587.33 : 523.25, now); // D5 or C5
    osc1.frequency.exponentialRampToValueAtTime(type === "wake" ? 880 : 783.99, now + 0.14); // A5 or G5
    gain1.gain.setValueAtTime(0.001, now);
    gain1.gain.exponentialRampToValueAtTime(0.14, now + 0.03);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.26);
    setTimeout(() => void ctx.close().catch(() => {}), 400);
  } catch {
    // Ignore audio context autoplay restrictions
  }
}

export function parseSatarkaCommand(
  commandText: string,
  tenderContextId?: string | null
): ParsedVoiceIntent {
  const lower = commandText.toLowerCase().replace(/\s+/g, " ").trim();

  if (!lower) {
    return {
      intent: "wake_only",
      category: "Wake Word",
      confidence: 0.99,
      entities: {},
      action: "wake",
      matchedPattern: "wake_word",
      proofId: "wake_word",
    };
  }

  // Mode switching
  if (lower.includes("auditor mode") || lower.includes("switch to auditor")) {
    return { intent: "change_mode", category: "Assistant & Q&A", confidence: 0.96, entities: { mode: "auditor" }, action: "set_mode", matchedPattern: "auditor mode" };
  }
  if (lower.includes("bidder mode") || lower.includes("switch to bidder")) {
    return { intent: "change_mode", category: "Assistant & Q&A", confidence: 0.96, entities: { mode: "bidder" }, action: "set_mode", matchedPattern: "bidder mode" };
  }
  if (lower.includes("citizen mode") || lower.includes("switch to citizen")) {
    return { intent: "change_mode", category: "Assistant & Q&A", confidence: 0.96, entities: { mode: "citizen" }, action: "set_mode", matchedPattern: "citizen mode" };
  }

  // Tender ID extraction (supports PWD-2025-0842, EDU-2023-0009, TND-2026-102, etc.)
  const tenderMatch = lower.match(/\b([a-z]{2,4}-\d{4}-\d{3,4})\b/i);
  const tenderId = tenderMatch?.[1].toUpperCase() ?? tenderContextId ?? "";

  // Specific Tender / Sample Forensic Analysis
  if (
    lower.includes("analyz") ||
    lower.includes("fraud check") ||
    lower.includes("audit ") ||
    lower.includes("inspect document") ||
    lower.includes("bill inflation") ||
    lower.includes("duplicate invoice")
  ) {
    if (lower.includes("bill inflation") || tenderId === "TND-2026-102") {
      return {
        intent: "analyze_tender",
        category: "Forensic AI",
        confidence: 0.96,
        entities: { tenderId: "TND-2026-102" },
        action: "analyze",
        navigateTo: "/government/analyze?case=TND-2026-102",
        matchedPattern: "analyze TND-2026-102",
        proofId: "analyze_sample",
      };
    }
    if (lower.includes("duplicate invoice") || tenderId === "TND-2026-103") {
      return {
        intent: "analyze_tender",
        category: "Forensic AI",
        confidence: 0.96,
        entities: { tenderId: "TND-2026-103" },
        action: "analyze",
        navigateTo: "/government/analyze?case=TND-2026-103",
        matchedPattern: "analyze TND-2026-103",
        proofId: "analyze_sample",
      };
    }
    if (tenderId.startsWith("TND-2026-")) {
      return {
        intent: "analyze_tender",
        category: "Forensic AI",
        confidence: 0.96,
        entities: { tenderId },
        action: "analyze",
        navigateTo: `/government/analyze?case=${tenderId}`,
        matchedPattern: `analyze ${tenderId}`,
        proofId: "analyze_sample",
      };
    }
    if (tenderId) {
      return {
        intent: "analyze_tender",
        category: "Forensic AI",
        confidence: 0.94,
        entities: { tenderId },
        action: "analyze",
        navigateTo: `/tender/${tenderId}`,
        matchedPattern: `analyze ${tenderId}`,
        proofId: "analyze_sample",
      };
    }
    return {
      intent: "navigate_analyze",
      category: "Navigation",
      confidence: 0.92,
      entities: {},
      action: "navigate",
      navigateTo: "/government/analyze",
      matchedPattern: "open fraud analyzer",
      proofId: "nav_analyze",
    };
  }

  // Compare bidders
  if (lower.includes("compare") && (lower.includes("bid") || lower.includes("bidder"))) {
    return {
      intent: "compare_bidders",
      category: "Forensic AI",
      confidence: 0.94,
      entities: tenderId ? { tenderId } : {},
      action: "query",
      matchedPattern: "compare bidders",
      proofId: "compare_bidders",
    };
  }

  // Explain tender risk
  if (
    (lower.includes("why") && (lower.includes("risk") || lower.includes("flag") || lower.includes("critical"))) ||
    lower.includes("explain risk") ||
    lower.includes("benign")
  ) {
    if (tenderId) {
      return {
        intent: "explain_tender_risk",
        category: "Forensic AI",
        confidence: 0.95,
        entities: { tenderId },
        action: "query",
        matchedPattern: "explain tender risk",
        proofId: "explain_tender",
      };
    }
  }

  // Open Dossier directly by tender ID
  if ((lower.includes("dossier") || lower.includes("open tender") || lower.includes("show tender")) && tenderId) {
    return {
      intent: "open_dossier",
      category: "Forensic AI",
      confidence: 0.94,
      entities: { tenderId },
      action: "analyze",
      navigateTo: tenderId.startsWith("TND-2026-") ? `/government/analyze?case=${tenderId}` : `/tender/${tenderId}`,
      matchedPattern: `open dossier ${tenderId}`,
    };
  }

  // Check bidder
  const bidderMatch = lower.match(/(?:check|verify|lookup|inspect)\s+(?:bidder|vendor|company|supplier)\s+(.+)/i);
  if (bidderMatch) {
    const bidderName = bidderMatch[1].replace(/\b(pan|gstin|please|now)\b/gi, "").trim();
    return {
      intent: "check_bidder",
      category: "Collusion & Vendor",
      confidence: 0.93,
      entities: { bidderName },
      action: "check_bidder",
      matchedPattern: "check bidder",
      proofId: "check_vendor",
    };
  }

  // Collusion alerts
  if (lower.includes("collusion") || lower.includes("bid rigging") || lower.includes("cartel") || lower.includes("ring")) {
    return {
      intent: "collusion_alert",
      category: "Collusion & Vendor",
      confidence: 0.95,
      entities: {},
      action: "query",
      matchedPattern: "collusion check",
      proofId: "collusion_check",
    };
  }

  // Risk filtering
  if (lower.includes("critical") || lower.includes("high risk") || lower.includes("flagged tender")) {
    return {
      intent: "high_risk_tenders",
      category: "Risk Filtering",
      confidence: 0.95,
      entities: { risk: "Critical,High" },
      action: "query",
      navigateTo: "/dashboard?risk=Critical,High",
      matchedPattern: "show critical tenders",
      proofId: "filter_critical",
    };
  }
  if (lower.includes("medium risk")) {
    return {
      intent: "medium_risk_tenders",
      category: "Risk Filtering",
      confidence: 0.93,
      entities: { risk: "Medium" },
      action: "query",
      navigateTo: "/dashboard?risk=Medium",
      matchedPattern: "show medium risk",
    };
  }
  if (lower.includes("low risk")) {
    return {
      intent: "low_risk_tenders",
      category: "Risk Filtering",
      confidence: 0.93,
      entities: { risk: "Low" },
      action: "query",
      navigateTo: "/dashboard?risk=Low",
      matchedPattern: "show low risk",
    };
  }

  // Department filter
  const meta = getMeta();
  const deptSynonyms: Record<string, string> = {
    pwd: "Public Works Department",
    "public works": "Public Works Department",
    irrigation: "Irrigation & Water Resources",
    "urban development": "Urban Development",
    urban: "Urban Development",
    health: "Health & Family Welfare",
    education: "Education Department",
    rural: "Rural Development",
    power: "Power & Energy",
    energy: "Power & Energy",
    transport: "Transport Department",
  };
  for (const [syn, canonical] of Object.entries(deptSynonyms)) {
    if (lower.includes(syn) && meta.departments.includes(canonical)) {
      return {
        intent: "filter_department",
        category: "Risk Filtering",
        confidence: 0.93,
        entities: { department: canonical },
        action: "query",
        navigateTo: `/dashboard?dept=${encodeURIComponent(canonical)}`,
        matchedPattern: `filter department: ${canonical}`,
        proofId: "filter_dept",
      };
    }
  }

  // Financial year filter
  const fyMatch = lower.match(/(20\d{2}-\d{2})/);
  if (fyMatch) {
    return {
      intent: "filter_fy",
      category: "Risk Filtering",
      confidence: 0.94,
      entities: { fy: fyMatch[1] },
      action: "query",
      navigateTo: `/dashboard?fy=${encodeURIComponent(fyMatch[1])}`,
      matchedPattern: `filter fy: ${fyMatch[1]}`,
      proofId: "filter_fy",
    };
  }

  // Reset filters
  if (lower.includes("reset") || lower.includes("clear filter") || lower.includes("show all tender")) {
    return {
      intent: "reset_filters",
      category: "Risk Filtering",
      confidence: 0.95,
      entities: {},
      action: "navigate",
      navigateTo: "/dashboard",
      matchedPattern: "reset filters",
      proofId: "reset_filters",
    };
  }

  // Navigation intents
  if (lower.includes("dashboard") || lower.includes("overview") || lower.includes("heatmap")) {
    return { intent: "navigate_dashboard", category: "Navigation", confidence: 0.95, entities: {}, action: "navigate", navigateTo: "/dashboard", matchedPattern: "open dashboard", proofId: "nav_dashboard" };
  }
  if (lower.includes("fraud") || lower.includes("analyzer") || lower.includes("document")) {
    return { intent: "navigate_analyze", category: "Navigation", confidence: 0.94, entities: {}, action: "navigate", navigateTo: "/government/analyze", matchedPattern: "open fraud analyzer", proofId: "nav_analyze" };
  }
  if (lower.includes("portal") || lower.includes("create tender") || lower.includes("post tender") || lower.includes("wizard")) {
    return { intent: "navigate_portal", category: "Navigation", confidence: 0.93, entities: {}, action: "navigate", navigateTo: "/government/portal", matchedPattern: "open tender portal", proofId: "nav_portal" };
  }
  if (lower.includes("graph") || lower.includes("network") || lower.includes("relationship")) {
    return { intent: "navigate_graph", category: "Navigation", confidence: 0.95, entities: {}, action: "navigate", navigateTo: "/graph", matchedPattern: "open network graph", proofId: "nav_graph" };
  }
  if (lower.includes("review") || lower.includes("people")) {
    return { intent: "navigate_reviews", category: "Navigation", confidence: 0.92, entities: {}, action: "navigate", navigateTo: "/government/reviews", matchedPattern: "open people's reviews" };
  }
  if (lower.includes("citizen") || lower.includes("report issue") || lower.includes("social audit")) {
    return { intent: "navigate_citizen", category: "Navigation", confidence: 0.94, entities: {}, action: "navigate", navigateTo: "/citizen", matchedPattern: "open citizen portal", proofId: "nav_citizen" };
  }
  if (lower.includes("bidder") && (lower.includes("open") || lower.includes("portal") || lower.includes("go to"))) {
    return { intent: "navigate_bidder", category: "Navigation", confidence: 0.92, entities: {}, action: "navigate", navigateTo: "/bidder", matchedPattern: "open bidder portal" };
  }
  if (lower.includes("voice") || lower.includes("proof") || lower.includes("copilot")) {
    return { intent: "navigate_voice", category: "Navigation", confidence: 0.92, entities: {}, action: "navigate", navigateTo: "/voice", matchedPattern: "open voice center" };
  }
  if (lower.includes("home") || lower.includes("landing")) {
    return { intent: "navigate_home", category: "Navigation", confidence: 0.92, entities: {}, action: "navigate", navigateTo: "/", matchedPattern: "go home" };
  }

  // System summary
  if (lower.includes("summary") || lower.includes("brief") || lower.includes("how many tender") || lower.includes("status report")) {
    return {
      intent: "system_summary",
      category: "Assistant & Q&A",
      confidence: 0.94,
      entities: {},
      action: "query",
      matchedPattern: "system summary",
      proofId: "system_brief",
    };
  }

  // Help
  if (lower.includes("help") || lower.includes("what can") || lower.includes("commands")) {
    return { intent: "help", category: "Assistant & Q&A", confidence: 0.97, entities: {}, action: "help", matchedPattern: "help" };
  }

  // Direct tender ID without verb
  if (tenderId) {
    return {
      intent: "analyze_tender",
      category: "Forensic AI",
      confidence: 0.89,
      entities: { tenderId },
      action: "analyze",
      navigateTo: tenderId.startsWith("TND-2026-") ? `/government/analyze?case=${tenderId}` : `/tender/${tenderId}`,
      matchedPattern: `tender lookup ${tenderId}`,
    };
  }

  // Intelligent domain Q&A fallback
  return {
    intent: "domain_qa",
    category: "Assistant & Q&A",
    confidence: 0.82,
    entities: { query: commandText },
    action: "ai_qa",
    matchedPattern: "domain Q&A",
  };
}

export function executeSatarkaIntent(
  parsed: ParsedVoiceIntent,
  mode: VoiceMode = "auditor"
): { responseText: string; navigateTo: string | null } {
  const { intent, entities } = parsed;

  if (intent === "wake_only") {
    return {
      responseText: "Yes, Jo is listening. Tell me a command.",
      navigateTo: null,
    };
  }

  if (intent === "set_mode") {
    return {
      responseText: `Switched voice copilot to ${entities.mode} mode.`,
      navigateTo: null,
    };
  }

  if (intent === "help") {
    return {
      responseText:
        "Say Hey Jo followed by any command: open dashboard, open fraud analyzer, open network graph, show critical tenders, analyze tender TND-2026-102, explain risk for EDU-2023-0009, check collusion rings, or give me system summary.",
      navigateTo: null,
    };
  }

  if (intent === "high_risk_tenders") {
    const critical = getCriticalTenders(5);
    const totalFlagged = getTendersByRiskBand("Critical").length + getTendersByRiskBand("High").length;
    return {
      responseText: `Showing ${totalFlagged} critical and high-risk tenders on the dashboard. Top flagged: ${critical
        .slice(0, 3)
        .map((t) => `${t.id} (score ${t.riskScore})`)
        .join(", ")}.`,
      navigateTo: parsed.navigateTo ?? "/dashboard?risk=Critical,High",
    };
  }

  if (intent === "medium_risk_tenders") {
    const list = getTendersByRiskBand("Medium");
    return {
      responseText: `Filtering dashboard to ${list.length} medium-risk tenders.`,
      navigateTo: parsed.navigateTo ?? "/dashboard?risk=Medium",
    };
  }

  if (intent === "low_risk_tenders") {
    const list = getTendersByRiskBand("Low");
    return {
      responseText: `Filtering dashboard to ${list.length} low-risk tenders.`,
      navigateTo: parsed.navigateTo ?? "/dashboard?risk=Low",
    };
  }

  if (intent === "filter_department") {
    const count = getTenders().filter((t) => t.department === entities.department).length;
    return {
      responseText: `Filtering risk dashboard to ${entities.department} (${count} tenders).`,
      navigateTo: parsed.navigateTo ?? null,
    };
  }

  if (intent === "filter_fy") {
    const count = getTenders().filter((t) => t.financialYear === entities.fy).length;
    return {
      responseText: `Filtering tenders for financial year ${entities.fy} (${count} tenders found).`,
      navigateTo: parsed.navigateTo ?? null,
    };
  }

  if (intent === "collusion_alert") {
    const suspicious = getSuspiciousVendors();
    const rings = [...new Set(suspicious.map((v) => v.ring).filter(Boolean))];
    return {
      responseText: `Detected ${rings.length} active collusion rings involving ${suspicious.length} flagged vendors (${rings.slice(0, 4).join(", ")}). Check the Network Graph to inspect shared directors and addresses.`,
      navigateTo: null,
    };
  }

  if (intent === "check_bidder" && entities.bidderName) {
    const q = entities.bidderName.toLowerCase();
    const vendor = getVendors().find(
      (v) => v.name.toLowerCase().includes(q) || v.canonical_name.toLowerCase().includes(q)
    );
    if (!vendor) {
      return {
        responseText: `No vendor matching "${entities.bidderName}" was found in the 162-vendor registry.`,
        navigateTo: null,
      };
    }
    return {
      responseText: `${vendor.name}: ${vendor.is_suspicious ? `FLAGGED SUSPICIOUS (${vendor.ring || "Review required"})` : "Clean registry status"}. PAN ${vendor.pan}, GSTIN ${vendor.gstin}, Directors: ${vendor.directors.join(", ") || "N/A"}.`,
      navigateTo: null,
    };
  }

  if (intent === "analyze_tender" && entities.tenderId) {
    const sample = SAMPLE_DOCUMENT_CASES.find((c) => c.tenderId === entities.tenderId);
    if (sample) {
      const summaries: Record<string, string> = {
        "TND-2026-101": "Loading Bid-Rigging case TND-2026-101 in AI Analyzer: PAN-GSTIN mismatch detected (FTRXC7912B vs 29AAAAA1409A5Z4) plus known shared shell address.",
        "TND-2026-102": "Loading Bill-Inflation case TND-2026-102 in AI Analyzer: BOQ vs Invoice rate padding detected across RCC, Fe500D steel, and structural steel plus inter-state GST violation.",
        "TND-2026-103": "Loading Duplicate-Invoice case TND-2026-103 in AI Analyzer: identical invoice INV/2026-27/0891 billed twice on Oct 5 and Oct 28.",
        "TND-2026-104": "Loading Benign Corrigendum case TND-2026-104 in AI Analyzer: approved Chief Engineer monsoon slope stabilization corrigendum mitigates false-positive risk.",
      };
      return {
        responseText: summaries[sample.tenderId] || `Opening sample forensic case ${sample.tenderId}.`,
        navigateTo: `/government/analyze?case=${sample.tenderId}`,
      };
    }
    const tender = getTenderById(entities.tenderId);
    if (tender) {
      const breakdown = getRiskScoreBreakdown(tender);
      return {
        responseText: `Opening ${tender.id} (${tender.department}, ${formatCurrency(tender.estimatedValue)}). Risk is ${tender.riskBand} at ${tender.riskScore}/100 with ${breakdown.factors.length} scored factor(s): ${tender.signals.join(", ") || "none"}.`,
        navigateTo: `/tender/${tender.id}`,
      };
    }
    return {
      responseText: `Tender ${entities.tenderId} was not found in the register.`,
      navigateTo: null,
    };
  }

  if (intent === "explain_tender_risk" && entities.tenderId) {
    const tender = getTenderById(entities.tenderId);
    if (!tender) {
      const sample = SAMPLE_DOCUMENT_CASES.find((c) => c.tenderId === entities.tenderId);
      if (sample) {
        return {
          responseText: `${sample.tenderId} is the "${sample.label}" forensic pack. Open AI Fraud Analyzer to inspect its line-by-line GSTIN, BOQ, and Corrigendum audit checks.`,
          navigateTo: `/government/analyze?case=${sample.tenderId}`,
        };
      }
      return { responseText: `Tender ${entities.tenderId} not found.`, navigateTo: null };
    }
    const breakdown = getRiskScoreBreakdown(tender);
    const factorText = breakdown.factors
      .map((f) => `${f.label} (${f.points > 0 ? `+${f.points}` : f.points} pts)`)
      .join("; ");
    const benignText = tender.benignChecks.length > 0 ? ` Benign counter-checks: ${tender.benignChecks.join("; ")}.` : "";
    return {
      responseText: `${tender.id} has a ${tender.riskBand} risk score of ${tender.riskScore}/100. Factors: ${factorText || "None"}.${benignText}`,
      navigateTo: null,
    };
  }

  if (intent === "compare_bidders" && entities.tenderId) {
    const tender = getTenderById(entities.tenderId);
    if (!tender) {
      return { responseText: `Tender ${entities.tenderId} not found in the bid ledger.`, navigateTo: null };
    }
    const sorted = [...tender.bids].sort((a, b) => a.value.amount - b.value.amount);
    if (sorted.length === 0) return { responseText: `No bids recorded for ${tender.id}.`, navigateTo: null };
    if (sorted.length === 1) {
      return {
        responseText: `${tender.id} received only a single bid from ${sorted[0].supplier.name} at ${formatCurrency(sorted[0].value.amount)}.`,
        navigateTo: null,
      };
    }
    const spread = (((sorted[sorted.length - 1].value.amount - sorted[0].value.amount) / sorted[0].value.amount) * 100).toFixed(1);
    return {
      responseText: `${tender.id} has ${sorted.length} bids. L1: ${sorted[0].supplier.name} at ${formatCurrency(sorted[0].value.amount)}. Highest: ${sorted[sorted.length - 1].supplier.name} at ${formatCurrency(sorted[sorted.length - 1].value.amount)} (${spread}% spread).`,
      navigateTo: null,
    };
  }

  if (intent === "system_summary") {
    const tenders = getTenders();
    const flagged = tenders.filter((t) => t.riskBand === "Critical" || t.riskBand === "High");
    const flaggedValue = flagged.reduce((s, t) => s + t.estimatedValue, 0);
    const rings = new Set(getSuspiciousVendors().map((v) => v.ring).filter(Boolean));
    return {
      responseText: `SATARKA monitors ${tenders.length} tenders across 8 Karnataka departments. Currently ${flagged.length} tenders are Critical or High risk (${formatCurrency(flaggedValue)} flagged value) across ${rings.size} collusion rings.`,
      navigateTo: null,
    };
  }

  if (parsed.navigateTo) {
    const routeNames: Record<string, string> = {
      "/dashboard": "Risk Dashboard",
      "/government/analyze": "AI Document & Bill Fraud Analyzer",
      "/government/portal": "Government Tender Wizard",
      "/graph": "Collusion Network Graph",
      "/government/reviews": "People's Social Audit Reviews",
      "/citizen": "Citizen Reporting Portal",
      "/bidder": "Bidder Preparation Workspace",
      "/voice": "Voice Command & Proof Center",
      "/": "SATARKA Command Hub",
    };
    const label = routeNames[parsed.navigateTo] || parsed.navigateTo;
    return {
      responseText: `Opening ${label}.`,
      navigateTo: parsed.navigateTo,
    };
  }

  // Domain Q&A
  const q = (entities.query || "").toLowerCase();
  if (q.includes("benign")) {
    return {
      responseText:
        "Benign counter-checks prevent false-positive fraud flags. For example, a post-award cost increase caused by an approved monsoon geotechnical corrigendum or official bitumen price-index spike lowers the risk penalty rather than triggering a false rejection.",
      navigateTo: null,
    };
  }
  if (q.includes("3-way") || q.includes("three way") || q.includes("trail")) {
    return {
      responseText:
        "SATARKA uses 3-way corroboration: the Paper Trail (bids, amendments, BOQ), the Money Trail (GST invoices, milestone payments), and the Ground Trail (clustered citizen field reports).",
      navigateTo: null,
    };
  }
  if (q.includes("udin") || q.includes("gstin") || q.includes("pan")) {
    return {
      responseText:
        "Our AI verifier extracts the 10-character PAN embedded in positions 3 to 12 of a 15-character GSTIN and cross-checks it against the declared PAN, state code, and CGST versus IGST tax rules.",
      navigateTo: null,
    };
  }

  const modeTip: Record<VoiceMode, string> = {
    auditor: "In Auditor mode, you can say 'show critical tenders', 'analyze TND-2026-102', or 'check collusion rings'.",
    bidder: "In Bidder mode, ensure your CA certificate includes an 18-digit UDIN, valid GSTIN matching PAN, and BOQ rates without front-loading.",
    citizen: "In Citizen mode, you can open the Citizen Portal to submit geo-tagged quality complaints; 3 or more reports at a site trigger a Ground Trail cluster.",
  };

  return {
    responseText: `Processed "${entities.query || "command"}". ${modeTip[mode]}`,
    navigateTo: null,
  };
}
