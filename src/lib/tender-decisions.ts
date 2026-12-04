export type TenderDecisionStatus = "Approved" | "Rejected";

export interface TenderDecision {
  status: TenderDecisionStatus;
  riskScore: number;
  bidderId: string;
  bidderName: string;
  decidedAt: string;
}

const STORAGE_KEY = "satarka_tender_decisions";

function isTenderDecision(value: unknown): value is TenderDecision {
  if (!value || typeof value !== "object") return false;
  const decision = value as Partial<TenderDecision>;
  return (
    (decision.status === "Approved" || decision.status === "Rejected") &&
    typeof decision.riskScore === "number" &&
    typeof decision.bidderId === "string" &&
    typeof decision.bidderName === "string" &&
    typeof decision.decidedAt === "string"
  );
}

export function readTenderDecisions(): Record<string, TenderDecision> {
  const serialized = localStorage.getItem(STORAGE_KEY);
  if (serialized === null) return {};

  const parsed: unknown = JSON.parse(serialized);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Saved tender decisions are not in the expected format.");
  }

  const decisions: Record<string, TenderDecision> = {};
  for (const [tenderId, decision] of Object.entries(parsed)) {
    if (!isTenderDecision(decision)) {
      throw new Error(`Saved decision for ${tenderId} is invalid.`);
    }
    decisions[tenderId] = decision;
  }
  return decisions;
}

export function saveTenderDecision(
  key: string,
  decision: TenderDecision
): Record<string, TenderDecision> {
  if (!key.trim()) throw new Error("A tender or bidder ID is required to save a decision.");
  const decisions = { ...readTenderDecisions(), [key]: decision };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(decisions));
  return decisions;
}
