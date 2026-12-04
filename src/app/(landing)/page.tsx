"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  Brain,
  CheckCircle2,
  FileSearch,
  FileText,
  IndianRupee,
  Landmark,
  MapPin,
  Mic,
  MicOff,
  Network,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useGlobalVoice } from "@/components/GlobalVoiceProvider";
import { useAuth } from "@/lib/auth-context";
import { getSuspiciousVendors, getTenders } from "@/lib/data";
import { cn, formatCurrency, formatNumber } from "@/lib/utils";

export default function LandingPage() {
  const router = useRouter();
  const { signInDemo, session } = useAuth();
  const {
    supported,
    isListening,
    wakeWord,
    wakeArmed,
    interimTranscript,
    audioLevel,
    traces,
    toggleListening,
    processInput,
  } = useGlobalVoice();
  const [commandInput, setCommandInput] = useState("");

  const stats = useMemo(() => {
    const tenders = getTenders();
    const flagged = tenders.filter((t) => t.riskBand === "Critical" || t.riskBand === "High");
    const rings = new Set(getSuspiciousVendors().map((v) => v.ring).filter(Boolean));
    return {
      totalTenders: tenders.length,
      flaggedCount: flagged.length,
      flaggedValue: flagged.reduce((s, t) => s + t.estimatedValue, 0),
      ringCount: rings.size,
    };
  }, []);

  const enterGovDemo = (dest: string) => {
    signInDemo("government");
    router.push(dest);
  };

  const handleVoiceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commandInput.trim()) return;
    processInput(commandInput.trim(), "typed", { bypassWakeWord: true });
    setCommandInput("");
  };

  const latestTrace = traces[0];

  return (
    <div className="min-h-screen bg-[#071422] text-white">
      {/* Subtle architectural grid & ambient glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 right-0 h-[420px] w-[420px] rounded-full bg-amber-500/10 blur-3xl" />
        <div className="absolute bottom-0 left-0 h-[380px] w-[380px] rounded-full bg-sky-500/10 blur-3xl" />
        <div className="absolute inset-0 opacity-20 [background-image:linear-gradient(to_right,rgba(148,163,184,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.08)_1px,transparent_1px)] [background-size:64px_64px]" />
      </div>

      {/* Top Bar */}
      <header className="relative z-10 border-b border-white/10 bg-[#071422]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/30">
              <Landmark className="size-5" />
            </span>
            <div>
              <span className="block text-sm font-bold tracking-wider">SATARKA AI</span>
              <span className="block text-[11px] text-slate-400">
                Public Procurement Vigilance · Government of Karnataka
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link href="/voice">
              <Button variant="ghost" size="sm" className="text-amber-300 hover:bg-white/10 hover:text-amber-200">
                <Mic className="mr-1.5 size-4" /> Voice Proof Center
              </Button>
            </Link>
            <Link href="/citizen">
              <Button variant="ghost" size="sm" className="text-slate-200 hover:bg-white/10 hover:text-white">
                Citizen Portal
              </Button>
            </Link>
            {session?.role === "government" ? (
              <Button size="sm" onClick={() => router.push("/dashboard")} className="bg-amber-400 text-slate-950 hover:bg-amber-300 font-semibold">
                Open Dashboard <ArrowRight className="ml-1.5 size-4" />
              </Button>
            ) : (
              <Button size="sm" onClick={() => enterGovDemo("/dashboard")} className="bg-amber-400 text-slate-950 hover:bg-amber-300 font-semibold">
                Launch Gov Demo <ArrowRight className="ml-1.5 size-4" />
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl space-y-12 px-4 py-10 sm:px-6 lg:py-14">
        {/* Hero Split: Value Proposition + Live Wake-Word Assistant */}
        <section className="grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3.5 py-1 text-xs font-medium text-amber-200">
              <Sparkles className="size-3.5" />
              OCDS-Aligned AI Fraud Forensics · Voice Wake Word &ldquo;Hey Jo&rdquo;
            </div>

            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl leading-[1.08]">
              Catch Bid Rigging &amp; Inflated Bills{" "}
              <span className="text-amber-300">Before Money Leaves the Treasury.</span>
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              SATARKA cross-examines tender BOQs, GST invoices, corporate director rings, and citizen field complaints — while separating real fraud from legitimate variations using <strong className="text-white">Benign Counter-Checks</strong>.
            </p>

            {/* Primary CTA Buttons */}
            <div className="flex flex-wrap gap-3">
              <Button
                size="lg"
                onClick={() => enterGovDemo("/government/analyze")}
                className="bg-amber-400 text-slate-950 hover:bg-amber-300 font-semibold"
              >
                <Brain className="mr-2 size-4" />
                Run AI Fraud Analyzer
              </Button>
              <Button
                size="lg"
                variant="outline"
                onClick={() => enterGovDemo("/dashboard")}
                className="border-white/20 bg-white/5 text-white hover:bg-white/15"
              >
                <ShieldAlert className="mr-2 size-4 text-amber-300" />
                Explore {stats.flaggedCount} Flagged Tenders
              </Button>
              <Link href="/voice">
                <Button size="lg" variant="outline" className="border-emerald-400/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20">
                  <Mic className="mr-2 size-4" />
                  Prove All Voice Commands
                </Button>
              </Link>
            </div>

            {/* Live Dataset Telemetry Strip */}
            <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
              <StatPill label="Tenders Audited" value={formatNumber(stats.totalTenders)} />
              <StatPill label="High / Critical" value={formatNumber(stats.flaggedCount)} highlight="text-amber-300" />
              <StatPill label="Exposure Flagged" value={formatCurrency(stats.flaggedValue)} highlight="text-rose-300" />
              <StatPill label="Collusion Rings" value={formatNumber(stats.ringCount)} highlight="text-sky-300" />
            </div>
          </div>

          {/* Right: Interactive Wake-Word Voice Card */}
          <Card className="border-white/15 bg-[#0e2034]/90 text-white shadow-2xl backdrop-blur-xl">
            <CardContent className="space-y-5 p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Radio className={cn("size-4", isListening ? "text-emerald-400 animate-pulse" : "text-amber-300")} />
                  <span className="text-sm font-semibold">Wake-Word Voice Copilot</span>
                </div>
                <Badge className="border border-amber-400/30 bg-amber-400/15 text-amber-200 font-mono text-[11px]">
                  Wake: &ldquo;{wakeWord}&rdquo;
                </Badge>
              </div>

              {/* Central Mic Orb + Bars */}
              <div className="flex flex-col items-center rounded-2xl border border-white/10 bg-black/25 p-5">
                <button
                  type="button"
                  onClick={toggleListening}
                  disabled={!supported}
                  className={cn(
                    "flex size-20 items-center justify-center rounded-full transition-all duration-300",
                    wakeArmed
                      ? "bg-amber-400 text-slate-950 ring-8 ring-amber-400/25 animate-pulse"
                      : isListening
                      ? "bg-emerald-500 text-slate-950 ring-8 ring-emerald-400/25"
                      : "bg-white/10 text-amber-300 ring-4 ring-white/10 hover:bg-white/20"
                  )}
                  aria-label={isListening ? "Stop voice assistant" : "Start voice assistant"}
                >
                  {isListening ? <Mic className="size-8" /> : <MicOff className="size-8" />}
                </button>
                <p className="mt-3 text-xs font-medium text-slate-200">
                  {wakeArmed
                    ? "Armed! Speak your command now…"
                    : isListening
                    ? `Listening… Say "${wakeWord}, open dashboard"`
                    : supported
                    ? `Click mic & say "${wakeWord}"`
                    : "Mic unavailable in this browser — type or click a command below"}
                </p>

                {/* Audio meter */}
                <div className="mt-3 flex h-5 w-40 items-end justify-center gap-1">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <span
                      key={i}
                      className={cn(
                        "w-1.5 rounded-full transition-all duration-100",
                        isListening && audioLevel > 8 ? "bg-emerald-400" : "bg-white/15"
                      )}
                      style={{
                        height: isListening
                          ? `${Math.max(20, Math.min(100, audioLevel * (0.7 + (i % 3) * 0.2)))}%`
                          : "20%",
                      }}
                    />
                  ))}
                </div>

                {interimTranscript && (
                  <p className="mt-2 rounded bg-amber-400/15 px-2.5 py-1 text-xs text-amber-200">
                    🎙️ {interimTranscript}…
                  </p>
                )}
              </div>

              {latestTrace && (
                <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                      <CheckCircle2 className="size-3.5" /> {latestTrace.parsed.intent}
                    </span>
                    <span className="font-mono text-[10px] text-slate-300">{latestTrace.latencyMs}ms</span>
                  </div>
                  <p className="text-slate-100">{latestTrace.responseText}</p>
                </div>
              )}

              {/* Try Saying Chips */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Test Wake-Word Commands (Click or Speak)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    "Hey Jo, show critical tenders",
                    "Hey Jo, analyze TND-2026-102",
                    "Hey Jo, check for collusion rings",
                    "Hey Jo, give me system summary",
                  ].map((cmd) => (
                    <button
                      key={cmd}
                      type="button"
                      onClick={() => {
                        if (cmd.includes("critical") || cmd.includes("analyze")) signInDemo("government");
                        processInput(cmd, "quick");
                      }}
                      className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-left text-[11px] text-slate-200 transition hover:border-amber-400/40 hover:bg-white/10"
                    >
                      &ldquo;{cmd}&rdquo;
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleVoiceSubmit} className="flex gap-2">
                <Input
                  value={commandInput}
                  onChange={(e) => setCommandInput(e.target.value)}
                  placeholder='Type a command, e.g. "Hey Jo, open graph"'
                  className="border-white/15 bg-white/10 text-xs text-white placeholder:text-slate-400"
                />
                <Button type="submit" size="sm" className="bg-amber-400 text-slate-950 hover:bg-amber-300 font-semibold">
                  Run
                </Button>
              </form>
            </CardContent>
          </Card>
        </section>

        {/* Plain-English Guide: How SATARKA Works */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-300">
                Easy-To-Understand Forensics
              </p>
              <h2 className="mt-1 text-2xl font-bold">How SATARKA Proves Fraud Without False Accusations</h2>
            </div>
            <Link href="/login" className="text-sm font-medium text-amber-300 hover:underline">
              Sign in as Government, Bidder, or Citizen →
            </Link>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <PillarCard
              icon={FileText}
              step="01 · Paper Trail"
              title="Bid & BOQ Parity"
              description="Compares sanctioned BOQ quantities & unit rates against billed invoices to expose hidden rate inflation and post-award amendments."
              accent="text-sky-300"
            />
            <PillarCard
              icon={IndianRupee}
              step="02 · Money Trail"
              title="GSTIN, PAN & Duplicates"
              description="Verifies 15-char GSTIN embedded PANs, intra-state vs IGST tax rules, Benford's Law digit anomalies, and duplicate double-billing."
              accent="text-emerald-300"
            />
            <PillarCard
              icon={MapPin}
              step="03 · Ground Trail"
              title="Citizen Social Audit"
              description="Geo-clusters citizen quality complaints. When 3+ independent residents report the same site, risk escalates automatically."
              accent="text-amber-300"
            />
            <PillarCard
              icon={ShieldCheck}
              step="04 · False-Positive Guard"
              title="Benign Counter-Checks"
              description="Verifies legitimate corrigenda (e.g., monsoon slope stabilization or bitumen index hikes) so honest engineers aren't falsely flagged."
              accent="text-violet-300"
            />
          </div>
        </section>

        {/* Direct Workspace Modules */}
        <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <ModuleCard
            icon={FileSearch}
            title="AI Document & Bill Analyzer"
            desc="Inspect the 4 forensic cases (Bid-Rigging, Bill-Inflation, Duplicate-Invoice, Benign) or upload your own PDF/CSV/JSON/XLSX."
            cta="Open AI Analyzer"
            onClick={() => enterGovDemo("/government/analyze")}
          />
          <ModuleCard
            icon={Activity}
            title="Risk Oversight Dashboard"
            desc="Department × Financial Year risk heatmap, filterable queue of 500 OCDS tenders, and plain-English risk score factors."
            cta="Open Dashboard"
            onClick={() => enterGovDemo("/dashboard")}
          />
          <ModuleCard
            icon={Network}
            title="Collusion Network Graph"
            desc="Interactive Cytoscape graph exposing shared directors, addresses, and cover-bidding rings across 162 vendors."
            cta="Explore Graph"
            onClick={() => enterGovDemo("/graph")}
          />
          <ModuleCard
            icon={Users}
            title="Citizen & Bidder Portals"
            desc="Role-isolated workspaces: citizens file geo-tagged audits while bidders run pre-submission compliance checklists."
            cta="Open Citizen Portal"
            onClick={() => router.push("/citizen")}
          />
        </section>
      </main>
    </div>
  );
}

function StatPill({ label, value, highlight = "text-white" }: { label: string; value: string; highlight?: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-3">
      <p className="text-[11px] text-slate-400">{label}</p>
      <p className={cn("mt-0.5 font-mono text-lg font-bold", highlight)}>{value}</p>
    </div>
  );
}

function PillarCard({
  icon: Icon,
  step,
  title,
  description,
  accent,
}: {
  icon: typeof FileText;
  step: string;
  title: string;
  description: string;
  accent: string;
}) {
  return (
    <Card className="border-white/10 bg-white/[0.04] text-white">
      <CardContent className="space-y-3 p-5">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">{step}</span>
          <Icon className={cn("size-5", accent)} />
        </div>
        <h3 className="text-base font-semibold">{title}</h3>
        <p className="text-xs leading-relaxed text-slate-300">{description}</p>
      </CardContent>
    </Card>
  );
}

function ModuleCard({
  icon: Icon,
  title,
  desc,
  cta,
  onClick,
}: {
  icon: typeof FileSearch;
  title: string;
  desc: string;
  cta: string;
  onClick: () => void;
}) {
  return (
    <Card className="flex flex-col justify-between border-white/10 bg-[#0d1d2f] text-white transition hover:border-amber-400/40">
      <CardContent className="space-y-3 p-5">
        <div className="flex size-10 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
          <Icon className="size-5" />
        </div>
        <h3 className="font-semibold">{title}</h3>
        <p className="text-xs leading-relaxed text-slate-300">{desc}</p>
      </CardContent>
      <div className="px-5 pb-5">
        <Button variant="outline" size="sm" onClick={onClick} className="w-full justify-between border-white/15 bg-white/5 text-white hover:bg-white/15">
          <span>{cta}</span>
          <ArrowRight className="size-3.5" />
        </Button>
      </div>
    </Card>
  );
}
