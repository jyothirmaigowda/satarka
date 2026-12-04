"use client";

import { Tender } from "@/lib/data";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Shield, AlertTriangle, CheckCircle, XCircle, Search, Gavel } from "lucide-react";
import { cn } from "@/lib/utils";

interface BenignChecksProps {
  tender: Tender;
  className?: string;
}

export function BenignChecks({ tender, className }: BenignChecksProps) {
  // Categorize checks
  const categories = {
    "Market/Price": [] as string[],
    "Scope/Technical": [] as string[],
    "Regulatory/Procedural": [] as string[],
    "Other": [] as string[],
  };

  tender.benignChecks.forEach((check) => {
    const lower = check.toLowerCase();
    if (lower.includes("price") || lower.includes("index") || lower.includes("material") || lower.includes("escalation")) {
      categories["Market/Price"].push(check);
    } else if (lower.includes("scope") || lower.includes("design") || lower.includes("specialty") || lower.includes("technical") || lower.includes("tunnel")) {
      categories["Scope/Technical"].push(check);
    } else if (lower.includes("approved") || lower.includes("clause") || lower.includes("statutory") || lower.includes("tax") || lower.includes("regulation")) {
      categories["Regulatory/Procedural"].push(check);
    } else {
      categories["Other"].push(check);
    }
  });

  const hasChecks = tender.benignChecks.length > 0;

  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-yellow-500" />
            <CardTitle className="text-lg">Benign Counter-Checks</CardTitle>
          </div>
          <Badge variant="secondary" className="text-xs">
            {tender.benignChecks.length} checks
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        {hasChecks ? (
          <div className="space-y-4">
            {Object.entries(categories).map(([category, checks]) => {
              if (checks.length === 0) return null;
              return (
                <div key={category} className="space-y-2">
                  <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                    {category}
                  </h4>
                  {checks.map((check, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-3 p-3 rounded-lg border border-yellow-500/20 bg-yellow-500/5"
                    >
                      <div className="flex-shrink-0 mt-0.5">
                        <AlertTriangle className="w-5 h-5 text-yellow-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm">{check}</p>
                        <div className="flex items-center gap-2 mt-2">
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-xs text-green-500 hover:bg-green-500/10" title="Verified">
                            <CheckCircle className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-xs text-destructive hover:bg-destructive/10" title="Ruled Out">
                            <XCircle className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-xs text-blue-500 hover:bg-blue-500/10" title="Needs Investigation">
                            <Search className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-xs text-purple-500 hover:bg-purple-500/10" title="Legal Opinion">
                            <Gavel className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <Shield className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="font-medium">No benign explanations recorded</p>
            <p className="text-sm mt-1">All risk signals for this tender remain unverified.</p>
            <p className="text-xs mt-2">Add benign checks when legitimate explanations are identified.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}