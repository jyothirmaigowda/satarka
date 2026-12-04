"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Download,
  Mic,
  MicOff,
  Play,
  Radio,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import EnhancedVoiceCopilot from "@/components/EnhancedVoiceCopilot";
import { useGlobalVoice } from "@/components/GlobalVoiceProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/lib/auth-context";
import { getTenderById } from "@/lib/data";
import { cn, exportToJSON } from "@/lib/utils";
import { VOICE_PROOF_CATALOG, type WakeWordOption } from "@/lib/voice-engine";

function VoiceProofCenterContent() {
  const searchParams = useSearchParams();
  const tenderId = searchParams.get("tender");
  const tender = tenderId ? getTenderById(tenderId) ?? null : null;
  const { session, signInDemo } = useAuth();

  const {
    supported,
    isListening,
    isSpeaking,
    wakeWordEnabled,
    setWakeWordEnabled,
    wakeWord,
    setWakeWord,
    wakeArmed,
    muted,
    setMuted,
    interimTranscript,
    lastHeard,
    audioLevel,
    error,
    traces,
    provenCommands,
    toggleListening,
    processInput,
    runAllCommandsSelfTest,
    clearTraces,
  } = useGlobalVoice();

  const [runningSelfTest, setRunningSelfTest] = useState(false);

  const provenCount = Object.keys(provenCommands).length;
  const totalCount = VOICE_PROOF_CATALOG.length;
  const coveragePct = Math.round((provenCount / totalCount) * 100);
  const latestTrace = traces[0] ?? null;

  const handleSelfTest = async () => {
    setRunningSelfTest(true);
    await runAllCommandsSelfTest();
    setRunningSelfTest(false);
  };

  const handleExportProof = () => {
    exportToJSON(
      {
        exportedAt: new Date().toISOString(),
        wakeWord,
        wakeWordEnabled,
        provenCount,
        totalCount,
        provenCommands,
        executionTraces: traces,
      },
      `satarka-voice-proof-${Date.now()}.json`
    );
  };

  const stage1Audio = isListening || Boolean(latestTrace);
  const stage2Wake = wakeArmed || Boolean(latestTrace?.wakeWordMatched);
  const stage3Parsed = Boolean(latestTrace && latestTrace.parsed.intent !== "ignored_no_wake_word");
  const stage4Executed = Boolean(latestTrace?.success);
  const stage5Spoken = isSpeaking || Boolean(latestTrace?.success && !muted);

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/" className="rounded-lg border p-2 hover:bg-muted" aria-label="Back to home">
            <ArrowLeft className="size-4" />
          </Link>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-600 dark:text-amber-400">
              Hands-Free Intelligence · Live Verification
            </p>
            <h1 className="text-2xl font-bold tracking-tight">Voice Assistant &amp; Wake-Word Proof Center</h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {session?.role !== "government" && (
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5 border-amber-500/40 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 dark:text-amber-200"
              onClick={() => signInDemo("government")}
            >
              <ShieldCheck className="size-4" />
              Enable Demo Gov Session (so voice routes unlock)
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={handleExportProof} disabled={traces.length === 0}>
            <Download className="mr-1.5 size-3.5" /> Export Proof JSON
          </Button>
          <Button variant="ghost" size="sm" onClick={clearTraces} disabled={traces.length === 0}>
            <RotateCcw className="mr-1.5 size-3.5" /> Reset Proof
          </Button>
        </div>
      </div>

      {/* Wake Word & Live Audio Telemetry Banner */}
      <Card className="overflow-hidden border-slate-800 bg-gradient-to-br from-[#0b1929] via-[#11263d] to-[#173552] text-white shadow-xl">
        <CardContent className="p-6">
          <div className="grid gap-6 lg:grid-cols-[auto_1fr_320px] lg:items-center">
            {/* Mic Orb */}
            <div className="flex flex-col items-center gap-3">
              <button
                type="button"
                onClick={toggleListening}
                disabled={!supported}
                className={cn(
                  "relative flex size-24 items-center justify-center rounded-full transition-all duration-300",
                  wakeArmed
                    ? "bg-amber-400 text-slate-950 ring-8 ring-amber-400/30 shadow-2xl shadow-amber-400/40"
                    : isListening
                    ? "bg-emerald-500 text-slate-950 ring-8 ring-emerald-400/25 shadow-2xl shadow-emerald-500/30"
                    : "bg-white/10 text-amber-300 ring-4 ring-white/15 hover:bg-white/20"
                )}
                aria-label={isListening ? "Stop wake word listening" : "Start wake word listening"}
              >
                {isListening ? <Mic className="size-10" /> : <MicOff className="size-10" />}
                {(isListening || wakeArmed) && (
                  <span className="absolute inset-0 animate-ping rounded-full border border-white/30 opacity-40" />
                )}
              </button>
              <Badge
                className={cn(
                  "text-[11px]",
                  wakeArmed
                    ? "bg-amber-400 text-slate-950"
                    : isListening
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-white/10 text-slate-300"
                )}
              >
                {wakeArmed ? "ARMED FOR COMMAND" : isListening ? "LISTENING LIVE" : "CLICK MIC TO START"}
              </Badge>
            </div>

            {/* Center: Pipeline Proof & Audio Equalizer */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold flex items-center gap-2">
                    <Radio className="size-5 text-amber-400" />
                    Wake Word Engine: &ldquo;{wakeWord}&rdquo;
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Say <span className="font-mono text-amber-300">&ldquo;Hey Jo, show critical tenders&rdquo;</span> in one breath, or say <span className="font-mono text-amber-300">&ldquo;Hey Jo&rdquo;</span> first, wait for the chime, then speak any command.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Select value={wakeWord} onValueChange={(v) => v && setWakeWord(v as WakeWordOption)}>
                    <SelectTrigger className="h-8 w-36 border-white/20 bg-white/10 text-xs text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hey jo">Hey Jo</SelectItem>
                      <SelectItem value="ok jo">Ok Jo</SelectItem>
                      <SelectItem value="jo">Jo</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 border-white/20 bg-white/10 text-xs text-white hover:bg-white/20"
                    onClick={() => setWakeWordEnabled(!wakeWordEnabled)}
                  >
                    Mode: {wakeWordEnabled ? "Wake Word" : "Direct Mic"}
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-8 text-white hover:bg-white/10"
                    onClick={() => setMuted(!muted)}
                  >
                    {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
                  </Button>
                </div>
              </div>

              {/* Live 16-bar mic amplitude meter */}
              <div className="rounded-xl border border-white/10 bg-black/25 p-3">
                <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Activity className="size-3.5 text-emerald-400" />
                    Live Microphone Waveform {isListening ? `(${audioLevel}% level)` : "(standby)"}
                  </span>
                  <span className="font-mono text-amber-200">
                    {interimTranscript
                      ? `Hearing: "${interimTranscript}…"`
                      : lastHeard
                      ? `Last heard: "${lastHeard}"`
                      : "Waiting for voice input"}
                  </span>
                </div>
                <div className="flex h-8 items-end gap-1">
                  {Array.from({ length: 24 }).map((_, idx) => {
                    const wave = isListening
                      ? Math.max(14, Math.min(100, audioLevel * (0.6 + ((idx * 7) % 5) * 0.15)))
                      : 14;
                    return (
                      <div
                        key={idx}
                        className={cn(
                          "flex-1 rounded-full transition-all duration-100",
                          wakeArmed
                            ? "bg-amber-400"
                            : isListening && audioLevel > 8
                            ? "bg-emerald-400"
                            : "bg-white/15"
                        )}
                        style={{ height: `${wave}%` }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* 5-Stage Real-Time Execution Pipeline */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {[
                  { label: "1. Audio Capture", active: stage1Audio },
                  { label: "2. Wake Word", active: stage2Wake },
                  { label: "3. Intent Parse", active: stage3Parsed },
                  { label: "4. Action / Data", active: stage4Executed },
                  { label: "5. TTS Reply", active: stage5Spoken },
                ].map((stage) => (
                  <div
                    key={stage.label}
                    className={cn(
                      "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors",
                      stage.active
                        ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                        : "border-white/10 bg-white/5 text-slate-400"
                    )}
                  >
                    <CheckCircle2 className={cn("size-3.5 shrink-0", stage.active ? "text-emerald-400" : "text-slate-500")} />
                    <span className="truncate">{stage.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: Live Verification Score */}
            <div className="rounded-xl border border-white/15 bg-white/5 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-amber-200">
                  Command Proof Coverage
                </span>
                <span className="font-mono text-xl font-bold text-white">
                  {provenCount}/{totalCount}
                </span>
              </div>
              <Progress value={coveragePct} className="h-2.5 bg-white/10" />
              <p className="text-xs text-slate-300 leading-relaxed">
                Speak any command below or run the automated pipeline self-test to prove all {totalCount} intents parse, query live data, and execute.
              </p>
              <Button
                type="button"
                onClick={handleSelfTest}
                disabled={runningSelfTest}
                className="w-full bg-amber-400 text-slate-950 hover:bg-amber-300 font-semibold"
              >
                <Zap className="mr-1.5 size-4" />
                {runningSelfTest ? "Verifying All Commands…" : `Prove All ${totalCount} Commands Now`}
              </Button>
            </div>
          </div>

          {error && (
            <div className="mt-4 rounded-lg border border-red-400/40 bg-red-950/50 px-4 py-2 text-xs text-red-200">
              {error}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Main Split: Left = All-Commands Proof Matrix + Trace Inspector | Right = Live Copilot */}
      <div className="grid gap-6 lg:grid-cols-[1.35fr_0.85fr]">
        <div className="space-y-6">
          {/* Command Proof Matrix */}
          <Card>
            <CardHeader className="border-b pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-lg">All-Commands Proof Matrix</CardTitle>
                  <CardDescription>
                    Every command lights up green with latency &amp; source (Mic vs Test) as soon as it executes.
                  </CardDescription>
                </div>
                <Badge variant="outline" className="font-mono">
                  {coveragePct}% Proven
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y">
                {VOICE_PROOF_CATALOG.map((spec) => {
                  const proven = provenCommands[spec.id];
                  return (
                    <div
                      key={spec.id}
                      className={cn(
                        "flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between transition-colors",
                        proven && "bg-emerald-500/[0.04]"
                      )}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="secondary" className="text-[10px]">
                            {spec.category}
                          </Badge>
                          <span className="text-sm font-semibold">{spec.label}</span>
                          {proven ? (
                            <Badge className="bg-emerald-600 text-white text-[10px] gap-1">
                              <CheckCircle2 className="size-3" />
                              PROVEN ({proven.source === "mic" ? "LIVE MIC" : proven.source.toUpperCase()} · {proven.latencyMs}ms)
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px] text-muted-foreground">
                              Awaiting speech / test
                            </Badge>
                          )}
                        </div>
                        <p className="font-mono text-xs text-primary">Say: &ldquo;{spec.samplePhrase}&rdquo;</p>
                        <p className="text-xs text-muted-foreground">Effect: {spec.expectedEffect}</p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 gap-1 text-xs"
                          onClick={() => processInput(spec.samplePhrase, "quick", { skipNavigation: true })}
                        >
                          <Play className="size-3" /> Verify Here
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 text-xs text-primary"
                          onClick={() => processInput(spec.samplePhrase, "quick")}
                        >
                          Run &amp; Go →
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Latest Raw Execution Trace Inspector */}
          {latestTrace && (
            <Card>
              <CardHeader className="border-b pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Sparkles className="size-4 text-amber-500" />
                  Latest Execution Telemetry Proof
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4">
                <div className="grid gap-3 sm:grid-cols-2 text-xs">
                  <div className="rounded-lg border bg-muted/30 p-3">
                    <p className="font-semibold text-muted-foreground uppercase text-[10px]">Heard Transcript</p>
                    <p className="mt-1 font-mono text-sm">&ldquo;{latestTrace.rawTranscript}&rdquo;</p>
                  </div>
                  <div className="rounded-lg border bg-muted/30 p-3">
                    <p className="font-semibold text-muted-foreground uppercase text-[10px]">Wake Word &amp; Intent</p>
                    <p className="mt-1 font-mono text-sm">
                      {latestTrace.wakeWordMatched ? `Wake: "${latestTrace.matchedWakePhrase}"` : "Direct"} → {latestTrace.parsed.intent} ({Math.round(latestTrace.parsed.confidence * 100)}%)
                    </p>
                  </div>
                  <div className="rounded-lg border bg-muted/30 p-3 sm:col-span-2">
                    <p className="font-semibold text-muted-foreground uppercase text-[10px]">Executed Action &amp; Spoken Response</p>
                    <p className="mt-1 text-sm leading-relaxed">{latestTrace.responseText}</p>
                    {latestTrace.navigatedTo && (
                      <p className="mt-1 font-mono text-xs text-emerald-600 dark:text-emerald-400">
                        Dispatched Route: {latestTrace.navigatedTo}
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right: Interactive Voice Copilot */}
        <div className="lg:sticky lg:top-6">
          <EnhancedVoiceCopilot
            initialMode="auditor"
            tenderContext={tender ? { id: tender.id, title: tender.title } : null}
          />
        </div>
      </div>
    </main>
  );
}

export default function VoicePage() {
  return (
    <Suspense fallback={<div className="flex min-h-[60vh] items-center justify-center text-sm text-muted-foreground">Loading Voice Proof Center…</div>}>
      <VoiceProofCenterContent />
    </Suspense>
  );
}
