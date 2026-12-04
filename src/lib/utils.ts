import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, currency = "INR"): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat("en-IN").format(num);
}

export function formatCompactNumber(num: number): string {
  return new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(num);
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(dateStr: string): string {
  return new Date(dateStr).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function truncate(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen - 3) + "...";
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function generateId(prefix = "id"): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

// ============================================================
// VOICE COMMANDS
// ============================================================

export interface VoiceCommand {
  intent: string;
  entities: Record<string, string>;
  rawText: string;
}

export const VOICE_COMMANDS = [
  {
    patterns: ["show critical", "critical tenders", "high risk", "show high risk"],
    intent: "filter_critical",
    entities: {},
  },
  {
    patterns: ["show medium", "medium risk"],
    intent: "filter_medium",
    entities: {},
  },
  {
    patterns: ["show low", "low risk"],
    intent: "filter_low",
    entities: {},
  },
  {
    patterns: ["open graph", "show network", "network graph", "relationship graph"],
    intent: "open_graph",
    entities: {},
  },
  {
    patterns: ["open dossier", "show dossier", "case dossier", "evidence card"],
    intent: "open_dossier",
    entities: { tenderId: "extract_tender_id" },
  },
  {
    patterns: ["explain risk", "why flagged", "risk explanation", "why critical"],
    intent: "explain_risk",
    entities: { tenderId: "extract_tender_id" },
  },
  {
    patterns: ["validate bid", "check eligibility", "bid checklist", "my bid"],
    intent: "validate_bid",
    entities: { tenderId: "extract_tender_id" },
  },
  {
    patterns: ["department", "dept", "filter by department"],
    intent: "filter_department",
    entities: { department: "extract_department" },
  },
  {
    patterns: ["financial year", "fiscal year", "fy"],
    intent: "filter_fy",
    entities: { fy: "extract_fy" },
  },
  {
    patterns: ["reset", "clear filter", "show all"],
    intent: "reset_filters",
    entities: {},
  },
  {
    patterns: ["help", "commands", "what can you do"],
    intent: "help",
    entities: {},
  },
];

export function parseVoiceCommand(text: string): VoiceCommand | null {
  const lower = text.toLowerCase().trim();

  for (const cmd of VOICE_COMMANDS) {
    for (const pattern of cmd.patterns) {
      if (lower.includes(pattern)) {
        const entities: Record<string, string> = {};
        // Extract tender ID (e.g., PWD-2025-0842)
        const tenderMatch = lower.match(/([a-z]{3}-\d{4}-\d{4})/i);
        if (tenderMatch) entities.tenderId = tenderMatch[1].toUpperCase();

        // Extract department
        const depts = [
          "public works",
          "irrigation",
          "urban development",
          "health",
          "education",
          "rural development",
          "power",
          "transport",
        ];
        for (const dept of depts) {
          if (lower.includes(dept)) {
            entities.department = dept;
            break;
          }
        }

        // Extract FY
        const fyMatch = lower.match(/(20\d{2}-\d{2})/);
        if (fyMatch) entities.fy = fyMatch[1];

        return { intent: cmd.intent, entities, rawText: text };
      }
    }
  }

  // Try to extract tender ID from any command
  const tenderMatch = lower.match(/([a-z]{3}-\d{4}-\d{4})/i);
  if (tenderMatch) {
    return { intent: "open_dossier", entities: { tenderId: tenderMatch[1].toUpperCase() }, rawText: text };
  }

  return null;
}

// ============================================================
// TTS HELPERS
// ============================================================

export async function speakText(text: string, voice = "en-IN-NeerjaNeural"): Promise<void> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    throw new Error("Speech synthesis is not supported in this browser.");
  }

  const synthesis = window.speechSynthesis;
  const utterance = new SpeechSynthesisUtterance(text);
  const voices = synthesis.getVoices();
  const selectedVoice =
    voices.find((candidate) => candidate.name.toLowerCase().includes(voice.toLowerCase())) ??
    voices.find((candidate) => candidate.lang.toLowerCase().startsWith("en-in"));

  if (selectedVoice) {
    utterance.voice = selectedVoice;
    utterance.lang = selectedVoice.lang;
  } else {
    utterance.lang = "en-IN";
  }

  utterance.rate = 1;
  synthesis.cancel();

  return new Promise((resolve, reject) => {
    utterance.onend = () => resolve();
    utterance.onerror = (event) => {
      if (event.error === "canceled" || event.error === "interrupted") {
        resolve();
        return;
      }
      reject(new Error(`Speech synthesis failed: ${event.error}`));
    };
    synthesis.speak(utterance);
  });
}

// ============================================================
// COLOR HELPERS
// ============================================================

export const RISK_COLORS = {
  Critical: { bg: "bg-destructive/10", text: "text-destructive", border: "border-destructive", solid: "bg-destructive" },
  High: { bg: "bg-orange-500/10", text: "text-orange-500", border: "border-orange-500", solid: "bg-orange-500" },
  Medium: { bg: "bg-yellow-500/10", text: "text-yellow-600 dark:text-yellow-400", border: "border-yellow-500", solid: "bg-yellow-500" },
  Low: { bg: "bg-green-500/10", text: "text-green-500", border: "border-green-500", solid: "bg-green-500" },
} as const;

export function getRiskColors(band: keyof typeof RISK_COLORS) {
  return RISK_COLORS[band];
}

// ============================================================
// EXPORT HELPERS
// ============================================================

export function exportToCSV(data: Record<string, unknown>[], filename: string): void {
  if (!data.length) return;
  const headers = Object.keys(data[0]);
  const rows = data.map((obj) => headers.map((h) => JSON.stringify(obj[h] ?? "")).join(","));
  const csv = [headers.join(","), ...rows].join("\n");
  downloadBlob(new Blob([csv], { type: "text/csv" }), filename);
}

export function exportToJSON(data: unknown, filename: string): void {
  const json = JSON.stringify(data, null, 2);
  downloadBlob(new Blob([json], { type: "application/json" }), filename);
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}