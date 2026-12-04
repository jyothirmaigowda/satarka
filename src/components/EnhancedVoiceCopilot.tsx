"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Mic,
  MicOff,
  Radio,
  Send,
  Shield,
  Sparkles,
  Users,
  FileText,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useGlobalVoice } from "@/components/GlobalVoiceProvider";
import type { VoiceExecutionTrace, VoiceMode } from "@/lib/voice-engine";

interface AnalysisData {
  overallRiskScore: number;
  overallRiskBand: string;
  checks: Array<{
    checkName: string;
    status: "PASS" | "WARN" | "FAIL";
    actualValue: string | number;
    expectedValue: string | number;
    rupeeImpact: number;
  }>;
  summary: string;
}

const MODE_CONFIG: Record<
  VoiceMode,
  { name: string; icon: typeof Shield; accent: string; quickCommands: string[] }
> = {
  auditor: {
    name: "Auditor",
    icon: Shield,
    accent: "bg-slate-900 text-amber-300 dark:bg-amber-500/15 dark:text-amber-300",
    quickCommands: [
      "Hey Jo, show critical tenders",
      "Hey Jo, check for collusion rings",
      "Hey Jo, analyze TND-2026-102",
      "Hey Jo, give me system summary",
    ],
  },
  bidder: {
    name: "Bidder Assistant",
    icon: FileText,
    accent: "bg-emerald-950 text-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300",
    quickCommands: [
      "Hey Jo, what is UDIN and GSTIN check?",
      "Hey Jo, open bidder portal",
      "Hey Jo, what are benign checks?",
      "Hey Jo, help",
    ],
  },
  citizen: {
    name: "Citizen Watchdog",
    icon: Users,
    accent: "bg-amber-950 text-amber-300 dark:bg-amber-500/15 dark:text-amber-300",
    quickCommands: [
      "Hey Jo, open citizen portal",
      "Hey Jo, explain 3-way trail",
      "Hey Jo, show critical tenders",
      "Hey Jo, help",
    ],
  },
};

export default function EnhancedVoiceCopilot({
  initialMode = "auditor",
  tenderContext = null,
  analysisContext = null,
  onNavigate,
}: {
  initialMode?: VoiceMode;
  tenderContext?: { id: string; title: string } | null;
  analysisContext?: AnalysisData | null;
  onNavigate?: (path: string) => void;
}) {
  const {
    supported,
    isListening,
    wakeWordEnabled,
    setWakeWordEnabled,
    wakeWord,
    wakeArmed,
    mode,
    setMode,
    muted,
    setMuted,
    interimTranscript,
    audioLevel,
    error,
    traces,
    toggleListening,
    processInput,
  } = useGlobalVoice();

  const [textInput, setTextInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode, setMode]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [traces.length]);

  useEffect(() => {
    const handler = (event: Event) => {
      const cmd = (event as CustomEvent<unknown>).detail;
      if (typeof cmd === "string") {
        const res = processInput(cmd, "quick", {
          bypassWakeWord: true,
          tenderContextId: tenderContext?.id ?? null,
        });
        if (res.navigatedTo && onNavigate) onNavigate(res.navigatedTo);
      }
    };
    window.addEventListener("voice-command", handler);
    return () => window.removeEventListener("voice-command", handler);
  }, [onNavigate, processInput, tenderContext?.id]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    const res = processInput(textInput.trim(), "typed", {
      bypassWakeWord: true,
      tenderContextId: tenderContext?.id ?? null,
    });
    if (res.navigatedTo && onNavigate) onNavigate(res.navigatedTo);
    setTextInput("");
  };

  const runQuick = (cmd: string) => {
    const res = processInput(cmd, "quick", {
      bypassWakeWord: true,
      tenderContextId: tenderContext?.id ?? null,
    });
    if (res.navigatedTo && onNavigate) onNavigate(res.navigatedTo);
  };

  const currentConfig = MODE_CONFIG[mode];
  const Icon = currentConfig.icon;
  const contextualCommands = tenderContext
    ? [
        `Hey Jo, explain risk for ${tenderContext.id}`,
        `Hey Jo, compare bidders for ${tenderContext.id}`,
        ...currentConfig.quickCommands.slice(0, 2),
      ]
    : analysisContext
    ? [
        `Hey Jo, analyze ${tenderContext || "TND-2026-102"}`,
        "Hey Jo, what are benign checks?",
        ...currentConfig.quickCommands.slice(0, 2),
      ]
    : currentConfig.quickCommands;

  const recentTraces = [...traces].slice(0, 12).reverse();

  return (
    <Card className="flex flex-col overflow-hidden">
      <CardHeader className="border-b pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className={cn("flex size-10 items-center justify-center rounded-xl", currentConfig.accent)}>
              <Icon className="size-5" />
            </div>
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                {currentConfig.name} Copilot
                <Badge variant="outline" className="font-mono text-[10px]">
                  Wake: &ldquo;{wakeWord}&rdquo;
                </Badge>
              </CardTitle>
              <CardDescription className="text-xs">
                {tenderContext ? `Context: ${tenderContext.id}` : analysisContext ? `Active Score: ${analysisContext.overallRiskScore}/100` : "Hands-free voice & command proof"}
              </CardDescription>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Select value={mode} onValueChange={(v) => v && setMode(v as VoiceMode)}>
              <SelectTrigger className="h-8 w-36 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auditor">Auditor</SelectItem>
                <SelectItem value="bidder">Bidder Assistant</SelectItem>
                <SelectItem value="citizen">Citizen Watchdog</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              onClick={() => setMuted(!muted)}
              title={muted ? "Unmute TTS" : "Mute TTS"}
            >
              {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-3 overflow-hidden p-4">
        {/* Wake word & live mic status strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/40 px-3 py-2 text-xs">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "size-2.5 rounded-full",
                wakeArmed ? "animate-ping bg-amber-500" : isListening ? "animate-pulse bg-emerald-500" : "bg-slate-400"
              )}
            />
            <span className="font-medium">
              {wakeArmed
                ? "Wake word matched! Speak your command now…"
                : isListening
                ? wakeWordEnabled
                  ? `Listening for "${wakeWord}"…`
                  : "Direct mic listening…"
                : "Mic standby — click mic or test a command"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setWakeWordEnabled(!wakeWordEnabled)}
              className="inline-flex items-center gap-1 rounded-full border bg-background px-2.5 py-0.5 text-[11px] font-medium hover:bg-muted"
            >
              <Radio className={cn("size-3", wakeWordEnabled ? "text-amber-500" : "text-muted-foreground")} />
              Wake Word: {wakeWordEnabled ? "ON" : "OFF"}
            </button>
            <div className="flex h-3.5 items-end gap-0.5" aria-hidden="true">
              {[15, 35, 55, 75, 50].map((th, i) => (
                <span
                  key={i}
                  className={cn("w-1 rounded-full transition-all", isListening && audioLevel >= th ? "bg-emerald-500" : "bg-muted-foreground/25")}
                  style={{ height: isListening ? `${Math.max(30, Math.min(100, audioLevel + (i % 2) * 15))}%` : "30%" }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Conversation / Live Trace Feed (compact when empty) */}
        {recentTraces.length === 0 ? (
          <div className="rounded-xl border border-dashed bg-muted/20 px-4 py-4 text-center text-muted-foreground">
            <p className="text-sm font-medium text-foreground">Say &ldquo;Hey Jo, show critical tenders&rdquo;</p>
            <p className="mt-0.5 text-xs">
              Click mic below, say &ldquo;Hey Jo&rdquo;, or pick a quick command.
            </p>
          </div>
        ) : (
          <ScrollArea className="max-h-[240px] pr-2">
            <div className="space-y-3">
              {recentTraces.map((trace: VoiceExecutionTrace) => (
              <div key={trace.id} className="space-y-1.5">
                <div className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-slate-900 px-3.5 py-2 text-xs text-white dark:bg-slate-800">
                    <div className="flex items-center gap-1.5 text-[10px] text-amber-300 mb-0.5">
                      <Sparkles className="size-3" />
                      <span className="uppercase">{trace.source}</span>
                      {trace.wakeWordMatched && <span>· Wake: &ldquo;{trace.matchedWakePhrase}&rdquo;</span>}
                    </div>
                    <p>{trace.rawTranscript}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <div className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300">
                    <CheckCircle2 className="size-3.5" />
                  </div>
                  <div className="max-w-[88%] rounded-2xl rounded-bl-sm border bg-card px-3.5 py-2 text-xs">
                    <div className="mb-1 flex flex-wrap items-center gap-1.5">
                      <Badge variant="secondary" className="font-mono text-[10px]">
                        {trace.parsed.intent}
                      </Badge>
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {Math.round(trace.parsed.confidence * 100)}% conf · {trace.latencyMs}ms
                      </span>
                      {trace.navigatedTo && (
                        <Badge variant="outline" className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                          → {trace.navigatedTo}
                        </Badge>
                      )}
                    </div>
                    <p className="leading-relaxed text-foreground">{trace.responseText}</p>
                  </div>
                </div>
              </div>
            ))}
              <div ref={endRef} />
            </div>
          </ScrollArea>
        )}

        {interimTranscript && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-800 dark:text-amber-200">
            🎙️ {interimTranscript}…
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </div>
        )}

        <Separator />

        <div>
          <Label className="mb-1.5 block text-[11px] uppercase tracking-wider text-muted-foreground">
            One-Click Voice Commands
          </Label>
          <div className="flex flex-wrap gap-1.5">
            {contextualCommands.map((cmd) => (
              <Button
                key={cmd}
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-[11px]"
                onClick={() => runQuick(cmd)}
              >
                {cmd.replace(/^Hey Jo,\s*/i, "")}
              </Button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <Button
            type="button"
            size="icon"
            variant={isListening ? "destructive" : "default"}
            onClick={toggleListening}
            disabled={!supported}
            className={cn("size-10 shrink-0 rounded-full", wakeArmed && "bg-amber-500 text-slate-950 hover:bg-amber-400")}
            aria-label={isListening ? "Stop microphone" : "Start microphone"}
          >
            {isListening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
          </Button>
          <Input
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder={`Say "${wakeWord}..." or type a command`}
            className="flex-1 text-sm"
          />
          <Button type="submit" size="icon" disabled={!textInput.trim()}>
            <Send className="size-4" />
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
