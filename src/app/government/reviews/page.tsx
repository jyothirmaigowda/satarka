"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, ExternalLink, FileImage, MapPin, Search, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  getCitizenReportsSnapshot,
  getServerCitizenReportsSnapshot,
  parseCitizenReportsSnapshot,
  subscribeToCitizenReports,
  writeCitizenReports,
  type SocialAuditReport,
} from "@/lib/citizen-reports";
import { formatDate } from "@/lib/utils";
import { CitizenPhotoGallery } from "@/components/CitizenPhotoGallery";
import { RoleGate } from "@/components/WorkspaceSidebar";

export default function GovernmentReviewsPage() {
  return (
    <RoleGate requiredRole="government">
      <GovernmentReviewsContent />
    </RoleGate>
  );
}

function GovernmentReviewsContent() {
  const reportSnapshot = useSyncExternalStore(
    subscribeToCitizenReports,
    getCitizenReportsSnapshot,
    getServerCitizenReportsSnapshot
  );
  const { reports, loadError } = useMemo(() => {
    try {
      return { reports: parseCitizenReportsSnapshot(reportSnapshot), loadError: "" };
    } catch (error) {
      console.error("Unable to load citizen review submissions.", error);
      return { reports: [] as SocialAuditReport[], loadError: "Saved reports could not be read. Clear the damaged report data or try again." };
    }
  }, [reportSnapshot]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");

  const filteredReports = useMemo(() => {
    const query = search.trim().toLowerCase();
    return reports.filter((report) => {
      const status = report.status ?? "submitted";
      if (statusFilter !== "all" && status !== statusFilter) return false;
      if (!query) return true;
      return [report.id, report.tenderId, report.issueType, report.description, report.location]
        .some((value) => value.toLowerCase().includes(query));
    });
  }, [reports, search, statusFilter]);

  const updateReport = (reportId: string, action: "investigate" | "resolve" | "reject") => {
    const nextReports = reports.map((report) => {
      if (report.id !== reportId) return report;
      return {
        ...report,
        status: action === "investigate" ? "under_investigation" as const : action === "resolve" ? "resolved" as const : "rejected" as const,
        verificationStatus: action === "reject" ? "rejected" as const : "verified" as const,
        updatedAt: new Date().toISOString(),
      };
    });
    try {
      writeCitizenReports(nextReports);
      setNotice(`Review ${reportId} updated.`);
      setActionError("");
    } catch (error) {
      console.error("Unable to save citizen review action.", error);
      setActionError("The review action could not be saved to this browser.");
    }
  };

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#8a6b2e] dark:text-amber-300">Government of Karnataka · Vigilance</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">People&apos;s Reviews</h1>
          <p className="mt-1 text-sm text-muted-foreground">Review and triage citizen-submitted field reports and evidence.</p>
        </div>
        <Badge variant="outline" className="gap-1.5 border-green-600/30 bg-green-500/5 text-green-700 dark:text-green-400">
          <ShieldCheck className="size-3.5" /> Government session
        </Badge>
      </div>

      <CitizenPhotoGallery />

      <Card>
        <CardHeader className="gap-4 border-b sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Social audit queue</CardTitle>
            <CardDescription className="mt-1">{filteredReports.length} of {reports.length} submissions</CardDescription>
          </div>
          <div className="grid w-full gap-2 sm:max-w-lg sm:grid-cols-[minmax(0,1fr)_190px]">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input aria-label="Search citizen reviews" className="pl-9" placeholder="Tender, location, issue…" value={search} onChange={(event) => setSearch(event.target.value)} />
            </div>
            <Select value={statusFilter} onValueChange={(value) => value && setStatusFilter(value)}>
              <SelectTrigger aria-label="Filter reviews by status"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="submitted">Submitted</SelectItem>
                <SelectItem value="under_investigation">Under investigation</SelectItem>
                <SelectItem value="resolved">Resolved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {(loadError || actionError) && <p role="alert" className="border-b bg-destructive/5 px-5 py-3 text-sm text-destructive">{loadError || actionError}</p>}
          {notice && <p role="status" className="border-b bg-green-500/5 px-5 py-3 text-sm text-green-700 dark:text-green-400">{notice}</p>}
          {filteredReports.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <FileImage className="mx-auto size-10 text-muted-foreground/50" />
              <h2 className="mt-4 font-semibold">No reports in this view</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Citizen submissions will appear here for government review.
              </p>
              <Link href="/citizen" className="mt-4 inline-block text-sm font-medium text-primary hover:underline">
                Open public reporting page
              </Link>
            </div>
          ) : (
            <ScrollArea className="max-h-[720px]">
              <ul className="divide-y">
                {filteredReports.map((report) => {
                  const status = report.status ?? "submitted";
                  const statusLabel = status.replaceAll("_", " ");
                  return (
                    <li key={report.id} className="p-5">
                      <article className="space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant="outline" className="capitalize">{report.issueType}</Badge>
                              <Badge variant={status === "resolved" ? "secondary" : status === "rejected" ? "destructive" : "outline"} className="capitalize">{statusLabel}</Badge>
                              {report.verificationStatus === "verified" && <Badge className="bg-green-700 text-white">Verified</Badge>}
                            </div>
                            <h2 className="mt-2 font-semibold">{report.title || report.issueType.replaceAll("_", " ")}</h2>
                            <p className="mt-1 text-sm leading-6 text-muted-foreground">{report.description}</p>
                          </div>
                          <span className="text-xs text-muted-foreground">{report.date ? formatDate(report.date) : "Date not provided"}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                          <Link href={`/tender/${report.tenderId}`} className="font-mono font-medium text-primary hover:underline">{report.tenderId}</Link>
                          {report.location && <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{report.location}</span>}
                          {report.mediaUrls.length > 0 && <span className="inline-flex items-center gap-1"><FileImage className="size-3.5" />{report.mediaUrls.length} attachment(s)</span>}
                        </div>
                        {report.mediaUrls.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {report.mediaUrls.map((url, index) => (
                              <a key={`${report.id}-${index}`} href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs text-primary hover:bg-muted">
                                Evidence {index + 1} <ExternalLink className="size-3" />
                              </a>
                            ))}
                          </div>
                        )}
                        {status !== "resolved" && status !== "rejected" && (
                          <div className="flex flex-wrap gap-2 border-t pt-3">
                            {status === "submitted" && (
                              <Button size="sm" variant="outline" onClick={() => updateReport(report.id, "investigate")}>
                                Mark under investigation
                              </Button>
                            )}
                            <Button size="sm" className="gap-1.5 bg-[#17324d] text-white hover:bg-[#234765]" onClick={() => updateReport(report.id, "resolve")}>
                              <Check className="size-4" /> Verify &amp; resolve
                            </Button>
                            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => updateReport(report.id, "reject")}>
                              Reject report
                            </Button>
                          </div>
                        )}
                      </article>
                    </li>
                  );
                })}
              </ul>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
