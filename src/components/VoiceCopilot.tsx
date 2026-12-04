"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { cn, parseVoiceCommand, speakText, VOICE_COMMANDS } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Send,
  Trash2,
  HelpCircle,
  Loader2,
  CheckCircle,
  AlertCircle,
  Command,
  Keyboard,
  X,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

interface VoiceCopilotProps {
  mode?: "auditor" | "bidder";
  className?: string;
}

// Type declarations for SpeechRecognition
interface SpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionResultList {
  length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionResult {
  length: number;
  item(index: number): SpeechRecognitionAlternative;
  [index: number]: SpeechRecognitionAlternative;
  isFinal: boolean;
}

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
  message: string;
}

interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: ((this: SpeechRecognition, ev: Event) => any) | null;
  onend: ((this: SpeechRecognition, ev: Event) => any) | null;
  onerror: ((this: SpeechRecognition, ev: SpeechRecognitionErrorEvent) => any) | null;
  onresult: ((this: SpeechRecognition, ev: SpeechRecognitionEvent) => any) | null;
}

declare global {
  interface Window {
    SpeechRecognition: new () => SpeechRecognition;
    webkitSpeechRecognition: new () => SpeechRecognition;
  }
}

export function VoiceCopilot({ mode = "auditor", className }: VoiceCopilotProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [finalTranscript, setFinalTranscript] = useState("");
  const [messages, setMessages] = useState<Array<{ role: "user" | "assistant"; text: string; timestamp: Date }>>([]);
  const [inputValue, setInputValue] = useState("");
  const [recognition, setRecognition] = useState<SpeechRecognition | null>(null);
  const [supported, setSupported] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize SpeechRecognition
  useEffect(() => {
    if (typeof window === "undefined") return;

    const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      setSupported(false);
      setError("Speech recognition not supported in this browser");
      return;
    }

    setSupported(true);
    const rec = new SpeechRecognitionCtor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-IN";

    rec.onstart = () => {
      setIsListening(true);
      setError(null);
    };

    rec.onend = () => {
      setIsListening(false);
    };

    rec.onerror = (e) => {
      setError(e.error);
      setIsListening(false);
    };

    rec.onresult = (e) => {
      let interim = "";
      let final = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) {
          final += e.results[i][0].transcript;
        } else {
          interim += e.results[i][0].transcript;
        }
      }
      setTranscript(interim);
      if (final) {
        setFinalTranscript((prev) => prev + " " + final);
        handleVoiceCommand(final.trim());
      }
    };

    setRecognition(rec);
    return () => rec.abort();
  }, []);

  const handleVoiceCommand = useCallback(
    async (text: string) => {
      const parsed = parseVoiceCommand(text);
      if (!parsed) {
        addMessage("assistant", `I didn't understand: "${text}". Try "help" for commands.`);
        return;
      }

      addMessage("user", text);

      // Execute command
      let response = "";
      switch (parsed.intent) {
        case "filter_critical":
          router.push("/dashboard?risk=Critical,High");
          response = "Showing critical and high risk tenders.";
          break;
        case "filter_medium":
          router.push("/dashboard?risk=Medium");
          response = "Showing medium risk tenders.";
          break;
        case "filter_low":
          router.push("/dashboard?risk=Low");
          response = "Showing low risk tenders.";
          break;
        case "open_graph":
          router.push("/graph");
          response = "Opening network graph.";
          break;
        case "open_dossier":
          if (parsed.entities.tenderId) {
            router.push(`/tender/${parsed.entities.tenderId}`);
            response = `Opening dossier for ${parsed.entities.tenderId}.`;
          } else {
            response = "Please specify a tender ID.";
          }
          break;
        case "explain_risk":
          if (parsed.entities.tenderId) {
            router.push(`/tender/${parsed.entities.tenderId}?tab=benign`);
            response = `Explaining risk for ${parsed.entities.tenderId}.`;
          } else {
            response = "Please specify a tender ID.";
          }
          break;
        case "validate_bid":
          if (parsed.entities.tenderId) {
            router.push(`/voice?mode=bidder&tender=${parsed.entities.tenderId}`);
            response = `Opening bid validation for ${parsed.entities.tenderId}.`;
          } else {
            response = "Please specify a tender ID.";
          }
          break;
        case "filter_department":
          if (parsed.entities.department) {
            router.push(`/dashboard?dept=${encodeURIComponent(parsed.entities.department)}`);
            response = `Filtering by ${parsed.entities.department}.`;
          } else {
            response = "Please specify a department.";
          }
          break;
        case "filter_fy":
          if (parsed.entities.fy) {
            router.push(`/dashboard?fy=${parsed.entities.fy}`);
            response = `Filtering by financial year ${parsed.entities.fy}.`;
          } else {
            response = "Please specify a financial year.";
          }
          break;
        case "reset_filters":
          router.push("/dashboard");
          response = "Filters cleared. Showing all tenders.";
          break;
        case "help":
          response = getHelpText();
          break;
        default:
          response = "Command recognized but not implemented yet.";
      }

      await speakResponse(response);
    },
    [router]
  );

  const speakResponse = async (text: string) => {
    setIsSpeaking(true);
    addMessage("assistant", text);
    try {
      await speakText(text);
    } catch (e) {
      console.error("TTS error:", e);
    }
    setIsSpeaking(false);
  };

  const addMessage = (role: "user" | "assistant", text: string) => {
    setMessages((prev) => [...prev, { role, text, timestamp: new Date() }]);
  };

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;
    const text = inputValue;
    setInputValue("");
    handleVoiceCommand(text);
  };

  const toggleListening = () => {
    if (!recognition) return;
    if (isListening) {
      recognition.stop();
    } else {
      setFinalTranscript("");
      setTranscript("");
      recognition.start();
    }
  };

  const clearHistory = () => {
    setMessages([]);
    setFinalTranscript("");
    setTranscript("");
  };

  const getHelpText = () => {
    const cmds = VOICE_COMMANDS.slice(0, 8).map((c) => c.patterns[0]).join(", ");
    return `Available commands: ${cmds}, and more. Say a tender ID like "PWD-2025-0842" to open its dossier.`;
  };

  // Quick command chips
  const quickCommands = [
    { label: "Critical Tenders", command: "show critical tenders" },
    { label: "Network Graph", command: "open graph" },
    { label: "Clear Filters", command: "reset filters" },
    { label: "Help", command: "help" },
  ];

  return (
    <Card className={cn("flex flex-col h-full", className)}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Command className="w-5 h-5 text-primary" />
            <CardTitle className="text-lg">Voice Copilot</CardTitle>
            <Badge variant="secondary" className="text-xs capitalize">
              {mode} mode
            </Badge>
          </div>
          {!supported && (
            <Badge variant="destructive" className="text-xs">
              <AlertCircle className="w-3 h-3 mr-1" />
              STT Unsupported
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col p-0">
        {/* Messages */}
        <ScrollArea className="flex-1 p-4 space-y-3">
          {messages.length === 0 && (
            <div className="text-center text-muted-foreground py-8">
              <Keyboard className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">Voice Copilot Ready</p>
              <p className="text-sm mt-1">
                Click the microphone or type a command below.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-1">
                {quickCommands.map((q) => (
                  <Button
                    key={q.label}
                    variant="outline"
                    size="sm"
                    className="text-xs"
                    onClick={() => handleVoiceCommand(q.command)}
                  >
                    {q.label}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg, i) => (
            <div
              key={i}
              className={cn(
                "flex gap-3 animate-in fade-in slide-in-from-bottom-2 duration-200",
                msg.role === "user" && "flex-row-reverse"
              )}
            >
              <div
                className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0",
                  msg.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted"
                )}
              >
                {msg.role === "user" ? (
                  <Mic className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </div>
              <div
                className={cn(
                  "max-w-[80%] rounded-2xl px-4 py-2 text-sm",
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground rounded-tr-none"
                    : "bg-muted rounded-tl-none"
                )}
              >
                {msg.text}
              </div>
            </div>
          ))}

          {/* Interim transcript */}
          {transcript && (
            <div className="flex gap-3 animate-in fade-in">
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                <Loader2 className="w-4 h-4 text-primary animate-spin" />
              </div>
              <div className="bg-primary/10 text-primary rounded-2xl px-4 py-2 text-sm border border-primary/20">
                {transcript}...
              </div>
            </div>
          )}
        </ScrollArea>

        {/* Error banner */}
        {error && (
          <div className="mx-4 mb-2 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
            <Button variant="ghost" size="icon" className="ml-auto h-6 w-6" onClick={() => setError(null)}>
              <X className="w-3 h-3" />
            </Button>
          </div>
        )}

        {/* Input Area */}
        <div className="border-t border-border/50 p-4 space-y-3">
          {/* Quick commands */}
          <div className="flex flex-wrap gap-2">
            {quickCommands.map((q) => (
              <Button
                key={q.label}
                variant="outline"
                size="sm"
                className="text-xs"
                onClick={() => handleVoiceCommand(q.command)}
              >
                {q.label}
              </Button>
            ))}
          </div>

          {/* Voice button + Text input */}
          <div className="flex items-center gap-3">
            <Button
              onClick={toggleListening}
              disabled={!supported || isSpeaking}
              size="lg"
              variant={isListening ? "destructive" : "default"}
              className="w-14 h-14 rounded-full flex-shrink-0"
              aria-label={isListening ? "Stop listening" : "Start listening"}
            >
              {isListening ? (
                <MicOff className="w-6 h-6 animate-pulse" />
              ) : (
                <Mic className="w-6 h-6" />
              )}
            </Button>

            <form onSubmit={handleTextSubmit} className="flex-1 flex items-center gap-2">
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Type a command or tender ID (e.g., PWD-2025-0842)..."
                className="flex-1 px-4 py-2 bg-background border border-border/50 rounded-lg text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                disabled={isSpeaking}
              />
              <Button type="submit" disabled={!inputValue.trim() || isSpeaking} size="sm">
                <Send className="w-4 h-4" />
              </Button>
            </form>

            <Button
              variant="ghost"
              size="icon"
              onClick={clearHistory}
              disabled={messages.length === 0}
              className="h-10 w-10"
              title="Clear history"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>

          {/* Status */}
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              {isListening ? "🎙️ Listening..." : isSpeaking ? "🔊 Speaking..." : "Ready"}
            </span>
            <span>
              {messages.length} messages
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Extend Window interface for SpeechRecognition
declare global {
  interface Window {
    SpeechRecognition: new () => SpeechRecognition;
    webkitSpeechRecognition: new () => SpeechRecognition;
  }
}