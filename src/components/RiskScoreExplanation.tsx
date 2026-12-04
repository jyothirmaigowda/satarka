"use client";

import type { Tender } from "@/lib/data";
import { getRiskScoreBreakdown } from "@/lib/ml";

const riskRanges: Record<Tender["riskBand"], string> = {
  Low: "0–30",
  Medium: "31–60",
  High: "61–80",
  Critical: "81–100",
};

export function RiskScoreExplanation({ tender }: { tender: Tender }) {
  const breakdown = getRiskScoreBreakdown(tender);
  const matchesStoredScore = breakdown.score === tender.riskScore;

  return (
    <details className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2 text-sm">
      <summary className="cursor-pointer font-medium text-foreground">
        Why {tender.riskBand} ({tender.riskScore})?
      </summary>
      <div className="mt-3 space-y-3">
        <p className="text-xs leading-5 text-muted-foreground">
          {tender.riskBand} means {riskRanges[tender.riskBand]} points. This is a review signal, not proof of wrongdoing.
        </p>
        {breakdown.factors.length > 0 ? (
          <ul className="space-y-2">
            {breakdown.factors.map((factor) => (
              <li key={factor.id} className="flex items-start justify-between gap-3">
                <span>
                  <span className="block text-xs font-medium">{factor.label}</span>
                  <span className="block text-xs text-muted-foreground">{factor.explanation}</span>
                </span>
                <span className="shrink-0 font-mono text-xs font-semibold">
                  {factor.points > 0 ? `+${factor.points}` : factor.points}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">No configured risk signals were recorded.</p>
        )}
        {!matchesStoredScore && (
          <p role="status" className="text-xs text-amber-700 dark:text-amber-300">
            The signal breakdown totals {breakdown.score}, while this record stores {tender.riskScore}. Verify the source data.
          </p>
        )}
      </div>
    </details>
  );
}
