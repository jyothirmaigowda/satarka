"use client";

import { useRef, useState } from "react";
import { CheckCircle2, Plus, Send } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { readCitizenReports, writeCitizenReports } from "@/lib/citizen-reports";
import { cn } from "@/lib/utils";

interface WeeklyPoint {
  week: string;
  planned: number;
  actual: number;
}

interface DailyUpdateItem {
  id: string;
  dateLabel: string;
  contractor: string;
  status: "Verified by inspector" | "Pending inspection";
  text: string;
}

interface SiteCitizenItem {
  id: string;
  reporter: string;
  status: "Open" | "Verified";
  text: string;
}

interface TrackedProject {
  id: string;
  tenderId: string;
  name: string;
  contractor: string;
  valueCrore: number;
  completedPct: number;
  plannedPct: number;
  statusBadge: string;
  statusTone: "ahead" | "on-track" | "delayed";
  series: WeeklyPoint[];
  dailyUpdates: DailyUpdateItem[];
  citizenItems: SiteCitizenItem[];
}

const INITIAL_PROJECTS: TrackedProject[] = [
  {
    id: "proj-ring-road",
    tenderId: "POW-2025-0002",
    name: "Ring Road Flyover – Phase 3",
    contractor: "Bharat Constructions",
    valueCrore: 53.4,
    completedPct: 64,
    plannedPct: 60,
    statusBadge: "Ahead of plan",
    statusTone: "ahead",
    series: [
      { week: "W1", planned: 6, actual: 6 },
      { week: "W2", planned: 15, actual: 15 },
      { week: "W3", planned: 27, actual: 27 },
      { week: "W4", planned: 40, actual: 43 },
      { week: "W5", planned: 52, actual: 55 },
      { week: "W6", planned: 60, actual: 64 },
    ],
    dailyUpdates: [
      {
        id: "du-1",
        dateLabel: "03 Dec 2026",
        contractor: "Bharat Constructions",
        status: "Verified by inspector",
        text: "Pier P7 and P8 concrete cured. 42 workers on site. No safety incidents.",
      },
      {
        id: "du-2",
        dateLabel: "02 Dec 2026",
        contractor: "Bharat Constructions",
        status: "Verified by inspector",
        text: "Girder erection started on span 4. Night diversion in place.",
      },
    ],
    citizenItems: [
      {
        id: "cr-1",
        reporter: "Ward 14 resident",
        status: "Open",
        text: "Diversion board at the north junction is missing.",
      },
    ],
  },
  {
    id: "proj-nh27",
    tenderId: "TRA-2025-0003",
    name: "NH-27 Bridge Repair",
    contractor: "Konark Builders",
    valueCrore: 49.8,
    completedPct: 48,
    plannedPct: 52,
    statusBadge: "Minor lag (-4%)",
    statusTone: "on-track",
    series: [
      { week: "W1", planned: 8, actual: 7 },
      { week: "W2", planned: 17, actual: 16 },
      { week: "W3", planned: 26, actual: 24 },
      { week: "W4", planned: 35, actual: 32 },
      { week: "W5", planned: 44, actual: 41 },
      { week: "W6", planned: 52, actual: 48 },
    ],
    dailyUpdates: [
      {
        id: "du-3",
        dateLabel: "03 Dec 2026",
        contractor: "Konark Builders",
        status: "Verified by inspector",
        text: "Expansion joint replacement completed on eastbound lane. Load testing scheduled Friday.",
      },
      {
        id: "du-4",
        dateLabel: "01 Dec 2026",
        contractor: "Konark Builders",
        status: "Verified by inspector",
        text: "Epoxy grouting of deck cracks finished across pier caps 2 and 3.",
      },
    ],
    citizenItems: [
      {
        id: "cr-2",
        reporter: "Commuter association",
        status: "Verified",
        text: "Temporary pedestrian walkway railing repaired near toll plaza.",
      },
    ],
  },
  {
    id: "proj-western-bypass",
    tenderId: "EDU-2023-0009",
    name: "Western Bypass Resurfacing",
    contractor: "Apex Infra Pvt Ltd",
    valueCrore: 38.5,
    completedPct: 31,
    plannedPct: 55,
    statusBadge: "Behind schedule",
    statusTone: "delayed",
    series: [
      { week: "W1", planned: 8, actual: 6 },
      { week: "W2", planned: 16, actual: 11 },
      { week: "W3", planned: 25, actual: 16 },
      { week: "W4", planned: 35, actual: 21 },
      { week: "W5", planned: 45, actual: 26 },
      { week: "W6", planned: 55, actual: 31 },
    ],
    dailyUpdates: [
      {
        id: "du-5",
        dateLabel: "03 Dec 2026",
        contractor: "Apex Infra Pvt Ltd",
        status: "Pending inspection",
        text: "Bitumen batching plant maintenance paused laying for 6 hours; 18 workers deployed for shoulder dressing.",
      },
      {
        id: "du-6",
        dateLabel: "30 Nov 2026",
        contractor: "Apex Infra Pvt Ltd",
        status: "Verified by inspector",
        text: "DBM 75mm tack coat laid on km 4.2 to km 5.0 stretch.",
      },
    ],
    citizenItems: [
      {
        id: "cr-3",
        reporter: "Sector 9 resident",
        status: "Open",
        text: "Surface aggregate peeling near km 3.8 drainage culvert; waterlogging observed.",
      },
    ],
  },
];

const UPDATES_STORAGE_KEY = "satarka_project_daily_updates_v1";
const SITE_REPORTS_STORAGE_KEY = "satarka_project_site_reports_v1";

function loadStoredMap<T>(key: string): Record<string, T[]> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Record<string, T[]>) : {};
  } catch {
    return {};
  }
}

export function ProjectProgressTracker({
  allowContractorUpdate = true,
}: {
  allowContractorUpdate?: boolean;
}) {
  const [selectedProjectId, setSelectedProjectId] = useState(INITIAL_PROJECTS[0].id);
  const [storedUpdates, setStoredUpdates] = useState<Record<string, DailyUpdateItem[]>>(() =>
    loadStoredMap<DailyUpdateItem>(UPDATES_STORAGE_KEY)
  );
  const [storedSiteReports, setStoredSiteReports] = useState<Record<string, SiteCitizenItem[]>>(() =>
    loadStoredMap<SiteCitizenItem>(SITE_REPORTS_STORAGE_KEY)
  );

  // Citizen report composer state
  const [citizenText, setCitizenText] = useState("");
  const [citizenWard, setCitizenWard] = useState("");
  const [citizenNotice, setCitizenNotice] = useState("");

  // Contractor daily update composer state
  const [showUpdateForm, setShowUpdateForm] = useState(false);
  const [updateText, setUpdateText] = useState("");
  const seqRef = useRef(1);
  const nextId = (prefix: string) => `${prefix}-${seqRef.current++}`;

  const project =
    INITIAL_PROJECTS.find((p) => p.id === selectedProjectId) ?? INITIAL_PROJECTS[0];

  const mergedUpdates = [
    ...(storedUpdates[project.id] || []),
    ...project.dailyUpdates,
  ];
  const mergedCitizenItems = [
    ...(storedSiteReports[project.id] || []),
    ...project.citizenItems,
  ];

  const handleSendCitizenReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!citizenText.trim()) return;

    const newItem: SiteCitizenItem = {
      id: nextId("cr"),
      reporter: citizenWard.trim() || "Local resident",
      status: "Open",
      text: citizenText.trim(),
    };

    const nextMap = {
      ...storedSiteReports,
      [project.id]: [newItem, ...(storedSiteReports[project.id] || [])],
    };
    setStoredSiteReports(nextMap);
    try {
      localStorage.setItem(SITE_REPORTS_STORAGE_KEY, JSON.stringify(nextMap));
      const existingGlobal = readCitizenReports();
      writeCitizenReports([
        {
          id: nextId("CIT"),
          tenderId: project.tenderId,
          date: new Date().toISOString().split("T")[0],
          issueType: "quality",
          title: `${project.name} site observation`,
          description: citizenText.trim(),
          location: citizenWard.trim() || project.name,
          language: "en",
          mediaUrls: [],
          isClustered: false,
          clusterSize: 1,
          status: "submitted",
          verificationStatus: "pending",
        },
        ...existingGlobal,
      ]);
    } catch {
      // ignore storage quota errors
    }

    setCitizenText("");
    setCitizenWard("");
    setCitizenNotice("Report recorded and routed to People's Reviews for verification.");
  };

  const handlePostDailyUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!updateText.trim()) return;

    const todayLabel = new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    const newUpdate: DailyUpdateItem = {
      id: nextId("du"),
      dateLabel: todayLabel,
      contractor: project.contractor,
      status: "Pending inspection",
      text: updateText.trim(),
    };

    const nextMap = {
      ...storedUpdates,
      [project.id]: [newUpdate, ...(storedUpdates[project.id] || [])],
    };
    setStoredUpdates(nextMap);
    try {
      localStorage.setItem(UPDATES_STORAGE_KEY, JSON.stringify(nextMap));
    } catch {
      // ignore
    }

    setUpdateText("");
    setShowUpdateForm(false);
  };

  const statusPillClass =
    project.statusTone === "ahead"
      ? "bg-[#15803d] text-white"
      : project.statusTone === "on-track"
      ? "bg-amber-500 text-slate-950"
      : "bg-[#c53030] text-white";

  const yMax = Math.max(80, ...project.series.map((s) => Math.max(s.planned, s.actual)));

  return (
    <section className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Contractors post a daily update. Citizens can confirm or report what they see.
      </p>

      {/* Project Selector Pills */}
      <div className="flex flex-wrap gap-2">
        {INITIAL_PROJECTS.map((item) => {
          const active = item.id === project.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSelectedProjectId(item.id);
                setCitizenNotice("");
              }}
              className={cn(
                "rounded-full border px-4 py-2 text-sm font-medium transition",
                active
                  ? "border-[#0f2922] bg-[#0f2922] text-white shadow-sm dark:border-emerald-400 dark:bg-emerald-500 dark:text-slate-950"
                  : "border-border bg-card text-foreground hover:bg-muted"
              )}
            >
              {item.name}
            </button>
          );
        })}
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        {/* Left Column: Progress Chart Card + Daily Updates Card */}
        <div className="space-y-5">
          <Card>
            <CardContent className="space-y-5 p-6">
              {/* Header */}
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight leading-snug text-foreground">
                    {project.name}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {project.contractor} · ₹{project.valueCrore} crore
                  </p>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-3.5 py-1.5 text-center text-xs font-semibold leading-tight",
                    statusPillClass
                  )}
                >
                  {project.statusBadge}
                </span>
              </div>

              {/* Completed vs Planned Bar with Planned Tick */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-foreground">
                    Completed {project.completedPct}%
                  </span>
                  <span className="text-muted-foreground">
                    Planned {project.plannedPct}%
                  </span>
                </div>
                <div className="relative pb-2.5">
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-500",
                        project.statusTone === "delayed" ? "bg-[#c53030]" : "bg-[#15803d]"
                      )}
                      style={{ width: `${project.completedPct}%` }}
                    />
                  </div>
                  <span
                    aria-hidden="true"
                    className="absolute top-2.5 h-3 w-0.5 bg-foreground"
                    style={{ left: `${project.plannedPct}%` }}
                    title={`Planned milestone: ${project.plannedPct}%`}
                  />
                </div>
              </div>

              {/* Planned vs Actual Line Chart */}
              <div className="space-y-2">
                <div className="h-[205px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={project.series} margin={{ top: 10, right: 14, left: -18, bottom: 2 }}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.4} />
                      <XAxis dataKey="week" tick={{ fontSize: 12 }} />
                      <YAxis domain={[0, yMax]} ticks={[0, 20, 40, 60, 80]} tick={{ fontSize: 12 }} />
                      <Tooltip
                        formatter={(value, name) => [`${value}%`, String(name)]}
                      />
                      <Line
                        type="monotone"
                        dataKey="planned"
                        name="Planned"
                        stroke="#94a3b8"
                        strokeWidth={2}
                        strokeDasharray="5 5"
                        dot={{ r: 3.5, fill: "#ffffff", stroke: "#64748b", strokeWidth: 2 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="actual"
                        name="Actual"
                        stroke="#0f2922"
                        strokeWidth={2.5}
                        dot={{ r: 4, fill: "#ffffff", stroke: "#0f2922", strokeWidth: 2.5 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                {/* Custom Legend matching screenshot */}
                <div className="flex items-center justify-center gap-6 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-slate-500">
                    <span className="inline-flex items-center">
                      <span className="h-0.5 w-2 bg-slate-400" />
                      <span className="size-2 rounded-full border-2 border-slate-500 bg-white" />
                      <span className="h-0.5 w-2 bg-slate-400" />
                    </span>
                    Planned
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#0f2922] dark:text-emerald-300">
                    <span className="inline-flex items-center">
                      <span className="h-0.5 w-2 bg-[#0f2922] dark:bg-emerald-400" />
                      <span className="size-2 rounded-full border-2 border-[#0f2922] bg-white dark:border-emerald-400" />
                      <span className="h-0.5 w-2 bg-[#0f2922] dark:bg-emerald-400" />
                    </span>
                    Actual
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Daily Updates Card */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between border-b pb-3">
              <CardTitle className="text-base font-semibold">Daily updates</CardTitle>
              {allowContractorUpdate && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1 text-xs"
                  onClick={() => setShowUpdateForm((v) => !v)}
                >
                  <Plus className="size-3.5" />
                  Post update
                </Button>
              )}
            </CardHeader>
            <CardContent className="divide-y p-0">
              {showUpdateForm && (
                <form onSubmit={handlePostDailyUpdate} className="space-y-2.5 bg-muted/30 p-4">
                  <Textarea
                    rows={2}
                    value={updateText}
                    onChange={(e) => setUpdateText(e.target.value)}
                    placeholder="Post daily progress (e.g., Span 5 concreting completed; 38 workers on site)..."
                    className="bg-background text-sm"
                  />
                  <div className="flex justify-end gap-2">
                    <Button type="button" size="sm" variant="ghost" onClick={() => setShowUpdateForm(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" className="bg-[#0f2922] text-white hover:bg-[#173d33]">
                      Publish update
                    </Button>
                  </div>
                </form>
              )}

              {mergedUpdates.map((upd) => (
                <div key={upd.id} className="space-y-1.5 px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-muted-foreground">
                      {upd.dateLabel} · {upd.contractor}
                    </span>
                    <span
                      className={cn(
                        "font-medium",
                        upd.status === "Verified by inspector"
                          ? "text-[#15803d] dark:text-emerald-400"
                          : "text-amber-600 dark:text-amber-400"
                      )}
                    >
                      {upd.status}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-foreground">{upd.text}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Citizen Reports Card */}
        <Card>
          <CardHeader className="border-b pb-3">
            <CardTitle className="text-base font-semibold">Citizen reports</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-5">
            <div className="divide-y">
              {mergedCitizenItems.map((item) => (
                <div key={item.id} className="space-y-1 py-3 first:pt-0">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-muted-foreground">{item.reporter}</span>
                    <span
                      className={cn(
                        "font-semibold",
                        item.status === "Open"
                          ? "text-[#d97706] dark:text-amber-400"
                          : "text-[#15803d] dark:text-emerald-400"
                      )}
                    >
                      {item.status}
                    </span>
                  </div>
                  <p className="text-sm text-foreground">{item.text}</p>
                </div>
              ))}
            </div>

            <form onSubmit={handleSendCitizenReport} className="space-y-3 pt-1">
              <Input
                value={citizenWard}
                onChange={(e) => setCitizenWard(e.target.value)}
                placeholder="Your ward / area (optional, e.g., Ward 14 resident)"
                className="text-xs"
              />
              <Textarea
                rows={4}
                value={citizenText}
                onChange={(e) => setCitizenText(e.target.value)}
                placeholder="Describe what you see near the site"
                className="resize-y text-sm"
                required
              />
              <Button
                type="submit"
                className="h-11 w-full bg-[#0f2922] text-sm font-semibold text-white hover:bg-[#173d33]"
              >
                <Send className="mr-2 size-4" />
                Send report
              </Button>
            </form>

            {citizenNotice && (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-200">
                <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                <span>{citizenNotice}</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
