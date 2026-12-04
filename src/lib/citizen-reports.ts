export interface SocialAuditReport {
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
  title?: string;
  status?: "submitted" | "under_investigation" | "resolved" | "rejected";
  verificationStatus?: "pending" | "verified" | "rejected";
  reporterName?: string;
  updatedAt?: string;
}

export const CITIZEN_REPORTS_KEY = "satarka_citizen_reports";
const EMPTY_REPORTS_SNAPSHOT = "[]";
const INVALID_REPORTS_SNAPSHOT = "__invalid_citizen_reports__";

function isSocialAuditReport(value: unknown): value is SocialAuditReport {
  if (!value || typeof value !== "object") return false;
  const report = value as Partial<SocialAuditReport>;
  return (
    typeof report.id === "string" &&
    typeof report.tenderId === "string" &&
    typeof report.description === "string" &&
    typeof report.issueType === "string" &&
    typeof report.location === "string" &&
    Array.isArray(report.mediaUrls)
  );
}

export function readCitizenReports(): SocialAuditReport[] {
  return parseCitizenReportsSnapshot(getCitizenReportsSnapshot());
}

export function parseCitizenReportsSnapshot(snapshot: string): SocialAuditReport[] {
  if (snapshot === INVALID_REPORTS_SNAPSHOT) throw new Error("Saved citizen report data could not be read.");
  const parsed: unknown = JSON.parse(snapshot);
  if (!Array.isArray(parsed)) throw new Error("Saved citizen report data is not a list.");
  return parsed.filter(isSocialAuditReport);
}

export function writeCitizenReports(reports: SocialAuditReport[]) {
  localStorage.setItem(CITIZEN_REPORTS_KEY, JSON.stringify(reports));
  window.dispatchEvent(new Event("satarka-citizen-reports-changed"));
}

export function getCitizenReportsSnapshot() {
  try {
    const stored = localStorage.getItem(CITIZEN_REPORTS_KEY);
    if (!stored) return EMPTY_REPORTS_SNAPSHOT;
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) ? stored : INVALID_REPORTS_SNAPSHOT;
  } catch {
    return INVALID_REPORTS_SNAPSHOT;
  }
}

export function getServerCitizenReportsSnapshot() {
  return EMPTY_REPORTS_SNAPSHOT;
}

export function getEmptyCitizenReportsSnapshot() {
  return EMPTY_REPORTS_SNAPSHOT;
}

export function subscribeToNoCitizenReports() {
  return () => {};
}

export function subscribeToCitizenReports(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener("satarka-citizen-reports-changed", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener("satarka-citizen-reports-changed", listener);
  };
}
