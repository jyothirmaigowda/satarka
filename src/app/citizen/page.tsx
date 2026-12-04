"use client";

import { useState, useMemo, useSyncExternalStore } from "react";
import { getTenders } from "@/lib/data";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MapPin, Calendar, Mic, Image as ImageIcon, Send, AlertTriangle, Users, X, Flag } from "lucide-react";
import { cn, formatDate, getRiskColors } from "@/lib/utils";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { ProjectProgressTracker } from "@/components/ProjectProgressTracker";
import { CitizenPhotoGallery } from "@/components/CitizenPhotoGallery";
import {
  getCitizenReportsSnapshot,
  getEmptyCitizenReportsSnapshot,
  getServerCitizenReportsSnapshot,
  parseCitizenReportsSnapshot,
  readCitizenReports,
  subscribeToCitizenReports,
  subscribeToNoCitizenReports,
  writeCitizenReports,
  type SocialAuditReport,
} from "@/lib/citizen-reports";

type CitizenReport = SocialAuditReport;

export default function CitizenPortalPage() {
  const allTenders = getTenders();
  const { session } = useAuth();
  const canReviewReports = session?.role === "government";

  const reportSnapshot = useSyncExternalStore(
    canReviewReports ? subscribeToCitizenReports : subscribeToNoCitizenReports,
    canReviewReports ? getCitizenReportsSnapshot : getEmptyCitizenReportsSnapshot,
    getServerCitizenReportsSnapshot
  );
  const { reports, reportsReadError } = useMemo(() => {
    try {
      return { reports: parseCitizenReportsSnapshot(reportSnapshot), reportsReadError: "" };
    } catch (error) {
      console.error("Unable to read citizen report submissions.", error);
      return { reports: [] as CitizenReport[], reportsReadError: "Saved reports could not be read in this browser." };
    }
  }, [reportSnapshot]);
  const [submissionError, setSubmissionError] = useState("");
  const [submissionNotice, setSubmissionNotice] = useState("");
  const [filterDept, setFilterDept] = useState<string[]>([]);
  const [filterFy, setFilterFy] = useState<string[]>([]);
  const [filterClustered, setFilterClustered] = useState<boolean | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    tenderId: "",
    issueType: "quality",
    description: "",
    location: "",
    language: "en",
    mediaUrls: "",
  });

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      const tender = allTenders.find((t) => t.id === r.tenderId);
      if (!tender) return false;
      if (filterDept.length && !filterDept.includes(tender.department)) return false;
      if (filterFy.length && !filterFy.includes(tender.financialYear)) return false;
      if (filterClustered !== null && r.isClustered !== filterClustered) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        if (
          !r.tenderId.toLowerCase().includes(q) &&
          !r.description.toLowerCase().includes(q) &&
          !r.location.toLowerCase().includes(q) &&
          !tender.title.toLowerCase().includes(q)
        )
          return false;
      }
      return true;
    });
  }, [reports, filterDept, filterFy, filterClustered, searchQuery, allTenders]);

  const clusteredReports = useMemo(() => {
    const clusters: Record<string, CitizenReport[]> = {};
    reports.forEach((r) => {
      if (!r.isClustered) return;
      const key = `${r.tenderId}-${r.location}`;
      if (!clusters[key]) clusters[key] = [];
      clusters[key].push(r);
    });
    return Object.entries(clusters)
      .filter(([, v]) => v.length >= 3)
      .map(([key, v]) => ({ key, reports: v, count: v.length, tenderId: v[0].tenderId, location: v[0].location }));
  }, [reports]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newReport: CitizenReport = {
      id: `CIT-${Date.now()}`,
      tenderId: formData.tenderId,
      date: new Date().toISOString().split("T")[0],
      issueType: formData.issueType,
      title: formData.issueType.replaceAll("_", " "),
      description: formData.description,
      location: formData.location,
      language: formData.language,
      mediaUrls: formData.mediaUrls ? formData.mediaUrls.split(",").map((u) => u.trim()) : [],
      isClustered: false, // Would need clustering logic
      clusterSize: 1,
      status: "submitted",
      verificationStatus: "pending",
    };
    try {
      const savedReports = readCitizenReports();
      writeCitizenReports([newReport, ...savedReports]);
      setSubmissionError("");
      setSubmissionNotice("Your report has been saved for review. Citizen submissions are not visible to bidders.");
    } catch (error) {
      console.error("Unable to save citizen report.", error);
      setSubmissionError("Your report could not be saved in this browser. Check storage availability and try again.");
      return;
    }
    setFormData({ tenderId: "", issueType: "quality", description: "", location: "", language: "en", mediaUrls: "" });
    setShowForm(false);
  };

  return (
    <div className="min-h-screen bg-background">
      <main className="container mx-auto px-4 py-6">
        {/* Page Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Jan-Satarka</p>
            <h1 className="text-2xl font-bold">Citizen Social Audit Portal</h1>
          </div>
          <Button onClick={() => setShowForm(!showForm)} className="gap-2">
            <Mic className="w-4 h-4" />
            {showForm ? "Close" : "Submit Report"}
          </Button>
        </div>

        <div className="mb-8 space-y-10">
          <ProjectProgressTracker allowContractorUpdate={canReviewReports} />
          <CitizenPhotoGallery />
        </div>

        {canReviewReports && (
          <div className="grid grid-cols-2 gap-4 mb-6 md:grid-cols-4">
            <StatCard label="Total Reports" value={reports.length} icon={AlertTriangle} color="blue" />
            <StatCard label="Clustered (≥3)" value={clusteredReports.length} icon={Users} color="orange" />
            <StatCard label="With Media" value={reports.filter((r) => r.mediaUrls.length > 0).length} icon={ImageIcon} color="green" />
            <StatCard label="This Month" value={reports.filter((r) => r.date.startsWith(new Date().toISOString().slice(0, 7))).length} icon={Calendar} color="purple" />
          </div>
        )}

        {(reportsReadError || submissionError || submissionNotice) && (
          <div role={reportsReadError || submissionError ? "alert" : "status"} className={cn("mb-5 rounded-lg border px-4 py-3 text-sm", reportsReadError || submissionError ? "border-destructive/30 bg-destructive/5 text-destructive" : "border-green-600/20 bg-green-500/5 text-green-700 dark:text-green-400")}>
            {reportsReadError || submissionError || submissionNotice}
          </div>
        )}

        {/* Submit Form */}
        {showForm && (
          <Card className="mb-6 border-primary/30 bg-primary/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mic className="w-5 h-5 text-primary" />
                Submit Citizen Report
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Tender ID *</label>
                    <Input
                      value={formData.tenderId}
                      onChange={(e) => setFormData({ ...formData, tenderId: e.target.value })}
                      placeholder="e.g., PWD-2025-0842"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Issue Type *</label>
                    <Select value={formData.issueType} onValueChange={(v) => setFormData({ ...formData, issueType: v || "quality" })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="quality">Quality of Work</SelectItem>
                        <SelectItem value="delay">Delay in Completion</SelectItem>
                        <SelectItem value="corruption">Suspected Corruption</SelectItem>
                        <SelectItem value="safety">Safety Hazard</SelectItem>
                        <SelectItem value="environment">Environmental Damage</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Language</label>
                    <Select value={formData.language} onValueChange={(v) => setFormData({ ...formData, language: v || "en" })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="en">English</SelectItem>
                        <SelectItem value="hi">Hindi</SelectItem>
                        <SelectItem value="kn">Kannada</SelectItem>
                        <SelectItem value="ta">Tamil</SelectItem>
                        <SelectItem value="te">Telugu</SelectItem>
                        <SelectItem value="bn">Bengali</SelectItem>
                        <SelectItem value="mr">Marathi</SelectItem>
                        <SelectItem value="gu">Gujarati</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Location *</label>
                    <Input
                      value={formData.location}
                      onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                      placeholder="Village, District, State"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Description *</label>
                  <Textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Describe the issue in detail..."
                    rows={4}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Media URLs (comma separated)</label>
                  <Input
                    value={formData.mediaUrls}
                    onChange={(e) => setFormData({ ...formData, mediaUrls: e.target.value })}
                    placeholder="https://example.com/photo1.jpg, https://example.com/photo2.jpg"
                  />
                </div>
                <div className="flex gap-3">
                  <Button type="submit" className="flex-1">
                    <Send className="w-4 h-4 mr-2" />
                    Submit Report
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Clustered Reports (High Priority) */}
        {canReviewReports && clusteredReports.length > 0 && (
          <Card className="mb-6 border-destructive/30 bg-destructive/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Flag className="w-5 h-5 text-destructive" />
                Clustered Reports (High Priority) — {clusteredReports.length} clusters
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {clusteredReports.slice(0, 5).map((cluster) => {
                  return (
                    <div key={cluster.key} className="p-4 rounded-lg border border-destructive/20 bg-destructive/5">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <Badge variant="destructive">Cluster: {cluster.count} reports</Badge>
                            <Link href={`/tender/${cluster.tenderId}`} className="font-mono text-sm hover:underline">
                              {cluster.tenderId}
                            </Link>
                          </div>
                          <p className="text-sm text-muted-foreground mb-2">{cluster.reports[0].description}</p>
                          <div className="flex items-center gap-4 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3 h-3" /> {cluster.location}
                            </span>
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3 h-3" /> {formatDate(cluster.reports[0].date)}
                            </span>
                          </div>
                        </div>
                        <Link href={`/tender/${cluster.tenderId}`}>
                          <Button variant="outline" size="sm">View Dossier</Button>
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* All Reports */}
        {canReviewReports && <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>All Citizen Reports ({filteredReports.length})</CardTitle>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-64 px-3 py-1 bg-muted border border-border/50 rounded text-sm"
              />
              {filteredReports.length !== reports.length && (
                <Button variant="ghost" size="sm" onClick={() => { setFilterDept([]); setFilterFy([]); setFilterClustered(null); setSearchQuery(""); }}>
                  <X className="w-4 h-4 mr-1" /> Clear
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {filteredReports.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <AlertTriangle className="w-12 h-12 mx-auto mb-4 opacity-30" />
                <p>No citizen reports yet.</p>
                <p className="text-sm mt-1">Click &quot;Submit Report&quot; to file the first report.</p>
              </div>
            ) : (
              <ScrollArea className="h-[500px]">
                <div className="divide-y divide-border/50">
                  {filteredReports.map((report) => {
                    const tender = allTenders.find((t) => t.id === report.tenderId);
                    const colors = tender ? getRiskColors(tender.riskBand) : { text: "text-muted-foreground" };
                    return (
                      <div
                        key={report.id}
                        className="p-4 hover:bg-muted/30 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <Badge variant="secondary" className={cn("text-xs", colors.text)}>
                                {report.issueType.toUpperCase()}
                              </Badge>
                              {report.isClustered && (
                                <Badge variant="destructive" className="text-xs">
                                  Clustered ({report.clusterSize})
                                </Badge>
                              )}
                              <span className="text-xs text-muted-foreground ml-auto">{report.language.toUpperCase()}</span>
                            </div>
                            <p className="text-sm mb-2">{report.description}</p>
                            <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                              {tender && (
                                <Link href={`/tender/${tender.id}`} className="hover:underline font-mono">
                                  {tender.id}
                                </Link>
                              )}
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
                                  <ImageIcon className="w-4 h-4" />
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>}
      </main>
    </div>
  );
}

function StatCard({ label, value, icon: Icon, color }: { label: string; value: number; icon: React.ComponentType<{ className?: string }>; color: string }) {
  const colors = {
    blue: "bg-blue-500/10 text-blue-500 border-blue-500/20",
    green: "bg-green-500/10 text-green-500 border-green-500/20",
    orange: "bg-orange-500/10 text-orange-500 border-orange-500/20",
    purple: "bg-purple-500/10 text-purple-500 border-purple-500/20",
  };

  return (
    <Card className={cn("border-border/50", colors[color as keyof typeof colors])}>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="text-2xl font-bold mt-1">{value}</p>
          </div>
          <Icon className="w-7 h-7 opacity-50" />
        </div>
      </CardContent>
    </Card>
  );
}