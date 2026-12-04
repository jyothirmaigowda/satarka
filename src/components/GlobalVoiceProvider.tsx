"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Mic,
  MicOff,
  Radio,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  detectWakeWord,
  executeSatarkaIntent,
  parseSatarkaCommand,
  playWakeChime,
  VOICE_PROOF_CATALOG,
  type VoiceExecutionTrace,
  type VoiceMode,
  type WakeWordOption,
} from "@/lib/voice-engine";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn, speakText } from "@/lib/utils";
import Link from "next/link";

export interface VoiceProvenEntry {
  source: VoiceExecutionTrace["source"];
  timestamp: string;
  latencyMs: number;
  transcript: string;
}

interface GlobalVoiceContextValue {
  supported: boolean;
  isListening: boolean;
  isSpeaking: boolean;
  wakeWordEnabled: boolean;
  setWakeWordEnabled: (val: boolean) => void;
  wakeWord: WakeWordOption;
  setWakeWord: (val: WakeWordOption) => void;
  wakeArmed: boolean;
  mode: VoiceMode;
  setMode: (m: VoiceMode) => void;
  muted: boolean;
  setMuted: (m: boolean) => void;
  interimTranscript: string;
  lastHeard: string;
  audioLevel: number;
  error: string | null;
  clearError: () => void;
  traces: VoiceExecutionTrace[];
  provenCommands: Record<string, VoiceProvenEntry>;
  toggleListening: () => void;
  startListening: () => void;
  stopListening: () => void;
  processInput: (
    rawText: string,
    source?: VoiceExecutionTrace["source"],
    opts?: { bypassWakeWord?: boolean; skipNavigation?: boolean; tenderContextId?: string | null; silent?: boolean }
  ) => VoiceExecutionTrace;
  runAllCommandsSelfTest: () => Promise<VoiceExecutionTrace[]>;
  clearTraces: () => void;
}

const GlobalVoiceContext = createContext<GlobalVoiceContextValue | null>(null);

export function useGlobalVoice() {
  const ctx = useContext(GlobalVoiceContext);
  if (!ctx) throw new Error("useGlobalVoice must be used inside GlobalVoiceProvider");
  return ctx;
}

const subscribeNoop = () => () => {};
const getSpeechSupportedSnapshot = () =>
  typeof window !== "undefined" && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
const getSpeechServerSnapshot = () => false;

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onresult: ((e: {
    resultIndex: number;
    results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
  }) => void) | null;
}

export function GlobalVoiceProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const supported = useSyncExternalStore(subscribeNoop, getSpeechSupportedSnapshot, getSpeechServerSnapshot);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [wakeWordEnabled, setWakeWordEnabled] = useState(true);
  const [wakeWord, setWakeWord] = useState<WakeWordOption>("hey jo");
  const [wakeArmed, setWakeArmed] = useState(false);
  const [mode, setMode] = useState<VoiceMode>("auditor");
  const [muted, setMuted] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [lastHeard, setLastHeard] = useState("");
  const [audioLevel, setAudioLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [traces, setTraces] = useState<VoiceExecutionTrace[]>([]);
  const [provenCommands, setProvenCommands] = useState<Record<string, VoiceProvenEntry>>({});

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const shouldListenRef = useRef(false);
  const wakeWordEnabledRef = useRef(wakeWordEnabled);
  const wakeWordRef = useRef(wakeWord);
  const wakeArmedRef = useRef(wakeArmed);
  const modeRef = useRef(mode);
  const mutedRef = useRef(muted);
  const armTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => { wakeWordEnabledRef.current = wakeWordEnabled; }, [wakeWordEnabled]);
  useEffect(() => { wakeWordRef.current = wakeWord; }, [wakeWord]);
  useEffect(() => { wakeArmedRef.current = wakeArmed; }, [wakeArmed]);
  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { mutedRef.current = muted; }, [muted]);

  const disarmAfterDelay = useCallback(() => {
    if (armTimerRef.current) clearTimeout(armTimerRef.current);
    armTimerRef.current = setTimeout(() => {
      setWakeArmed(false);
    }, 10000);
  }, []);

  const speakSafely = useCallback(async (text: string) => {
    if (mutedRef.current || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    setIsSpeaking(true);
    try {
      await speakText(text);
    } catch {
      // Speech synthesis may be unavailable in headless browsers
    } finally {
      setIsSpeaking(false);
    }
  }, []);

  const stopAudioMeter = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((t) => t.stop());
      audioStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const startAudioMeter = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStreamRef.current = stream;
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((s, v) => s + v, 0) / Math.max(data.length, 1);
        setAudioLevel(Math.min(100, Math.round((avg / 140) * 100)));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // Mic level meter is optional visual enhancement
    }
  }, []);

  const processInput = useCallback(
    (
      rawText: string,
      source: VoiceExecutionTrace["source"] = "typed",
      opts?: { bypassWakeWord?: boolean; skipNavigation?: boolean; tenderContextId?: string | null; silent?: boolean }
    ): VoiceExecutionTrace => {
      const t0 = performance.now();
      const cleaned = rawText.trim();
      setLastHeard(cleaned);

      const wakeCheck = detectWakeWord(cleaned, wakeWordRef.current);
      const requireWake = wakeWordEnabledRef.current && !opts?.bypassWakeWord && source === "mic";

      // If Wake Word mode is on for mic and user hasn't armed or said wake word
      if (requireWake && !wakeArmedRef.current && !wakeCheck.matched) {
        const latencyMs = Math.max(1, Math.round(performance.now() - t0));
        const ignoredTrace: VoiceExecutionTrace = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toISOString(),
          source,
          rawTranscript: cleaned,
          wakeWordRequired: true,
          wakeWordMatched: false,
          matchedWakePhrase: null,
          strippedCommand: "",
          parsed: {
            intent: "ignored_no_wake_word",
            category: "Wake Word",
            confidence: 0,
            entities: {},
            action: "wake",
            matchedPattern: `Waiting for "${wakeWordRef.current}"`,
          },
          responseText: `Heard "${cleaned}" — waiting for wake word "${wakeWordRef.current}".`,
          navigatedTo: null,
          latencyMs,
          success: false,
        };
        setTraces((prev) => [ignoredTrace, ...prev].slice(0, 50));
        return ignoredTrace;
      }

      const commandToParse = wakeCheck.matched ? wakeCheck.remainder : cleaned;

      // Wake-only activation ("Hey Jo")
      if (wakeCheck.matched && wakeCheck.isWakeOnly) {
        wakeArmedRef.current = true;
        setWakeArmed(true);
        disarmAfterDelay();
        if (!opts?.silent) playWakeChime("wake");
        const parsed = parseSatarkaCommand("", opts?.tenderContextId);
        const exec = executeSatarkaIntent(parsed, modeRef.current);
        const latencyMs = Math.max(1, Math.round(performance.now() - t0));

        const trace: VoiceExecutionTrace = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toISOString(),
          source,
          rawTranscript: cleaned,
          wakeWordRequired: wakeWordEnabledRef.current,
          wakeWordMatched: true,
          matchedWakePhrase: wakeCheck.wakePhrase,
          strippedCommand: "(armed — awaiting command)",
          parsed,
          responseText: exec.responseText,
          navigatedTo: null,
          latencyMs,
          success: true,
        };
        setTraces((prev) => [trace, ...prev].slice(0, 50));
        setProvenCommands((prev) => ({
          ...prev,
          wake_word: {
            source,
            timestamp: trace.timestamp,
            latencyMs,
            transcript: cleaned,
          },
        }));
        return trace;
      }

      // Full command execution (either one-shot "Hey Jo, ..." or armed follow-up or direct/typed)
      if (wakeArmedRef.current) {
        wakeArmedRef.current = false;
        setWakeArmed(false);
        if (armTimerRef.current) clearTimeout(armTimerRef.current);
      }

      const parsed = parseSatarkaCommand(commandToParse, opts?.tenderContextId);
      const exec = executeSatarkaIntent(parsed, modeRef.current);

      if (parsed.intent === "change_mode" && parsed.entities.mode) {
        setMode(parsed.entities.mode as VoiceMode);
      }

      if (exec.navigateTo && !opts?.skipNavigation) {
        router.push(exec.navigateTo);
      }

      if (!opts?.silent) {
        playWakeChime("success");
        void speakSafely(exec.responseText);
      }

      const latencyMs = Math.max(1, Math.round(performance.now() - t0));
      const trace: VoiceExecutionTrace = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        source,
        rawTranscript: cleaned,
        wakeWordRequired: wakeWordEnabledRef.current && source === "mic" && !opts?.bypassWakeWord,
        wakeWordMatched: wakeCheck.matched || wakeArmedRef.current,
        matchedWakePhrase: wakeCheck.wakePhrase ?? (wakeArmedRef.current ? "(armed session)" : null),
        strippedCommand: commandToParse,
        parsed,
        responseText: exec.responseText,
        navigatedTo: exec.navigateTo,
        latencyMs,
        success: true,
      };

      setTraces((prev) => [trace, ...prev].slice(0, 50));

      // Mark command(s) proven in matrix
      setProvenCommands((prev) => {
        const next = { ...prev };
        if (wakeCheck.matched) {
          next.wake_word = {
            source,
            timestamp: trace.timestamp,
            latencyMs,
            transcript: cleaned,
          };
        }
        if (parsed.proofId) {
          next[parsed.proofId] = {
            source,
            timestamp: trace.timestamp,
            latencyMs,
            transcript: cleaned,
          };
        }
        return next;
      });

      return trace;
    },
    [disarmAfterDelay, router, speakSafely]
  );

  // Initialize SpeechRecognition once
  useEffect(() => {
    if (typeof window === "undefined") return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;

    const rec = new SR() as unknown as BrowserSpeechRecognition;
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-IN";

    rec.onstart = () => {
      setIsListening(true);
      setError(null);
    };

    rec.onend = () => {
      setIsListening(false);
      setInterimTranscript("");
      if (shouldListenRef.current) {
        setTimeout(() => {
          if (!shouldListenRef.current) return;
          try {
            rec.start();
          } catch {
            // Ignore already-started race
          }
        }, 250);
      } else {
        stopAudioMeter();
      }
    };

    rec.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") {
        return;
      }
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        shouldListenRef.current = false;
        stopAudioMeter();
        setError("Microphone permission denied. Enable mic access in Chrome/Edge or use typed/test commands.");
      } else if (e.error === "network") {
        shouldListenRef.current = false;
        stopAudioMeter();
        setError("Browser speech recognition service could not connect (use standalone Chrome/Edge or typed commands).");
      } else {
        setError(`Speech input error: ${e.error}`);
      }
      setIsListening(false);
    };

    rec.onresult = (e) => {
      let interim = "";
      let finalChunk = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalChunk += e.results[i][0].transcript + " ";
        else interim += e.results[i][0].transcript;
      }
      setInterimTranscript(interim.trim());

      // Fast wake-word visual highlight & arming even in interim speech
      if (interim && wakeWordEnabledRef.current && !wakeArmedRef.current) {
        const w = detectWakeWord(interim, wakeWordRef.current);
        if (w.matched && w.isWakeOnly) {
          wakeArmedRef.current = true;
          setWakeArmed(true);
          disarmAfterDelay();
        }
      }

      if (finalChunk.trim()) {
        processInput(finalChunk.trim(), "mic");
      }
    };

    recognitionRef.current = rec;
    return () => {
      shouldListenRef.current = false;
      rec.abort();
      stopAudioMeter();
    };
  }, [disarmAfterDelay, processInput, stopAudioMeter]);

  const startListening = useCallback(() => {
    if (!recognitionRef.current) {
      setError("Speech recognition requires Chrome or Edge.");
      return;
    }
    shouldListenRef.current = true;
    setError(null);
    void startAudioMeter();
    try {
      recognitionRef.current.start();
    } catch {
      // Might already be active
    }
  }, [startAudioMeter]);

  const stopListening = useCallback(() => {
    shouldListenRef.current = false;
    setWakeArmed(false);
    setInterimTranscript("");
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    stopAudioMeter();
  }, [stopAudioMeter]);

  const toggleListening = useCallback(() => {
    if (isListening || shouldListenRef.current) stopListening();
    else startListening();
  }, [isListening, startListening, stopListening]);

  const runAllCommandsSelfTest = useCallback(async () => {
    const results: VoiceExecutionTrace[] = [];
    for (const spec of VOICE_PROOF_CATALOG) {
      const trace = processInput(spec.samplePhrase, "selftest", {
        skipNavigation: true,
        silent: true,
      });
      results.push(trace);
      await new Promise((r) => setTimeout(r, 45));
    }
    playWakeChime("success");
    return results;
  }, [processInput]);

  const clearTraces = useCallback(() => {
    setTraces([]);
    setProvenCommands({});
  }, []);

  const value = useMemo<GlobalVoiceContextValue>(
    () => ({
      supported,
      isListening,
      isSpeaking,
      wakeWordEnabled,
      setWakeWordEnabled,
      wakeWord,
      setWakeWord,
      wakeArmed,
      mode,
      setMode,
      muted,
      setMuted,
      interimTranscript,
      lastHeard,
      audioLevel,
      error,
      clearError: () => setError(null),
      traces,
      provenCommands,
      toggleListening,
      startListening,
      stopListening,
      processInput,
      runAllCommandsSelfTest,
      clearTraces,
    }),
    [
      supported,
      isListening,
      isSpeaking,
      wakeWordEnabled,
      wakeWord,
      wakeArmed,
      mode,
      muted,
      interimTranscript,
      lastHeard,
      audioLevel,
      error,
      traces,
      provenCommands,
      toggleListening,
      startListening,
      stopListening,
      processInput,
      runAllCommandsSelfTest,
      clearTraces,
    ]
  );

  return (
    <GlobalVoiceContext.Provider value={value}>
      {children}
      {pathname !== "/voice" && <FloatingVoiceDock />}
    </GlobalVoiceContext.Provider>
  );
}

function FloatingVoiceDock() {
  const {
    supported,
    isListening,
    isSpeaking,
    wakeWordEnabled,
    setWakeWordEnabled,
    wakeWord,
    wakeArmed,
    muted,
    setMuted,
    interimTranscript,
    audioLevel,
    traces,
    provenCommands,
    toggleListening,
    processInput,
  } = useGlobalVoice();

  const [expanded, setExpanded] = useState(false);
  const [textInput, setTextInput] = useState("");
  const latestTrace = traces[0];
  const provenCount = Object.keys(provenCommands).length;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    processInput(textInput.trim(), "typed", { bypassWakeWord: true });
    setTextInput("");
  };

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2">
      {expanded && (
        <div className="w-[min(92vw,390px)] overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0d1c2e]/95 text-white shadow-2xl backdrop-blur-xl">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "flex size-2.5 rounded-full",
                  wakeArmed
                    ? "animate-ping bg-amber-400"
                    : isListening
                    ? "animate-pulse bg-emerald-400"
                    : "bg-slate-400"
                )}
              />
              <span className="text-xs font-semibold tracking-wide">
                {wakeArmed
                  ? "ARMED — Speak Command"
                  : isListening
                  ? `Listening (${wakeWordEnabled ? `Say "${wakeWord}"` : "Direct Mic"})`
                  : "SATARKA Voice Copilot"}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="size-7 text-slate-300 hover:bg-white/10 hover:text-white"
                onClick={() => setMuted(!muted)}
                title={muted ? "Unmute voice reply" : "Mute voice reply"}
              >
                {muted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 text-slate-300 hover:bg-white/10 hover:text-white"
                onClick={() => setExpanded(false)}
                aria-label="Minimize voice dock"
              >
                <ChevronDown className="size-4" />
              </Button>
            </div>
          </div>

          <div className="space-y-3 p-4">
            {/* Wake-word & Live Mic Level */}
            <div className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2">
              <button
                type="button"
                onClick={() => setWakeWordEnabled(!wakeWordEnabled)}
                className="flex items-center gap-1.5 text-left text-xs"
              >
                <Radio className={cn("size-3.5", wakeWordEnabled ? "text-amber-400" : "text-slate-400")} />
                <span>
                  Wake Word:{" "}
                  <strong className={wakeWordEnabled ? "text-amber-300" : "text-slate-300"}>
                    {wakeWordEnabled ? `"${wakeWord}"` : "OFF (Direct)"}
                  </strong>
                </span>
              </button>

              {/* Live mic equalizer bars */}
              <div className="flex h-4 items-end gap-0.5" aria-hidden="true">
                {[20, 45, 70, 95, 65, 35].map((threshold, idx) => (
                  <span
                    key={idx}
                    className={cn(
                      "w-1 rounded-full transition-all duration-100",
                      isListening && audioLevel >= threshold * 0.6 ? "bg-emerald-400" : "bg-white/20"
                    )}
                    style={{
                      height: isListening
                        ? `${Math.max(25, Math.min(100, audioLevel + (idx % 2 === 0 ? 15 : -10)))}%`
                        : "25%",
                    }}
                  />
                ))}
              </div>
            </div>

            {interimTranscript && (
              <div className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs text-amber-200">
                Hearing: &ldquo;{interimTranscript}…&rdquo;
              </div>
            )}

            {latestTrace && (
              <div className="rounded-xl border border-white/10 bg-black/25 p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Badge className="bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/20 text-[10px]">
                    {latestTrace.parsed.intent}
                  </Badge>
                  <span className="font-mono text-[10px] text-slate-400">{latestTrace.latencyMs}ms</span>
                </div>
                <p className="text-slate-200 leading-relaxed">{latestTrace.responseText}</p>
              </div>
            )}

            {/* Quick sample chips */}
            <div className="flex flex-wrap gap-1.5">
              {[
                "Hey Jo, show critical tenders",
                "Hey Jo, analyze TND-2026-102",
                "Hey Jo, open network graph",
              ].map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => processInput(cmd, "quick")}
                  className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-slate-200 transition hover:bg-white/15"
                >
                  {cmd.replace("Hey Jo, ", "")}
                </button>
              ))}
            </div>

            <form onSubmit={submit} className="flex gap-2">
              <Input
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder={`Type or say "${wakeWord}, open dashboard"`}
                className="h-9 border-white/15 bg-white/10 text-xs text-white placeholder:text-slate-400"
              />
              <Button type="submit" size="icon" className="size-9 shrink-0 bg-amber-500 text-slate-950 hover:bg-amber-400">
                <Send className="size-3.5" />
              </Button>
            </form>

            <div className="flex items-center justify-between border-t border-white/10 pt-2 text-[11px] text-slate-300">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="size-3 text-emerald-400" />
                {provenCount}/{VOICE_PROOF_CATALOG.length} commands proven
              </span>
              <Link href="/voice" className="font-semibold text-amber-300 hover:underline">
                Open Voice Proof Center →
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Floating Pill Trigger */}
      <div className="flex items-center gap-2 rounded-full border border-slate-700/80 bg-[#0d1c2e]/95 p-1.5 pr-3 text-white shadow-xl backdrop-blur-xl">
        <Button
          type="button"
          size="icon"
          onClick={toggleListening}
          disabled={!supported}
          className={cn(
            "size-10 rounded-full transition-all",
            wakeArmed
              ? "bg-amber-500 text-slate-950 ring-4 ring-amber-400/30 animate-pulse hover:bg-amber-400"
              : isListening
              ? "bg-emerald-500 text-slate-950 ring-4 ring-emerald-400/30 hover:bg-emerald-400"
              : "bg-amber-400/20 text-amber-300 hover:bg-amber-400/30"
          )}
          aria-label={isListening ? "Stop wake-word listener" : "Start wake-word listener"}
          title={supported ? `Say "${wakeWord}"` : "Use Chrome/Edge for mic"}
        >
          {isListening ? <Mic className="size-4" /> : <MicOff className="size-4" />}
        </Button>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-2 text-left"
        >
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <Sparkles className="size-3 text-amber-400" />
              <span>
                {wakeArmed
                  ? "Armed · Speak now"
                  : isSpeaking
                  ? "Speaking…"
                  : isListening
                  ? `Say "${wakeWord}"`
                  : "Hey Jo"}
              </span>
            </div>
            <p className="max-w-[160px] truncate text-[10px] text-slate-400">
              {interimTranscript
                ? interimTranscript
                : latestTrace && latestTrace.parsed.intent !== "ignored_no_wake_word"
                ? `${latestTrace.parsed.matchedPattern || latestTrace.parsed.intent} ✓`
                : isListening
                ? `Say "${wakeWord}"`
                : "Click mic or expand"}
            </p>
          </div>
          {expanded ? <ChevronDown className="size-3.5 text-slate-400" /> : <ChevronUp className="size-3.5 text-slate-400" />}
        </button>
      </div>
    </div>
  );
}
