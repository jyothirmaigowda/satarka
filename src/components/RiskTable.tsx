"use client";

import { Tender } from "@/lib/data";
import { cn, formatCurrency, formatDate, getRiskColors } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronRight, AlertTriangle, TrendingUp, Users, FileText } from "lucide-react";
import Link from "next/link";

interface RiskTableProps {
  tenders: Tender[];
  title?: string;
  showActions?: boolean;
  maxRows?: number;
  onRowClick?: (tender: Tender) => void;
}

export function RiskTable({
  tenders,
  title = "Risk Ranked Tenders",
  showActions = true,
  maxRows,
  onRowClick,
}: RiskTableProps) {
  const displayTenders = maxRows ? tenders.slice(0, maxRows) : tenders;

  const getSignalIcons = (signals: string[]) => {
    const icons: React.ReactNode[] = [];
    if (signals.includes("shared_director_address")) icons.push(<span key="dir" className="w-4 h-4 text-destructive" title="Shared Director/Address"><Users className="w-4 h-4" /></span>);
    if (signals.includes("cover_bidding_pattern")) icons.push(<span key="cover" className="w-4 h-4 text-orange-500" title="Cover Bidding"><AlertTriangle className="w-4 h-4" /></span>);
    if (signals.includes("amendment_spike")) icons.push(<span key="amend" className="w-4 h-4 text-yellow-500" title="Amendment Spike"><TrendingUp className="w-4 h-4" /></span>);
    if (signals.includes("citizen_complaint_cluster")) icons.push(<span key="citizen" className="w-4 h-4 text-blue-500" title="Citizen Cluster"><FileText className="w-4 h-4" /></span>);
    if (signals.includes("single_bidder")) icons.push(<span key="single" className="w-4 h-4 text-muted-foreground" title="Single Bidder"><Users className="w-4 h-4" /></span>);
    return icons;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">{title}</h3>
        {displayTenders.length !== tenders.length && (
          <span className="text-sm text-muted-foreground">
            Showing {displayTenders.length} of {tenders.length}
          </span>
        )}
      </div>

      <div className="rounded-border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="w-12 text-center">Rank</TableHead>
              <TableHead>Tender ID</TableHead>
              <TableHead>Title</TableHead>
              <TableHead className="w-36">Department</TableHead>
              <TableHead className="w-32">FY</TableHead>
              <TableHead className="w-28 text-right">Est. Value</TableHead>
              <TableHead className="w-28 text-center">Risk</TableHead>
              <TableHead className="w-32">Signals</TableHead>
              {showActions && <TableHead className="w-24 text-center">Action</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {displayTenders.map((tender, idx) => {
              const colors = getRiskColors(tender.riskBand);
              return (
                <TableRow
                  key={tender.id}
                  className={cn(
                    "cursor-pointer transition-colors hover:bg-muted/50",
                    onRowClick && "hover:bg-accent/50"
                  )}
                  onClick={() => onRowClick?.(tender)}
                >
                  <TableCell className="text-center font-mono text-sm">{idx + 1}</TableCell>
                  <TableCell className="font-mono text-sm font-medium">
                    <Link href={`/tender/${tender.id}`} onClick={(e) => e.stopPropagation()}>
                      {tender.id}
                    </Link>
                  </TableCell>
                  <TableCell className="max-w-[300px] truncate">{tender.title}</TableCell>
                  <TableCell className="text-sm truncate max-w-[140px]">{tender.department}</TableCell>
                  <TableCell className="text-center font-mono text-sm">{tender.financialYear}</TableCell>
                  <TableCell className="text-right font-mono text-sm">{formatCurrency(tender.estimatedValue)}</TableCell>
                  <TableCell className="text-center">
                    <Badge variant={colors.solid.replace("bg-", "") as any} className={cn("text-white px-2 py-0.5", colors.text)}>
                      {tender.riskBand} ({tender.riskScore})
                    </Badge>
                  </TableCell>
                  <TableCell className="flex items-center gap-1.5">
                    {getSignalIcons(tender.signals)}
                    {tender.signals.length > 4 && (
                      <span className="text-xs text-muted-foreground">+{tender.signals.length - 4}</span>
                    )}
                  </TableCell>
                  {showActions && (
                    <TableCell className="text-center">
                      <Link href={`/tender/${tender.id}`}>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <ChevronRight className="w-4 h-4" />
                        </Button>
                      </Link>
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {displayTenders.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          No tenders match the current filters.
        </div>
      )}
    </div>
  );
}