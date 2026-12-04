"use client";

import { Tender } from "@/lib/data";
import { cn, formatCurrency, formatDate, getRiskColors } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  FileText,
  Shield,
  Users,
  TrendingUp,
  MapPin,
  Calendar,
  IndianRupee,
  Award,
  Eye,
  Download,
  ExternalLink,
} from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { RiskScoreExplanation } from "@/components/RiskScoreExplanation";
import { SAMPLE_DOCUMENT_CASES } from "@/lib/sample-cases";

interface EvidenceCardProps {
  tender: Tender;
  className?: string;
}

export function EvidenceCard({ tender, className }: EvidenceCardProps) {
  const colors = getRiskColors(tender.riskBand);
  const winnerBid = tender.bids.find((b) => b.isWinner);
  const winnerVendor = winnerBid?.supplier.name || "N/A";
  const totalPaid = tender.payments.reduce((sum, p) => sum + p.amount.amount, 0);
  const totalAmendments = tender.amendments.reduce(
    (sum, a) => sum + (a.revisedValue.amount - a.originalValue.amount),
    0
  );

  return (
    <Card className={cn("overflow-hidden", className)}>
      {/* Header */}
      <CardHeader className={cn("border-b border-border/50", colors.bg)}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <Badge variant="outline" className={cn("text-white text-lg px-3 py-1", colors.solid, colors.border)}>
                {tender.riskBand} Risk — Score: {tender.riskScore}/100
              </Badge>
              <span className="text-sm text-muted-foreground font-mono">{tender.id}</span>
            </div>
            <CardTitle className="text-xl">{tender.title}</CardTitle>
            <CardDescription className="text-base">
              {tender.department} • {tender.category} • FY {tender.financialYear}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="gap-1">
              <Download className="w-4 h-4" />
              Export Dossier
            </Button>
          </div>
        </div>
        <RiskScoreExplanation tender={tender} />
      </CardHeader>

      <CardContent className="pt-0">
        <Tabs defaultValue="paper" className="w-full">
          <TabsList className="grid w-full grid-cols-4 mb-4">
            <TabsTrigger value="paper">
              <FileText className="w-4 h-4 mr-2" />
              Paper Trail
            </TabsTrigger>
            <TabsTrigger value="money">
              <IndianRupee className="w-4 h-4 mr-2" />
              Money Trail
            </TabsTrigger>
            <TabsTrigger value="ground">
              <MapPin className="w-4 h-4 mr-2" />
              Ground Trail
            </TabsTrigger>
            <TabsTrigger value="benign">
              <Shield className="w-4 h-4 mr-2" />
              Benign Checks
            </TabsTrigger>
          </TabsList>

          {/* PAPER TRAIL */}
          <TabsContent value="paper" className="space-y-4">
            <details className="rounded-lg border border-border/70 px-4 py-3">
              <summary className="cursor-pointer text-sm font-medium">
                Open sample documents for the four demo cases
              </summary>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                These files belong to separate TND demo cases, not to {tender.id}. Open a file to view it in the browser.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {SAMPLE_DOCUMENT_CASES.map((sampleCase) => (
                  <div key={sampleCase.tenderId} className="rounded-lg bg-muted/40 p-3">
                    <p className="text-xs font-semibold">{sampleCase.tenderId} · {sampleCase.label}</p>
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                      {sampleCase.documents.map((document) => (
                        <a
                          key={document.href}
                          href={document.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-primary underline-offset-4 hover:underline"
                        >
                          {document.label} <ExternalLink className="size-3" aria-hidden="true" />
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </details>
            <div className="grid gap-4 md:grid-cols-2">
              <Card className="p-4 border-border/50">
                <h4 className="font-medium mb-3 flex items-center gap-2">
                  <Award className="w-4 h-4" /> Award Details
                </h4>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Awarded Vendor</dt>
                    <dd className="font-medium">{winnerVendor}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Awarded Value</dt>
                    <dd className="font-medium">{formatCurrency(winnerBid?.value.amount || 0)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Award Date</dt>
                    <dd>{formatDate(tender.dates.awarded)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">vs Estimate</dt>
                    <dd className={winnerBid && winnerBid.value.amount < tender.estimatedValue ? "text-green-500" : "text-destructive"}>
                      {winnerBid ? `${((winnerBid.value.amount / tender.estimatedValue - 1) * 100).toFixed(1)}%` : "N/A"}
                    </dd>
                  </div>
                </dl>
              </Card>

              <Card className="p-4 border-border/50">
                <h4 className="font-medium mb-3 flex items-center gap-2">
                  <Calendar className="w-4 h-4" /> Key Dates
                </h4>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Published</dt>
                    <dd>{formatDate(tender.dates.published)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Bid Deadline</dt>
                    <dd>{formatDate(tender.dates.bidDeadline)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Awarded</dt>
                    <dd>{formatDate(tender.dates.awarded)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Bid Window</dt>
                    <dd>
                      {Math.ceil((new Date(tender.dates.bidDeadline).getTime() - new Date(tender.dates.published).getTime()) / 864e5)} days
                    </dd>
                  </div>
                </dl>
              </Card>
            </div>

            <Separator />

            <div>
              <h4 className="font-medium mb-3 flex items-center gap-2">
                <Users className="w-4 h-4" /> All Bids ({tender.bids.length} bidders)
              </h4>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Rank</TableHead>
                      <TableHead>Vendor</TableHead>
                      <TableHead className="text-right">Bid Amount</TableHead>
                      <TableHead className="text-right">vs Estimate</TableHead>
                      <TableHead>Tech Score</TableHead>
                      <TableHead>Fin Score</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tender.bids
                      .sort((a, b) => a.value.amount - b.value.amount)
                      .map((bid, idx) => (
                        <TableRow key={bid.bidId} className={bid.isWinner ? "bg-green-500/10" : ""}>
                          <TableCell className="font-mono font-medium">{idx + 1}</TableCell>
                          <TableCell className="font-medium">{bid.supplier.name}</TableCell>
                          <TableCell className="text-right font-mono">{formatCurrency(bid.value.amount)}</TableCell>
                          <TableCell className="text-right font-mono">
                            {tender.estimatedValue > 0
                              ? `${((bid.value.amount / tender.estimatedValue - 1) * 100).toFixed(1)}%`
                              : "N/A"}
                          </TableCell>
                          <TableCell>{bid.technicalScore}</TableCell>
                          <TableCell>{bid.financialScore}</TableCell>
                          <TableCell>
                            <Badge variant={bid.isWinner ? "default" : "outline"}>
                              {bid.isWinner ? "WINNER" : "LOSER"}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            {tender.amendments.length > 0 && (
              <>
                <Separator />
                <div>
                  <h4 className="font-medium mb-3 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-yellow-500" /> Amendments ({tender.amendments.length})
                  </h4>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Amendment ID</TableHead>
                          <TableHead>Date</TableHead>
                          <TableHead className="text-right">Original</TableHead>
                          <TableHead className="text-right">Revised</TableHead>
                          <TableHead className="text-right">Increase</TableHead>
                          <TableHead>Justification</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {tender.amendments.map((amend) => {
                          const increase = amend.revisedValue.amount - amend.originalValue.amount;
                          const pct = (increase / Math.max(amend.originalValue.amount, 1)) * 100;
                          return (
                            <TableRow key={amend.id} className={pct > 30 ? "bg-destructive/5" : ""}>
                              <TableCell className="font-mono text-sm">{amend.id}</TableCell>
                              <TableCell>{formatDate(amend.date)}</TableCell>
                              <TableCell className="text-right font-mono">{formatCurrency(amend.originalValue.amount)}</TableCell>
                              <TableCell className="text-right font-mono">{formatCurrency(amend.revisedValue.amount)}</TableCell>
                              <TableCell className={`text-right font-mono font-medium ${pct > 30 ? "text-destructive" : ""}`}>
                                {pct > 0 ? `+${pct.toFixed(1)}%` : pct.toFixed(1) + "%"}
                              </TableCell>
                              <TableCell className="max-w-[300px] truncate">{amend.justification}</TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </>
            )}

            <Separator />
            <section className="space-y-3">
              <div>
                <h4 className="font-medium">Source file references</h4>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  This generated tender has structured records, but its original PDFs and spreadsheets are not bundled. The references below are identifiers, not downloadable files.
                </p>
              </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {Object.entries(tender.sourceRef).map(([key, value]) => (
                <Card key={key} className="p-3 border-border/50 flex items-center justify-between">
                  <span className="text-sm font-medium capitalize">{key.replace(/([A-Z])/g, " $1")}</span>
                  <span className="text-xs text-muted-foreground font-mono truncate max-w-[200px]">{value}</span>
                </Card>
              ))}
            </div>
            </section>
          </TabsContent>

          {/* MONEY TRAIL */}
          <TabsContent value="money" className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <Card className="p-4 border-border/50 bg-green-500/5">
                <div className="text-sm text-muted-foreground">Estimated Value</div>
                <div className="text-2xl font-bold">{formatCurrency(tender.estimatedValue)}</div>
              </Card>
              <Card className="p-4 border-border/50 bg-blue-500/5">
                <div className="text-sm text-muted-foreground">Awarded Value</div>
                <div className="text-2xl font-bold">{formatCurrency(winnerBid?.value.amount || 0)}</div>
              </Card>
              <Card className="p-4 border-border/50 bg-orange-500/5">
                <div className="text-sm text-muted-foreground">Total Paid to Date</div>
                <div className="text-2xl font-bold">{formatCurrency(totalPaid)}</div>
              </Card>
            </div>

            {totalAmendments > 0 && (
              <Card className="p-4 border-border/50 bg-destructive/5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm text-muted-foreground">Cumulative Amendment Increase</div>
                    <div className="text-2xl font-bold text-destructive">{formatCurrency(totalAmendments)}</div>
                  </div>
                  <Badge variant="destructive">+{(totalAmendments / tender.estimatedValue * 100).toFixed(1)}%</Badge>
                </div>
              </Card>
            )}

            <Separator />
            <div>
              <h4 className="font-medium mb-3">Payment Schedule</h4>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Payment ID</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Milestone</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tender.payments.map((pay) => (
                      <TableRow key={pay.id}>
                        <TableCell className="font-mono text-sm">{pay.id}</TableCell>
                        <TableCell>{formatDate(pay.date)}</TableCell>
                        <TableCell className="text-right font-mono">{formatCurrency(pay.amount.amount)}</TableCell>
                        <TableCell>{pay.milestone}</TableCell>
                        <TableCell>
                          <Badge variant={pay.status === "paid" ? "default" : "outline"}>
                            {pay.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </TabsContent>

          {/* GROUND TRAIL */}
          <TabsContent value="ground" className="space-y-4">
            {tender.citizenReports.length > 0 ? (
              <>
                <div className="grid gap-4 md:grid-cols-3">
                  <Card className="p-4 border-border/50">
                    <div className="text-sm text-muted-foreground">Total Reports</div>
                    <div className="text-2xl font-bold">{tender.citizenReports.length}</div>
                  </Card>
                  <Card className="p-4 border-border/50">
                    <div className="text-sm text-muted-foreground">Clustered Reports</div>
                    <div className="text-2xl font-bold text-blue-500">
                      {tender.citizenReports.filter((r) => r.isClustered).length}
                    </div>
                  </Card>
                  <Card className="p-4 border-border/50">
                    <div className="text-sm text-muted-foreground">Max Cluster Size</div>
                    <div className="text-2xl font-bold">
                      {Math.max(0, ...tender.citizenReports.map((r) => r.clusterSize))}
                    </div>
                  </Card>
                </div>

                <Separator />

                <div className="space-y-3">
                  {tender.citizenReports.map((report) => (
                    <Card key={report.id} className={cn("p-4 border-border/50", report.isClustered && "border-blue-500/30 bg-blue-500/5")}>
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-medium">{report.issueType.toUpperCase()}</span>
                            {report.isClustered && (
                              <Badge variant="secondary" className="text-blue-500 border-blue-500">
                                Clustered ({report.clusterSize} reports)
                              </Badge>
                            )}
                            <span className="text-xs text-muted-foreground ml-auto">{report.language.toUpperCase()}</span>
                          </div>
                          <p className="text-sm text-muted-foreground mb-2">{report.description}</p>
                          <div className="flex items-center gap-4 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3 h-3" /> {report.location}
                            </span>
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3 h-3" /> {formatDate(report.date)}
                            </span>
                          </div>
                        </div>
                        {report.mediaUrls.length > 0 && (
                          <div className="flex gap-1">
                            {report.mediaUrls.map((url, i) => (
                              <a key={i} href={url} target="_blank" rel="noopener" className="p-2 hover:bg-muted rounded">
                                <Eye className="w-4 h-4" />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
              </>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <MapPin className="w-12 h-12 mx-auto mb-4 opacity-30" />
                <p>No citizen reports filed for this tender.</p>
                <p className="text-sm mt-1">Citizens can submit feedback via the Jan-Satarka portal.</p>
              </div>
            )}
          </TabsContent>

          {/* BENIGN CHECKS */}
          <TabsContent value="benign" className="space-y-4">
            {tender.benignChecks.length > 0 ? (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  These legitimate explanations should be verified before concluding fraud:
                </p>
                {tender.benignChecks.map((check, i) => (
                  <Card key={i} className="p-4 border-border/50 bg-yellow-500/5 border-yellow-500/20">
                    <div className="flex items-start gap-3">
                      <Shield className="w-5 h-5 text-yellow-500 mt-0.5 flex-shrink-0" />
                      <p className="text-sm">{check}</p>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <Shield className="w-12 h-12 mx-auto mb-4 opacity-30" />
                <p>No benign explanations recorded for this tender.</p>
                <p className="text-sm mt-1">All risk signals remain unverified.</p>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}