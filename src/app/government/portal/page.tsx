"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  FileText,
  Upload,
  CheckCircle,
  AlertCircle,
  Shield,
  Building2,
  FileCheck,
  Clock,
  Plus,
  Minus,
  Eye,
  Download,
  Save,
  Send,
  Brain,
  Mic,
  MicOff,
  Sparkles,
  Zap,
  Users,
  BarChart3,
  Search,
  Settings,
  HelpCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { cn, speakText } from "@/lib/utils";
import { DocumentUploadZone, MultiCategoryUploadZone } from "@/components/DocumentUploadZone";
import { RoleGate } from "@/components/WorkspaceSidebar";
import EnhancedVoiceCopilot from "@/components/EnhancedVoiceCopilot";

const DOCUMENT_CATEGORIES = [
  {
    id: "entity",
    title: "Entity & Legal Registration",
    icon: Building2,
    docs: [
      "Certificate of Incorporation (Pvt. Ltd. / Ltd.) / Partnership Deed / LLP Agreement / Proprietorship Proof",
      "Entity PAN Card (and/or authorized signatory PAN)",
      "Active GST Registration Certificate (GSTIN)",
      "Board Resolution / Power of Attorney / Authorization Letter",
      "Contractor Enlistment / Registration (PWD, CPWD, Electrical, Municipal)",
    ],
  },
  {
    id: "financial",
    title: "Financial & Eligibility",
    icon: Shield,
    docs: [
      "Audited Balance Sheets / P&L for recent FYs or CA Certificate (with UDIN)",
      "Cancelled Cheque / Bank Mandate for payments",
      "Bank Solvency Certificate (if required)",
      "ITR Acknowledgments / Tax Assessment details",
      "EMD / Bid Security: Payment proof / Bank Guarantee / Bid Securing Declaration",
      "Tender Document Fee payment proof",
    ],
  },
  {
    id: "technical",
    title: "Past Experience & Technical Bid",
    icon: FileCheck,
    docs: [
      "Work / Purchase Orders & Completion Certificates for similar works",
      "Technical Compliance Sheets / Datasheets / Drawings / Test Reports",
      "Quality / Product Certifications (ISO, BIS, sector-specific)",
      "Manufacturer's Authorization Form (MAF) if quoting other's products",
    ],
  },
  {
    id: "declarations",
    title: "Mandatory Undertakings & Declarations",
    icon: AlertCircle,
    docs: [
      "Non-Blacklisting / Non-Debarment Declaration",
      "Land Border / Geopolitical Undertaking",
      "Make in India (Local Content) Declaration / CA Certificate",
      "Integrity Pact (if tender value crosses threshold)",
      "MSME / Startup Certificates (Udyam / DPIIT) for exemptions",
    ],
  },
  {
    id: "commercial",
    title: "Financial / Commercial Bid (BOQ)",
    icon: FileText,
    docs: [
      "Bill of Quantities (BOQ) / Price Bid in prescribed format",
      "Do not alter locked columns or structure",
    ],
  },
];

const TENDER_TYPES = [
  "Construction Works",
  "Road & Highway",
  "Building Construction",
  "Electrical Works",
  "Water Supply & Sanitation",
  "Irrigation & Dams",
  "Bridge & Flyover",
  "Maintenance & Repair",
  "Supply & Installation",
  "Consultancy Services",
];

const DEPARTMENTS = [
  "PWD", "CPWD", "NHAI", "Railways", "Irrigation", "Urban Development",
  "Rural Development", "Municipal Corporation", "Smart City", "Metro Rail",
];

const UPLOAD_CATEGORIES = [
  { id: "entity", title: "Entity & Legal Registration", required: true },
  { id: "financial", title: "Financial & Eligibility", required: true },
  { id: "technical", title: "Past Experience & Technical Bid", required: true },
  { id: "declarations", title: "Mandatory Undertakings & Declarations", required: true },
  { id: "commercial", title: "Commercial Bid (BOQ)", required: false },
];

export default function GovernmentPortalPage() {
  return (
    <RoleGate requiredRole="government">
      <GovernmentPortalContent />
    </RoleGate>
  );
}

function GovernmentPortalContent() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"create" | "approve" | "manage">("create");
  const [step, setStep] = useState(1);
  const [tenderData, setTenderData] = useState({
    title: "",
    description: "",
    tenderType: "",
    department: "",
    estimatedValue: "",
    emdAmount: "",
    tenderFee: "",
    startDate: "",
    endDate: "",
    openingDate: "",
    eligibilityCriteria: "",
    scopeOfWork: "",
    specialConditions: "",
    documentsRequired: [] as string[],
  });
  const [uploadedDocs, setUploadedDocs] = useState<Record<string, File[]>>({});
  const [analysisResults, setAnalysisResults] = useState<Record<string, any>>({});
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const handleInputChange = (field: string, value: any) => {
    setTenderData(prev => ({ ...prev, [field]: value }));
  };

  const handleDocUpload = (categoryId: string, files: FileList) => {
    const fileArray = Array.from(files);
    setUploadedDocs(prev => ({ ...prev, [categoryId]: [...(prev[categoryId] || []), ...fileArray] }));
  };

  const removeDoc = (categoryId: string, index: number) => {
    setUploadedDocs(prev => ({
      ...prev,
      [categoryId]: prev[categoryId]?.filter((_, i) => i !== index) || [],
    }));
  };

  const [storedTenders, setStoredTenders] = useState<any[]>([]);
  const [portalNotice, setPortalNotice] = useState<string>("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        setStoredTenders(JSON.parse(localStorage.getItem("satarka_tenders") || "[]"));
      } catch {
        setStoredTenders([]);
      }
    }
  }, []);

  const loadSampleTenderDraft = () => {
    setTenderData({
      title: "Widening & Strengthening of State Highway SH-17 (Mysuru–Nanjangud)",
      description: "4-laning with paved shoulders, storm-water drainage, and reinforced retaining structures.",
      tenderType: "Road & Highway",
      department: "PWD",
      estimatedValue: "48727000",
      emdAmount: "975000",
      tenderFee: "15000",
      startDate: "2026-12-05",
      endDate: "2026-12-28",
      openingDate: "2026-12-30",
      eligibilityCriteria: "Minimum annual turnover ₹15 Cr in last 3 FYs; valid Class-I PWD contractor registration; UDIN-verified CA certificate.",
      scopeOfWork: "Earthwork excavation, GSB, WMM, DBM, BC 50mm, NP3 pipe culverts, and road safety signage.",
      specialConditions: "Mandatory Integrity Pact and 3-way BOQ rate verification via SATARKA AI.",
      documentsRequired: ["entity", "financial", "technical", "declarations", "commercial"],
    });
    setPortalNotice("Loaded sample highway tender draft. Proceed to Step 2 to upload & analyze documents.");
  };

  const submitTender = () => {
    const tenders = JSON.parse(localStorage.getItem("satarka_tenders") || "[]");
    const newTender = {
      id: `TND-${Date.now().toString().slice(-6)}`,
      ...tenderData,
      documents: Object.fromEntries(
        Object.entries(uploadedDocs).map(([k, files]) => [k, files.map((f) => f.name)])
      ),
      analysis: analysisResults,
      status: "Published",
      createdAt: new Date().toISOString(),
      createdBy: "Government Officer",
    };
    const next = [newTender, ...tenders];
    localStorage.setItem("satarka_tenders", JSON.stringify(next));
    setStoredTenders(next);
    setPortalNotice(`Tender ${newTender.id} published and queued in Approve Bids.`);
    setActiveTab("approve");
  };

  const approveTender = (tenderId: string) => {
    const next = storedTenders.map((t: any) => (t.id === tenderId ? { ...t, status: "Approved" } : t));
    localStorage.setItem("satarka_tenders", JSON.stringify(next));
    setStoredTenders(next);
    setPortalNotice(`Tender ${tenderId} approved.`);
  };

  const rejectTender = (tenderId: string) => {
    const next = storedTenders.map((t: any) => (t.id === tenderId ? { ...t, status: "Rejected" } : t));
    localStorage.setItem("satarka_tenders", JSON.stringify(next));
    setStoredTenders(next);
    setPortalNotice(`Tender ${tenderId} rejected.`);
  };

  return (
    <div className="min-h-screen bg-background">
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {/* Page Header */}
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-600 dark:text-amber-400">
              Government of Karnataka · e-Procurement Wizard
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">Government Tender Management</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Create tenders, run real AI document fraud screening, and approve compliant bids.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={loadSampleTenderDraft}>
              <Sparkles className="mr-1.5 size-4 text-amber-500" /> Fill Sample Tender
            </Button>
            <Button variant="outline" size="sm" onClick={() => router.push("/government/analyze")}>
              <Brain className="mr-1.5 size-4" /> Open AI Fraud Engine
            </Button>
          </div>
        </div>

        {portalNotice && (
          <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200">
            {portalNotice}
          </div>
        )}

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3 mb-6">
            <TabsTrigger value="create">
              <Plus className="w-4 h-4 mr-2" /> Create Tender
            </TabsTrigger>
            <TabsTrigger value="approve">
              <FileCheck className="w-4 h-4 mr-2" /> Approve Bids
            </TabsTrigger>
            <TabsTrigger value="manage">
              <Eye className="w-4 h-4 mr-2" /> Manage Tenders
            </TabsTrigger>
          </TabsList>

          {/* CREATE TENDER */}
          <TabsContent value="create" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Step {step} of 3</CardTitle>
                <CardDescription>
                  {step === 1 && "Basic tender information"}
                  {step === 2 && "Eligibility & document requirements"}
                  {step === 3 && "Review and publish"}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {step === 1 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <Label>Tender Title *</Label>
                      <Input value={tenderData.title} onChange={e => handleInputChange("title", e.target.value)} placeholder="e.g., Construction of 4-lane Highway Bridge" className="mt-1" />
                    </div>
                    <div>
                      <Label>Tender Type *</Label>
                      <Select value={tenderData.tenderType} onValueChange={v => handleInputChange("tenderType", v)}>
                        <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                        <SelectContent>
                          {TENDER_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Department *</Label>
                      <Select value={tenderData.department} onValueChange={v => handleInputChange("department", v)}>
                        <SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger>
                        <SelectContent>
                          {DEPARTMENTS.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Estimated Value (₹) *</Label>
                      <Input type="number" value={tenderData.estimatedValue} onChange={e => handleInputChange("estimatedValue", e.target.value)} placeholder="e.g., 50000000" className="mt-1" />
                    </div>
                    <div>
                      <Label>EMD Amount (₹)</Label>
                      <Input type="number" value={tenderData.emdAmount} onChange={e => handleInputChange("emdAmount", e.target.value)} placeholder="e.g., 500000" className="mt-1" />
                    </div>
                    <div>
                      <Label>Tender Fee (₹)</Label>
                      <Input type="number" value={tenderData.tenderFee} onChange={e => handleInputChange("tenderFee", e.target.value)} placeholder="e.g., 10000" className="mt-1" />
                    </div>
                    <div className="md:col-span-2">
                      <Label>Start Date *</Label>
                      <Input type="date" value={tenderData.startDate} onChange={e => handleInputChange("startDate", e.target.value)} className="mt-1" />
                    </div>
                    <div className="md:col-span-2">
                      <Label>End Date (Submission Deadline) *</Label>
                      <Input type="date" value={tenderData.endDate} onChange={e => handleInputChange("endDate", e.target.value)} className="mt-1" />
                    </div>
                    <div className="md:col-span-2">
                      <Label>Bid Opening Date *</Label>
                      <Input type="date" value={tenderData.openingDate} onChange={e => handleInputChange("openingDate", e.target.value)} className="mt-1" />
                    </div>
                    <div className="md:col-span-2">
                      <Label>Description</Label>
                      <Textarea value={tenderData.description} onChange={e => handleInputChange("description", e.target.value)} rows={3} placeholder="Brief description of the work..." className="mt-1" />
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="md:col-span-2">
                        <Label>Eligibility Criteria</Label>
                        <Textarea value={tenderData.eligibilityCriteria} onChange={e => handleInputChange("eligibilityCriteria", e.target.value)} rows={4} placeholder="Minimum turnover, experience, certifications required..." className="mt-1" />
                      </div>
                      <div className="md:col-span-2">
                        <Label>Scope of Work</Label>
                        <Textarea value={tenderData.scopeOfWork} onChange={e => handleInputChange("scopeOfWork", e.target.value)} rows={4} placeholder="Detailed scope..." className="mt-1" />
                      </div>
                      <div className="md:col-span-2">
                        <Label>Special Conditions</Label>
                        <Textarea value={tenderData.specialConditions} onChange={e => handleInputChange("specialConditions", e.target.value)} rows={3} placeholder="Any special terms..." className="mt-1" />
                      </div>
                    </div>

                    <Separator />
                    <h4 className="font-semibold text-lg">Upload Bid Documents for AI Analysis</h4>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Upload documents for each category. AI will analyze for fraud, completeness, and compliance.
                    </p>
                    <MultiCategoryUploadZone
                      categories={UPLOAD_CATEGORIES}
                      onAllAnalysisComplete={(results) => setAnalysisResults(results)}
                    />
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                      <div className="lg:col-span-2 space-y-6">
                        <Card>
                          <CardHeader>
                            <CardTitle>Tender Review</CardTitle>
                            <CardDescription>Verify all details before publishing</CardDescription>
                          </CardHeader>
                          <CardContent className="space-y-4">
                            <dl className="space-y-3 text-sm">
                              <div className="flex justify-between"><dt className="text-slate-500">Title</dt><dd className="font-medium">{tenderData.title || "—"}</dd></div>
                              <div className="flex justify-between"><dt className="text-slate-500">Type</dt><dd className="font-medium">{tenderData.tenderType || "—"}</dd></div>
                              <div className="flex justify-between"><dt className="text-slate-500">Department</dt><dd className="font-medium">{tenderData.department || "—"}</dd></div>
                              <div className="flex justify-between"><dt className="text-slate-500">Est. Value</dt><dd className="font-medium">₹{Number(tenderData.estimatedValue).toLocaleString() || "—"}</dd></div>
                              <div className="flex justify-between"><dt className="text-slate-500">EMD</dt><dd className="font-medium">₹{Number(tenderData.emdAmount).toLocaleString() || "—"}</dd></div>
                              <div className="flex justify-between"><dt className="text-slate-500">Submission</dt><dd className="font-medium">{tenderData.endDate || "—"}</dd></div>
                              <div className="flex justify-between"><dt className="text-slate-500">Opening</dt><dd className="font-medium">{tenderData.openingDate || "—"}</dd></div>
                              <div className="flex justify-between"><dt className="text-slate-500">Documents Required</dt><dd className="font-medium">{tenderData.documentsRequired.length}</dd></div>
                            </dl>
                            <Separator />
                            <h4 className="font-semibold">Eligibility & Scope</h4>
                            <div className="prose prose-sm max-w-none text-slate-600 dark:text-slate-400">
                              <p><strong>Eligibility:</strong> {tenderData.eligibilityCriteria || "Not specified"}</p>
                              <p><strong>Scope:</strong> {tenderData.scopeOfWork || "Not specified"}</p>
                              <p><strong>Special Conditions:</strong> {tenderData.specialConditions || "None"}</p>
                            </div>
                          </CardContent>
                        </Card>

                        {Object.keys(analysisResults).length > 0 && (
                          <Card className="border-primary/30 bg-primary/5">
                            <CardHeader>
                              <div className="flex items-center justify-between">
                                <div>
                                  <CardTitle>AI Analysis Results</CardTitle>
                                  <CardDescription>Risk assessment across all document categories</CardDescription>
                                </div>
                                <Badge variant="default" className="bg-primary text-primary-foreground">
                                  {Object.keys(analysisResults).length} Categories Analyzed
                                </Badge>
                              </div>
                            </CardHeader>
                            <CardContent>
                              <div className="space-y-4">
                                {Object.entries(analysisResults).map(([category, results]) => {
                                  const avgRisk = results.length > 0
                                    ? Math.round(results.reduce((sum: number, r: any) => sum + (r.riskScore || 0), 0) / results.length)
                                    : 0;
                                  const riskColor = avgRisk >= 70 ? "text-red-600" : avgRisk >= 50 ? "text-orange-600" : avgRisk >= 30 ? "text-yellow-600" : "text-green-600";
                                  return (
                                    <div key={category} className="p-4 bg-white dark:bg-slate-800 rounded-lg border">
                                      <div className="flex items-center justify-between mb-2">
                                        <span className="font-medium capitalize">{category.replace("_", " ")}</span>
                                        <span className={cn("font-bold text-lg", riskColor)}>{avgRisk}/100</span>
                                      </div>
                                      <div className="flex flex-wrap gap-2">
                                        {results.slice(0, 3).map((r: any, i: number) => (
                                          <Badge key={i} variant="outline" className="text-xs">
                                            {r.fileName}: {r.riskScore}/100
                                          </Badge>
                                        ))}
                                        {results.length > 3 && (
                                          <Badge variant="secondary" className="text-xs">
                                            +{results.length - 3} more
                                          </Badge>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </CardContent>
                          </Card>
                        )}
                      </div>

                      <div className="space-y-4">
                        <EnhancedVoiceCopilot
                          initialMode="auditor"
                          tenderContext={tenderData.title ? { id: "new", title: tenderData.title } : null}
                        />

                        <Card>
                          <CardHeader>
                            <CardTitle>Publish Actions</CardTitle>
                          </CardHeader>
                          <CardContent className="space-y-2">
                            <Button variant="outline" className="w-full justify-start" onClick={() => router.push("/government/analyze")}>
                              <Brain className="w-4 h-4 mr-2" /> Configure AI Rules
                            </Button>
                            <Button variant="outline" className="w-full justify-start">
                              <Shield className="w-4 h-4 mr-2" /> Set Thresholds
                            </Button>
                            <Button variant="outline" className="w-full justify-start">
                              <FileCheck className="w-4 h-4 mr-2" /> Generate Template
                            </Button>
                            <Button onClick={submitTender} className="w-full bg-primary hover:bg-primary/90" disabled={Object.keys(analysisResults).length === 0}>
                              <Send className="w-4 h-4 mr-2" /> Publish Tender
                            </Button>
                            {Object.keys(analysisResults).length === 0 && (
                              <p className="text-xs text-amber-500 text-center">Upload & analyze documents to enable publishing</p>
                            )}
                          </CardContent>
                        </Card>
                      </div>
                    </div>
                  </div>
                )}

                {/* Navigation Buttons */}
                <div className="flex justify-between pt-4 border-t">
                  <Button variant="outline" onClick={() => setStep(Math.max(1, step - 1))} disabled={step === 1}>
                    Previous
                  </Button>
                  <div className="flex gap-3">
                    {step < 3 ? (
                      <Button onClick={() => setStep(step + 1)}>Next</Button>
                    ) : (
                      <Button onClick={submitTender} className="bg-primary hover:bg-primary/90">
                        <Send className="w-4 h-4 mr-2" /> Publish Tender
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* APPROVE BIDS */}
          <TabsContent value="approve" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Bid Evaluation & AI Fraud Analysis</CardTitle>
                <CardDescription>Review submitted bids with automated document verification</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {storedTenders.filter((t: any) => t.status === "Published").map((tender: any) => (
                    <Card key={tender.id} className="border-primary/30 bg-primary/5">
                      <CardHeader className="flex flex-row items-center justify-between">
                        <div>
                          <p className="font-semibold">{tender.title}</p>
                          <p className="text-sm text-slate-500">{tender.id} • {tender.department} • ₹{Number(tender.estimatedValue).toLocaleString()}</p>
                        </div>
                        <Badge variant="default" className="bg-blue-100 text-blue-800">Published</Badge>
                      </CardHeader>
                      <CardContent>
                        <div className="flex flex-wrap gap-2">
                          <Button variant="outline" size="sm" onClick={() => router.push(`/government/analyze?tender=${tender.id}`)}>
                            <Brain className="w-4 h-4 mr-1" /> AI Analyze Bids
                          </Button>
                          <Button variant="outline" size="sm">
                            <FileCheck className="w-4 h-4 mr-1" /> View Submissions
                          </Button>
                          <Button variant="outline" size="sm">
                            <Download className="w-4 h-4 mr-1" /> Download Comparative
                          </Button>
                          <Button variant="default" size="sm" onClick={() => approveTender(tender.id)}>
                            <CheckCircle className="w-4 h-4 mr-1" /> Approve
                          </Button>
                          <Button variant="destructive" size="sm" onClick={() => rejectTender(tender.id)}>
                            <AlertCircle className="w-4 h-4 mr-1" /> Reject
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                  {storedTenders.filter((t: any) => t.status === "Published").length === 0 && (
                    <div className="text-center py-12 text-slate-500">
                      <FileText className="w-12 h-12 mx-auto mb-4 opacity-30" />
                      <p>No published tenders awaiting approval.</p>
                      <p className="text-sm mt-1">Create a tender in the "Create Tender" tab.</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* MANAGE TENDERS */}
          <TabsContent value="manage" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>All Tenders</CardTitle>
                <CardDescription>View and manage all tenders across statuses</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {storedTenders.map((tender: any) => (
                    <Card key={tender.id}>
                      <CardContent className="py-4">
                        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-3">
                              <h4 className="font-semibold">{tender.title}</h4>
                              <Badge variant={
                                tender.status === "Approved" ? "default" :
                                tender.status === "Rejected" ? "destructive" :
                                "secondary"
                              }>{tender.status}</Badge>
                              <Badge variant="outline">{tender.id}</Badge>
                            </div>
                            <p className="text-sm text-slate-500 mt-1">{tender.department} • ₹{Number(tender.estimatedValue).toLocaleString()} • {new Date(tender.createdAt).toLocaleDateString()}</p>
                          </div>
                          <div className="flex gap-2">
                            <Button variant="outline" size="sm" onClick={() => router.push(`/government/analyze?tender=${tender.id}`)}>
                              <Brain className="w-4 h-4 mr-1" /> Analyze
                            </Button>
                            <Button variant="outline" size="sm">
                              <Eye className="w-4 h-4 mr-1" /> View
                            </Button>
                            <Button variant="outline" size="sm">
                              <Download className="w-4 h-4 mr-1" /> Export
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                  {storedTenders.length === 0 && (
                    <div className="text-center py-12 text-slate-500">
                      <FileText className="w-12 h-12 mx-auto mb-4 opacity-30" />
                      <p>No tenders created yet.</p>
                      <p className="text-sm mt-1">Start by creating a new tender.</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}