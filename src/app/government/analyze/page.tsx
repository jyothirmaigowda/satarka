"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  Brain,
  CheckCircle2,
  Download,
  FileText,
  IndianRupee,
  Loader2,
  Mic,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { RoleGate } from "@/components/WorkspaceSidebar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useGlobalVoice } from "@/components/GlobalVoiceProvider";
import { SAMPLE_DOCUMENT_CASES } from "@/lib/sample-cases";
import { cn, exportToJSON, formatCurrency, speakText } from "@/lib/utils";

interface AuditCheckResult {
  checkName: string;
  category: string;
  status: "PASS" | "WARN" | "FAIL";
  expectedValue: string | number;
  actualValue: string | number;
  sourceCitation: string;
  rupeeImpact: number;
  explanation: string;
  benignHypotheses: string[];
}

interface BOQComparisonRow {
  itemNo: number;
  description: string;
  unit: string;
  boqQty: number;
  boqRate: number;
  billedQty: number;
  billedRate: number;
  varianceQty: number;
  varianceRate: number;
  rupeeOvercharge: number;
}

interface AnalyzeApiResponse {
  success: boolean;
  tenderId: string;
  category: string;
  auditChecks: AuditCheckResult[];
  boqComparisons: BOQComparisonRow[];
  benfordAnalysis: {
    sampleSize: number;
    chiSquareAnomaly: boolean;
    summary: string;
    leadingDigits: Array<{ digit: number; observedPct: number; expectedPct: number }>;
  } | null;
  crossDocumentSignals: string[];
  benignMitigationApplied: boolean;
  benignReasons: string[];
  files: Array<{
    fileName: string;
    detectedType: string;
    riskScore: number;
    riskBand: string;
    extractedFields: Record<string, string>;
    issues: Array<{ type: string; severity: string; description: string; evidence: string; suggestion: string }>;
    recommendation: string;
    confidence: number;
  }>;
  summary: {
    overallRiskScore: number;
    riskBand: string;
    totalFiles: number;
    criticalIssues: number;
    highIssues: number;
    failedChecks: number;
    warnChecks: number;
    passedChecks: number;
    totalRupeeExposure: number;
    totalBilledAmount: number;
    totalBoqAmount: number;
    recommendation: "APPROVE" | "REVIEW" | "REJECT";
    verdictTitle: string;
    verdictSummary: string;
  };
  timestamp: string;
}

const CASE_BADGES: Record<string, { tag: string; tone: string }> = {
  "TND-2026-101": { tag: "PAN-GSTIN Mismatch + Shell Address", tone: "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300" },
  "TND-2026-102": { tag: "BOQ Rate Inflation + Tax Violation", tone: "border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-300" },
  "TND-2026-103": { tag: "Duplicate Double-Billing Invoice", tone: "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300" },
  "TND-2026-104": { tag: "Benign Corrigendum (False-Positive Guard)", tone: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" },
};

function riskTextColor(score: number) {
  if (score >= 70) return "text-rose-600 dark:text-rose-400";
  if (score >= 45) return "text-amber-600 dark:text-amber-400";
  return "text-emerald-600 dark:text-emerald-400";
}

function GovernmentAnalyzeContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { processInput } = useGlobalVoice();
  const initialCase = searchParams.get("case") || searchParams.get("tender") || "";

  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    SAMPLE_DOCUMENT_CASES.some((c) => c.tenderId === initialCase) ? initialCase : "TND-2026-102"
  );
  const [uploadCategory, setUploadCategory] = useState("commercial");
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [pastedText, setPastedText] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<AnalyzeApiResponse | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const analyzeSampleCase = useCallback(async (caseId: string) => {
    setSelectedCaseId(caseId);
    setIsAnalyzing(true);
    setError(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sampleCaseId: caseId, category: "commercial" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analysis failed");
      setReport(data as AnalyzeApiResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze sample case");
    } finally {
      setIsAnalyzing(false);
    }
  }, []);

  const analyzeUploadedFiles = async () => {
    if (uploadedFiles.length === 0) return;
    setIsAnalyzing(true);
    setError(null);
    try {
      const formData = new FormData();
      uploadedFiles.forEach((f) => formData.append("files", f));
      formData.append("category", uploadCategory);
      const res = await fetch("/api/analyze", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload analysis failed");
      setReport(data as AnalyzeApiResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze uploaded files");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const analyzePastedDocument = async () => {
    if (!pastedText.trim()) return;
    setIsAnalyzing(true);
    setError(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: uploadCategory,
          documents: [{ fileName: "pasted-tender-document.txt", fileType: "text/plain", text: pastedText }],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Text analysis failed");
      setReport(data as AnalyzeApiResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze text");
    } finally {
      setIsAnalyzing(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const caseToLoad = SAMPLE_DOCUMENT_CASES.some((c) => c.tenderId === initialCase)
      ? initialCase
      : "TND-2026-102";

    fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sampleCaseId: caseToLoad, category: "commercial" }),
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (cancelled) return;
        if (!ok) setError(data.error || "Analysis failed");
        else {
          setSelectedCaseId(caseToLoad);
          setReport(data as AnalyzeApiResponse);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to analyze sample case");
      });

    return () => {
      cancelled = true;
    };
  }, [initialCase]);

  const speakVerdict = () => {
    if (!report) return;
    const text = `Forensic verdict for ${report.tenderId || "uploaded pack"}: ${report.summary.recommendation}. Risk score ${report.summary.overallRiskScore} out of 100 (${report.summary.riskBand}). ${report.summary.verdictSummary}`;
    void speakText(text).catch(() => {});
  };

  const summary = report?.summary;

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-600 dark:text-amber-400">
            Forensic AI Engine · Real Cross-Document Verification
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Document &amp; Bill Fraud Analyzer</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Detects GSTIN/PAN identity mismatches, BOQ unit-rate padding, duplicate double-billing, and Benford&apos;s Law anomalies — while verifying benign corrigenda to prevent false positives.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => router.push("/dashboard")}>
            Risk Dashboard
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => processInput("Hey Jo, show critical tenders", "quick")}
            className="gap-1.5"
          >
            <Mic className="size-3.5 text-amber-600" /> Voice Query
          </Button>
          {report && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => exportToJSON(report, `satarka-audit-${report.tenderId || "pack"}.json`)}
            >
              <Download className="mr-1.5 size-3.5" /> Export Audit JSON
            </Button>
          )}
        </div>
      </div>

      {/* Input Selector: Benchmark Cases OR File Upload OR Raw Text */}
      <Card>
        <CardContent className="p-4 sm:p-5">
          <Tabs defaultValue="cases">
            <TabsList className="mb-4 grid w-full max-w-lg grid-cols-3">
              <TabsTrigger value="cases">4 Forensic Cases</TabsTrigger>
              <TabsTrigger value="upload">Upload PDF/CSV/JSON</TabsTrigger>
              <TabsTrigger value="paste">Paste Text / JSON</TabsTrigger>
            </TabsList>

            <TabsContent value="cases" className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {SAMPLE_DOCUMENT_CASES.map((c) => {
                  const active = selectedCaseId === c.tenderId && report?.tenderId === c.tenderId;
                  const meta = CASE_BADGES[c.tenderId];
                  return (
                    <button
                      key={c.tenderId}
                      type="button"
                      onClick={() => void analyzeSampleCase(c.tenderId)}
                      className={cn(
                        "flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all hover:border-primary/50",
                        active ? "border-primary bg-primary/5 ring-2 ring-primary/20" : "bg-card"
                      )}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-primary">{c.tenderId}</span>
                          {active && <Badge className="text-[10px]">Active</Badge>}
                        </div>
                        <p className="text-sm font-semibold">{c.label}</p>
                        {meta && (
                          <span className={cn("inline-block rounded-md border px-2 py-0.5 text-[10px] font-medium", meta.tone)}>
                            {meta.tag}
                          </span>
                        )}
                      </div>
                      <p className="mt-3 text-[11px] text-muted-foreground">
                        {c.documents.map((d) => d.label).join(" + ")}
                      </p>
                    </button>
                  );
                })}
              </div>
            </TabsContent>

            <TabsContent value="upload" className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="w-56">
                  <Select value={uploadCategory} onValueChange={(v) => v && setUploadCategory(v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Document category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="commercial">Commercial / BOQ &amp; Invoice</SelectItem>
                      <SelectItem value="entity">Entity &amp; Legal (PAN/GSTIN)</SelectItem>
                      <SelectItem value="financial">Financial &amp; CA (UDIN)</SelectItem>
                      <SelectItem value="technical">Technical / Work Order</SelectItem>
                      <SelectItem value="declarations">Undertakings &amp; Declarations</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.docx,.xlsx,.xls,.csv,.json,.txt"
                  onChange={(e) => setUploadedFiles(Array.from(e.target.files || []))}
                  className="max-w-md cursor-pointer"
                />
                <Button onClick={analyzeUploadedFiles} disabled={uploadedFiles.length === 0 || isAnalyzing}>
                  {isAnalyzing ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Upload className="mr-2 size-4" />}
                  Analyze {uploadedFiles.length || ""} File(s)
                </Button>
              </div>
              {uploadedFiles.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {uploadedFiles.map((f, idx) => (
                    <Badge key={idx} variant="secondary" className="gap-1.5 py-1">
                      <FileText className="size-3" />
                      {f.name}
                      <button
                        type="button"
                        onClick={() => setUploadedFiles((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`Remove ${f.name}`}
                      >
                        <X className="size-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="paste" className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <Select value={uploadCategory} onValueChange={(v) => v && setUploadCategory(v)}>
                  <SelectTrigger className="w-56">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="commercial">Commercial / BOQ &amp; Invoice</SelectItem>
                    <SelectItem value="entity">Entity &amp; Legal (PAN/GSTIN)</SelectItem>
                    <SelectItem value="financial">Financial &amp; CA (UDIN)</SelectItem>
                    <SelectItem value="technical">Technical / Work Order</SelectItem>
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setPastedText(
                      `Company Name: Deccan Infra Shell Pvt Ltd\nPAN: ABCDE1234F\nGSTIN: 29ZZZZZ9999Z1Z5\nPlace of Supply: Maharashtra (27)\nNote: Work order certificate pending verification; BOQ rate altered.`
                    )
                  }
                >
                  Load Sample Suspicious Text
                </Button>
              </div>
              <Textarea
                rows={5}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="Paste tender document text, GST invoice JSON, or CSV BOQ rows here..."
                className="font-mono text-xs"
              />
              <Button onClick={analyzePastedDocument} disabled={!pastedText.trim() || isAnalyzing}>
                <Brain className="mr-2 size-4" /> Run Forensic AI on Text
              </Button>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          {error}
        </div>
      )}

      {isAnalyzing && (
        <Card>
          <CardContent className="flex items-center justify-center gap-3 py-14 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin text-primary" />
            Running cross-document GSTIN/PAN, BOQ parity, duplicate billing, and Benford&apos;s Law forensic checks…
          </CardContent>
        </Card>
      )}

      {!isAnalyzing && report && summary && (
        <div className="space-y-6">
          {/* Executive Forensic Verdict Banner */}
          <Card
            className={cn(
              "overflow-hidden border-2",
              summary.recommendation === "REJECT"
                ? "border-rose-500/40 bg-rose-500/[0.04]"
                : summary.recommendation === "REVIEW"
                ? "border-amber-500/40 bg-amber-500/[0.04]"
                : "border-emerald-500/40 bg-emerald-500/[0.04]"
            )}
          >
            <CardContent className="p-6">
              <div className="grid gap-6 lg:grid-cols-[auto_1fr_auto] lg:items-center">
                {/* Risk Score Ring */}
                <div className="flex items-center gap-5">
                  <div className="relative size-28 shrink-0">
                    <svg className="size-full -rotate-90" viewBox="0 0 120 120">
                      <circle cx="60" cy="60" r="50" stroke="currentColor" strokeWidth="10" className="text-muted/40" fill="none" />
                      <circle
                        cx="60"
                        cy="60"
                        r="50"
                        stroke="currentColor"
                        strokeWidth="10"
                        strokeDasharray={314.16}
                        strokeDashoffset={314.16 - (summary.overallRiskScore / 100) * 314.16}
                        strokeLinecap="round"
                        className={cn("transition-all duration-700", riskTextColor(summary.overallRiskScore))}
                        fill="none"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className={cn("text-2xl font-bold font-mono", riskTextColor(summary.overallRiskScore))}>
                        {summary.overallRiskScore}
                      </span>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">/ 100</span>
                    </div>
                  </div>
                </div>

                {/* Verdict Explanation */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      className={cn(
                        "text-xs font-bold",
                        summary.recommendation === "REJECT"
                          ? "bg-rose-600 text-white"
                          : summary.recommendation === "REVIEW"
                          ? "bg-amber-500 text-slate-950"
                          : "bg-emerald-600 text-white"
                      )}
                    >
                      VERDICT: {summary.recommendation}
                    </Badge>
                    <Badge variant="outline">{summary.riskBand} Risk</Badge>
                    {report.tenderId && <Badge variant="secondary" className="font-mono">{report.tenderId}</Badge>}
                  </div>
                  <h2 className="text-xl font-bold">{summary.verdictTitle}</h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">{summary.verdictSummary}</p>

                  {report.benignMitigationApplied && (
                    <div className="mt-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-200 flex items-start gap-2">
                      <ShieldCheck className="size-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                      <div>
                        <strong>Benign False-Positive Protection Active:</strong> {report.benignReasons[0]}
                      </div>
                    </div>
                  )}
                </div>

                {/* Exposure Metrics + Voice Speak */}
                <div className="grid grid-cols-2 gap-3 lg:w-64">
                  <div className="rounded-xl border bg-background p-3">
                    <p className="text-[11px] text-muted-foreground">At-Risk Exposure</p>
                    <p className="mt-1 font-mono text-base font-bold text-rose-600 dark:text-rose-400">
                      {formatCurrency(summary.totalRupeeExposure)}
                    </p>
                  </div>
                  <div className="rounded-xl border bg-background p-3">
                    <p className="text-[11px] text-muted-foreground">Checks Status</p>
                    <p className="mt-1 font-mono text-sm font-bold">
                      <span className="text-emerald-600">{summary.passedChecks}P</span> /{" "}
                      <span className="text-amber-600">{summary.warnChecks}W</span> /{" "}
                      <span className="text-rose-600">{summary.failedChecks}F</span>
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={speakVerdict} className="col-span-2 gap-1.5">
                    <Sparkles className="size-3.5 text-amber-500" /> Read Verdict Aloud
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Audit Checks Matrix */}
          <Card>
            <CardHeader className="border-b pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-lg">Forensic Audit Checks ({report.auditChecks.length})</CardTitle>
                  <CardDescription>
                    Every check shows expected standard, observed value, source citation, ₹ impact, and plausible benign explanations.
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Badge className="bg-emerald-600 text-white">{summary.passedChecks} Passed</Badge>
                  <Badge variant="destructive">{summary.failedChecks} Failed</Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="divide-y p-0">
              {report.auditChecks.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">
                  No structured GST/BOQ anomalies triggered. Review extracted fields below.
                </div>
              ) : (
                report.auditChecks.map((chk, idx) => (
                  <div key={idx} className="p-4 sm:p-5 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {chk.status === "PASS" ? (
                          <Badge className="bg-emerald-600 text-white gap-1">
                            <CheckCircle2 className="size-3" /> PASS
                          </Badge>
                        ) : chk.status === "WARN" ? (
                          <Badge className="bg-amber-500 text-slate-950 gap-1">
                            <AlertTriangle className="size-3" /> WARN
                          </Badge>
                        ) : (
                          <Badge variant="destructive" className="gap-1">
                            <XCircle className="size-3" /> FAIL
                          </Badge>
                        )}
                        <Badge variant="outline" className="text-[11px]">{chk.category}</Badge>
                        <h3 className="font-semibold text-sm">{chk.checkName}</h3>
                      </div>

                      {chk.rupeeImpact > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-rose-700 dark:text-rose-300">
                          <IndianRupee className="size-3" /> Impact: {formatCurrency(chk.rupeeImpact)}
                        </span>
                      )}
                    </div>

                    <p className="text-sm text-foreground">{chk.explanation}</p>

                    <div className="grid gap-2 pt-1 text-xs sm:grid-cols-3">
                      <div className="rounded-lg bg-muted/50 px-3 py-2">
                        <span className="block text-[10px] uppercase text-muted-foreground">Expected</span>
                        <span className="font-mono font-medium">{String(chk.expectedValue)}</span>
                      </div>
                      <div className="rounded-lg bg-muted/50 px-3 py-2">
                        <span className="block text-[10px] uppercase text-muted-foreground">Observed</span>
                        <span className="font-mono font-medium">{String(chk.actualValue)}</span>
                      </div>
                      <div className="rounded-lg bg-muted/50 px-3 py-2">
                        <span className="block text-[10px] uppercase text-muted-foreground">Citation</span>
                        <span className="font-mono">{chk.sourceCitation}</span>
                      </div>
                    </div>

                    {chk.benignHypotheses.length > 0 && (
                      <p className="text-xs text-muted-foreground">
                        <strong>Benign alternatives to rule out:</strong> {chk.benignHypotheses.join(" · ")}
                      </p>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* BOQ vs Invoice Rate Comparison Table */}
          {report.boqComparisons.length > 0 && (
            <Card>
              <CardHeader className="border-b pb-3">
                <CardTitle className="text-lg">BOQ Schedule vs Billed Invoice Line Items</CardTitle>
                <CardDescription>
                  Automatically matched {report.boqComparisons.length} work items across BOQ and GST invoice.
                </CardDescription>
              </CardHeader>
              <CardContent className="overflow-x-auto p-0">
                <table className="w-full min-w-[680px] text-sm">
                  <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                    <tr className="border-b">
                      <th className="px-4 py-3 font-medium">Item</th>
                      <th className="px-4 py-3 text-right font-medium">BOQ Qty</th>
                      <th className="px-4 py-3 text-right font-medium">BOQ Rate</th>
                      <th className="px-4 py-3 text-right font-medium">Billed Rate</th>
                      <th className="px-4 py-3 text-right font-medium">Variance</th>
                      <th className="px-4 py-3 text-right font-medium">Overcharge</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {report.boqComparisons.map((item) => {
                      const inflated = item.varianceRate > 1 && !report.benignMitigationApplied;
                      return (
                        <tr key={`${item.itemNo}-${item.description}`} className={cn(inflated && "bg-rose-500/[0.06]")}>
                          <td className="px-4 py-2.5 font-medium">{item.description}</td>
                          <td className="px-4 py-2.5 text-right font-mono text-xs">{item.boqQty.toLocaleString("en-IN")} {item.unit}</td>
                          <td className="px-4 py-2.5 text-right font-mono text-xs">{formatCurrency(item.boqRate)}</td>
                          <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold">{formatCurrency(item.billedRate)}</td>
                          <td className={cn("px-4 py-2.5 text-right font-mono text-xs font-semibold", inflated ? "text-rose-600" : "text-emerald-600")}>
                            {item.varianceRate > 0 ? `+${item.varianceRate.toFixed(1)}%` : `${item.varianceRate.toFixed(1)}%`}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold">
                            {item.rupeeOvercharge > 0 && !report.benignMitigationApplied ? (
                              <span className="text-rose-600">{formatCurrency(item.rupeeOvercharge)}</span>
                            ) : (
                              <span className="text-muted-foreground">₹0</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}

          {/* Bottom Grid: Benford's Law Chart + File-by-File Breakdown */}
          <div className="grid gap-6 lg:grid-cols-2">
            {report.benfordAnalysis && (
              <Card>
                <CardHeader className="border-b pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base">Benford&apos;s Law Digit Forensics</CardTitle>
                    <Badge variant={report.benfordAnalysis.chiSquareAnomaly ? "destructive" : "secondary"}>
                      {report.benfordAnalysis.chiSquareAnomaly ? "Anomaly Detected" : "Normal Distribution"}
                    </Badge>
                  </div>
                  <CardDescription>{report.benfordAnalysis.summary}</CardDescription>
                </CardHeader>
                <CardContent className="h-[260px] pt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={report.benfordAnalysis.leadingDigits}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="digit" tick={{ fontSize: 12 }} />
                      <YAxis unit="%" tick={{ fontSize: 11 }} />
                      <RechartsTooltip />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="observedPct" name="Observed %" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="expectedPct" name="Benford Expected %" fill="#334155" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}

            <Card className={cn(!report.benfordAnalysis && "lg:col-span-2")}>
              <CardHeader className="border-b pb-3">
                <CardTitle className="text-base">Analyzed Files &amp; Extracted Entities ({report.files.length})</CardTitle>
                <CardDescription>Auto-detected document roles, extracted PAN/GSTIN/totals, and file-level flags.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 p-4">
                {report.files.map((file, i) => (
                  <div key={i} className="rounded-xl border p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-semibold">{file.fileName}</span>
                        <Badge variant="outline" className="ml-2 text-[10px]">{file.detectedType}</Badge>
                      </div>
                      <Badge variant={file.riskScore >= 70 ? "destructive" : file.riskScore >= 40 ? "default" : "secondary"}>
                        Risk {file.riskScore}/100 ({file.riskBand})
                      </Badge>
                    </div>
                    {Object.keys(file.extractedFields).length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(file.extractedFields).map(([k, v]) => (
                          <span key={k} className="rounded bg-muted px-2 py-0.5 font-mono text-[11px]">
                            <strong>{k}:</strong> {v}
                          </span>
                        ))}
                      </div>
                    )}
                    {file.issues.length > 0 && (
                      <ul className="space-y-1 text-xs text-rose-700 dark:text-rose-300">
                        {file.issues.map((iss, j) => (
                          <li key={j} className="flex items-start gap-1.5">
                            <ShieldAlert className="size-3.5 shrink-0 mt-0.5" />
                            <span>
                              <strong>{iss.type}:</strong> {iss.description}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </main>
  );
}

export default function GovernmentAnalyzePage() {
  return (
    <RoleGate requiredRole="government">
      <Suspense fallback={<div className="flex min-h-[60vh] items-center justify-center text-sm text-muted-foreground">Loading AI Fraud Engine…</div>}>
        <GovernmentAnalyzeContent />
      </Suspense>
    </RoleGate>
  );
}
