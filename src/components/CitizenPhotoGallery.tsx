"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  MapPin,
  MessageSquare,
  Plus,
  Send,
  Star,
  ThumbsUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { readCitizenReports, writeCitizenReports } from "@/lib/citizen-reports";
import { cn } from "@/lib/utils";

export type SitePhotoKind = "completed" | "damage";

export interface CitizenComment {
  id: string;
  author: string;
  date: string;
  text: string;
  rating?: number;
}

export interface SitePhotoReview {
  id: string;
  kind: SitePhotoKind;
  title: string;
  project: string;
  tenderId: string;
  location: string;
  date: string;
  imageUrl: string;
  summary: string;
  confirmations: number;
  severity?: "High Damage" | "Safety Hazard" | "Moderate";
  rating?: number;
  comments: CitizenComment[];
}

const PHOTO_STORAGE_KEY = "satarka_citizen_photo_reviews_v1";

const DEFAULT_SITE_PHOTOS: SitePhotoReview[] = [
  {
    id: "photo-completed-1",
    kind: "completed",
    title: "Completed Flyover Deck & Lane Markings",
    project: "Ring Road Flyover – Phase 3",
    tenderId: "POW-2025-0002",
    location: "Outer Ring Road, Ward 14, Bengaluru",
    date: "02 Dec 2026",
    imageUrl: "/images/citizen/completed-flyover.jpg",
    summary: "Smooth asphalt wearing coat, galvanized crash barriers, LED street poles, and reflective lane striping completed on east ramp.",
    confirmations: 34,
    rating: 5,
    comments: [
      {
        id: "c-101",
        author: "Ramesh K. (Ward 14 resident)",
        date: "03 Dec 2026",
        rating: 5,
        text: "Drove on this stretch this morning — surface is very smooth and streetlights are working properly.",
      },
      {
        id: "c-102",
        author: "Meena S. (Daily commuter)",
        date: "02 Dec 2026",
        rating: 4,
        text: "Traffic bottleneck has cleared completely. Only the north service-road sign needs slightly larger text.",
      },
    ],
  },
  {
    id: "photo-completed-2",
    kind: "completed",
    title: "Repaired Bridge Deck & Safety Kerbs",
    project: "NH-27 Bridge Repair",
    tenderId: "TRA-2025-0003",
    location: "NH-27 Eastbound Span, Hubballi",
    date: "01 Dec 2026",
    imageUrl: "/images/citizen/completed-bridge.jpg",
    summary: "Expansion joints sealed, fresh kerbs painted, and reflective chevrons installed after load inspection.",
    confirmations: 21,
    rating: 4,
    comments: [
      {
        id: "c-103",
        author: "Suresh P. (Transporter)",
        date: "02 Dec 2026",
        rating: 4,
        text: "The old vibration bump at span 2 is gone. Heavy vehicles are crossing smoothly now.",
      },
    ],
  },
  {
    id: "photo-damage-1",
    kind: "damage",
    title: "Deep Potholes & Waterlogging After Resurfacing",
    project: "Western Bypass Resurfacing",
    tenderId: "EDU-2023-0009",
    location: "Western Bypass km 3.8, Mysuru",
    date: "03 Dec 2026",
    imageUrl: "/images/citizen/damage-potholes.jpg",
    summary: "Bitumen aggregate stripped within 3 weeks of billing, leaving 4 deep water-filled potholes along the left lane.",
    confirmations: 47,
    severity: "Safety Hazard",
    comments: [
      {
        id: "c-201",
        author: "Anand G. (Sector 9 resident)",
        date: "03 Dec 2026",
        text: "Two two-wheelers skidded here last night because rainwater hides the depth of the pothole. Urgent repair needed!",
      },
      {
        id: "c-202",
        author: "Kavitha R. (Civic volunteer)",
        date: "03 Dec 2026",
        text: "Contractor claimed full DBM 75mm thickness in bills, but gravel is already crumbling. Vigilance core-testing requested.",
      },
    ],
  },
  {
    id: "photo-damage-2",
    kind: "damage",
    title: "Cracked Drainage Culvert & Eroded Shoulder",
    project: "Western Bypass Resurfacing",
    tenderId: "EDU-2023-0009",
    location: "Culvert No. 12, Sector 9 Junction",
    date: "02 Dec 2026",
    imageUrl: "/images/citizen/damage-culvert.jpg",
    summary: "Side drain concrete wall fractured and road shoulder washed out due to missing sub-grade compaction.",
    confirmations: 29,
    severity: "High Damage",
    comments: [
      {
        id: "c-203",
        author: "Prakash N. (Ward committee)",
        date: "03 Dec 2026",
        text: "If not fixed before next rain, the entire left shoulder will cave in near the bus stop.",
      },
    ],
  },
];

function loadCustomPhotos(): SitePhotoReview[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PHOTO_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SitePhotoReview[]) : [];
  } catch {
    return [];
  }
}

export function CitizenPhotoGallery() {
  const [customPhotos, setCustomPhotos] = useState<SitePhotoReview[]>(loadCustomPhotos);
  const [extraComments, setExtraComments] = useState<Record<string, CitizenComment[]>>({});
  const [upvotedIds, setUpvotedIds] = useState<Record<string, boolean>>({});
  const [filterKind, setFilterKind] = useState<"all" | SitePhotoKind>("all");
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [authorDrafts, setAuthorDrafts] = useState<Record<string, string>>({});

  // Upload form state
  const [showUpload, setShowUpload] = useState(false);
  const [newKind, setNewKind] = useState<SitePhotoKind>("damage");
  const [newTitle, setNewTitle] = useState("");
  const [newProject, setNewProject] = useState("Western Bypass Resurfacing");
  const [newLocation, setNewLocation] = useState("");
  const [newSummary, setNewSummary] = useState("");
  const [newImageData, setNewImageData] = useState("");
  const [newRating, setNewRating] = useState("5");
  const [uploadNotice, setUploadNotice] = useState("");

  const seqRef = useRef(1);
  const nextId = (prefix: string) => `${prefix}-${seqRef.current++}`;

  const allItems = [...customPhotos, ...DEFAULT_SITE_PHOTOS];
  const visibleItems = allItems.filter((item) =>
    filterKind === "all" ? true : item.kind === filterKind
  );

  const completedCount = allItems.filter((i) => i.kind === "completed").length;
  const damageCount = allItems.filter((i) => i.kind === "damage").length;

  const handlePhotoFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setNewImageData(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitPhoto = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newSummary.trim()) return;

    const fallbackImg =
      newKind === "completed"
        ? "/images/citizen/completed-flyover.jpg"
        : "/images/citizen/damage-potholes.jpg";

    const tenderId =
      newProject.includes("Ring Road")
        ? "POW-2025-0002"
        : newProject.includes("NH-27")
        ? "TRA-2025-0003"
        : "EDU-2023-0009";

    const entry: SitePhotoReview = {
      id: nextId("photo-user"),
      kind: newKind,
      title: newTitle.trim(),
      project: newProject,
      tenderId,
      location: newLocation.trim() || "Bengaluru Site Location",
      date: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
      imageUrl: newImageData || fallbackImg,
      summary: newSummary.trim(),
      confirmations: 1,
      severity: newKind === "damage" ? "High Damage" : undefined,
      rating: newKind === "completed" ? Number(newRating) : undefined,
      comments: [],
    };

    const nextCustom = [entry, ...customPhotos];
    setCustomPhotos(nextCustom);
    try {
      localStorage.setItem(PHOTO_STORAGE_KEY, JSON.stringify(nextCustom));
      if (newKind === "damage") {
        const existing = readCitizenReports();
        writeCitizenReports([
          {
            id: nextId("CIT"),
            tenderId,
            date: new Date().toISOString().split("T")[0],
            issueType: "quality",
            title: entry.title,
            description: entry.summary,
            location: entry.location,
            language: "en",
            mediaUrls: newImageData ? [newImageData] : [],
            isClustered: false,
            clusterSize: 1,
            status: "submitted",
            verificationStatus: "pending",
          },
          ...existing,
        ]);
      }
    } catch {
      // ignore storage quota errors
    }

    setNewTitle("");
    setNewLocation("");
    setNewSummary("");
    setNewImageData("");
    setShowUpload(false);
    setUploadNotice(
      newKind === "completed"
        ? "Your completed-work photo and review have been published."
        : "Your damage photo and complaint have been published & sent for inspection."
    );
  };

  const handleAddComment = (item: SitePhotoReview, e: React.FormEvent) => {
    e.preventDefault();
    const text = (commentDrafts[item.id] || "").trim();
    if (!text) return;

    const newComment: CitizenComment = {
      id: nextId("comment"),
      author: (authorDrafts[item.id] || "").trim() || "Local resident",
      date: "Today",
      text,
    };

    if (item.id.startsWith("photo-user")) {
      const nextCustom = customPhotos.map((p) =>
        p.id === item.id ? { ...p, comments: [newComment, ...p.comments] } : p
      );
      setCustomPhotos(nextCustom);
      try {
        localStorage.setItem(PHOTO_STORAGE_KEY, JSON.stringify(nextCustom));
      } catch {
        // ignore
      }
    } else {
      setExtraComments((prev) => ({
        ...prev,
        [item.id]: [newComment, ...(prev[item.id] || [])],
      }));
    }

    setCommentDrafts((prev) => ({ ...prev, [item.id]: "" }));
  };

  return (
    <section className="space-y-5">
      {/* Header + Filter Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight">
            Citizen Public Reviews &amp; Damage Research
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Inspect real site photos of completed public works and reported potholes or structural damages, plus resident comments.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => setShowUpload((v) => !v)}
          className="gap-1.5 bg-[#0f2922] text-white hover:bg-[#173d33]"
        >
          <Plus className="size-4" />
          {showUpload ? "Close Photo Form" : "Add Photo & Review"}
        </Button>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setFilterKind("all")}
          className={cn(
            "rounded-full border px-4 py-1.5 text-sm font-medium transition",
            filterKind === "all"
              ? "border-[#0f2922] bg-[#0f2922] text-white"
              : "bg-card text-foreground hover:bg-muted"
          )}
        >
          All Site Photos ({allItems.length})
        </button>
        <button
          type="button"
          onClick={() => setFilterKind("completed")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-medium transition",
            filterKind === "completed"
              ? "border-[#15803d] bg-[#15803d] text-white"
              : "bg-card text-foreground hover:bg-muted"
          )}
        >
          <CheckCircle2 className="size-4 text-emerald-500" />
          Completed Work ({completedCount})
        </button>
        <button
          type="button"
          onClick={() => setFilterKind("damage")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-medium transition",
            filterKind === "damage"
              ? "border-[#c53030] bg-[#c53030] text-white"
              : "bg-card text-foreground hover:bg-muted"
          )}
        >
          <AlertTriangle className="size-4 text-rose-500" />
          Damages &amp; Potholes ({damageCount})
        </button>
      </div>

      {uploadNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
          {uploadNotice}
        </div>
      )}

      {/* Upload Photo & Review Form */}
      {showUpload && (
        <Card className="border-primary/30">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Camera className="size-4 text-primary" />
              Post Site Photo &amp; Citizen Review
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmitPhoto} className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Report Type</label>
                <Select value={newKind} onValueChange={(v) => v && setNewKind(v as SitePhotoKind)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="damage">Damage / Pothole Report</SelectItem>
                    <SelectItem value="completed">Completed Work Review</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Project</label>
                <Select value={newProject} onValueChange={(v) => v && setNewProject(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Ring Road Flyover – Phase 3">Ring Road Flyover – Phase 3</SelectItem>
                    <SelectItem value="NH-27 Bridge Repair">NH-27 Bridge Repair</SelectItem>
                    <SelectItem value="Western Bypass Resurfacing">Western Bypass Resurfacing</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Headline *</label>
                <Input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={newKind === "damage" ? "e.g., Pothole near main bus stop" : "e.g., Newly paved service road"}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Location / Ward</label>
                <Input
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  placeholder="e.g., Ward 14, Near North Gate"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Upload Site Photo (JPG/PNG)</label>
                <Input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handlePhotoFile(e.target.files?.[0])}
                  className="cursor-pointer"
                />
              </div>
              {newKind === "completed" && (
                <div>
                  <label className="mb-1 block text-xs font-medium">Quality Rating</label>
                  <Select value={newRating} onValueChange={(v) => v && setNewRating(v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="5">5 ★ — Excellent work</SelectItem>
                      <SelectItem value="4">4 ★ — Good</SelectItem>
                      <SelectItem value="3">3 ★ — Average</SelectItem>
                      <SelectItem value="2">2 ★ — Poor finish</SelectItem>
                      <SelectItem value="1">1 ★ — Unacceptable</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium">Your Review / Observation *</label>
                <Textarea
                  rows={3}
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  placeholder="Describe the quality of completed work or the damage/pothole..."
                  required
                />
              </div>
              <div className="flex gap-2 sm:col-span-2">
                <Button type="submit" className="bg-[#0f2922] text-white hover:bg-[#173d33]">
                  Publish Photo &amp; Review
                </Button>
                <Button type="button" variant="outline" onClick={() => setShowUpload(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Photo Cards Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {visibleItems.map((item) => {
          const allComments = [...(extraComments[item.id] || []), ...item.comments];
          const confirmed = Boolean(upvotedIds[item.id]);
          const count = item.confirmations + (confirmed ? 1 : 0);

          return (
            <Card key={item.id} className="flex flex-col overflow-hidden">
              {/* Site Photo */}
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-900">
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="h-full w-full object-cover"
                />
                <div className="absolute left-3 top-3 flex flex-wrap gap-2">
                  {item.kind === "completed" ? (
                    <Badge className="bg-[#15803d] text-white shadow">
                      <CheckCircle2 className="mr-1 size-3.5" />
                      Completed Work
                    </Badge>
                  ) : (
                    <Badge className="bg-[#c53030] text-white shadow">
                      <AlertTriangle className="mr-1 size-3.5" />
                      {item.severity || "Damage / Pothole"}
                    </Badge>
                  )}
                </div>
                {item.rating && (
                  <div className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-slate-950/80 px-2.5 py-1 text-xs font-semibold text-amber-300 backdrop-blur">
                    <Star className="size-3.5 fill-amber-300 text-amber-300" />
                    {item.rating}.0 / 5
                  </div>
                )}
              </div>

              <CardContent className="flex flex-1 flex-col justify-between space-y-4 p-5">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-primary">{item.project}</p>
                      <h3 className="text-lg font-bold leading-snug">{item.title}</h3>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={confirmed ? "default" : "outline"}
                      onClick={() =>
                        setUpvotedIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                      }
                      className={cn(
                        "h-8 gap-1.5 text-xs",
                        confirmed && "bg-[#0f2922] text-white hover:bg-[#173d33]"
                      )}
                    >
                      <ThumbsUp className="size-3.5" />
                      {confirmed ? "Confirmed" : "Confirm"} ({count})
                    </Button>
                  </div>

                  <p className="text-sm text-muted-foreground leading-relaxed">{item.summary}</p>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground pt-1">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3.5" /> {item.location}
                    </span>
                    <span>· {item.date}</span>
                  </div>
                </div>

                {/* People's Comments Section */}
                <div className="space-y-3 border-t pt-3">
                  <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    <MessageSquare className="size-3.5" />
                    People&apos;s Reviews &amp; Comments ({allComments.length})
                  </p>

                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {allComments.map((c) => (
                      <div key={c.id} className="rounded-lg bg-muted/50 px-3 py-2 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-foreground">{c.author}</span>
                          <span className="text-[11px] text-muted-foreground">{c.date}</span>
                        </div>
                        <p className="text-foreground leading-relaxed">{c.text}</p>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={(e) => handleAddComment(item, e)} className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      value={authorDrafts[item.id] || ""}
                      onChange={(e) =>
                        setAuthorDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder="Your name / ward"
                      className="h-8 text-xs sm:w-36"
                    />
                    <Input
                      value={commentDrafts[item.id] || ""}
                      onChange={(e) =>
                        setCommentDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder={
                        item.kind === "completed"
                          ? "Share your review of this work..."
                          : "Comment on this pothole / damage..."
                      }
                      className="h-8 flex-1 text-xs"
                    />
                    <Button type="submit" size="sm" className="h-8 gap-1 bg-[#0f2922] text-white hover:bg-[#173d33]">
                      <Send className="size-3" /> Post
                    </Button>
                  </form>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
