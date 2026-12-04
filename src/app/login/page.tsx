"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Landmark,
  LayoutDashboard,
  Megaphone,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
  Store,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth, type AuthenticatedRole } from "@/lib/auth-context";

function safeNextPath(candidate: string | null, role: AuthenticatedRole) {
  if (candidate?.startsWith("/") && !candidate.startsWith("//")) return candidate;
  return role === "government" ? "/dashboard" : "/bidder";
}

const UPPER_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWER_CHARS = "abcdefghjkmnpqrstuvwxyz";
const DIGIT_CHARS = "23456789";

function generateMixedCaseCode(): string {
  const pick = (pool: string) => pool[Math.floor(Math.random() * pool.length)];
  const chars = [
    pick(UPPER_CHARS),
    pick(UPPER_CHARS),
    pick(LOWER_CHARS),
    pick(LOWER_CHARS),
    pick(DIGIT_CHARS),
    pick(DIGIT_CHARS),
  ];
  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

function LoginPortal() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signIn, signInDemo, storageError } = useAuth();
  const [activeRole, setActiveRole] = useState<AuthenticatedRole>(searchParams.get("role") === "bidder" ? "bidder" : "government");
  const [identifier, setIdentifier] = useState("");
  const [passcode, setPasscode] = useState("");
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [captchaCode, setCaptchaCode] = useState("K7mP2x");
  const [formError, setFormError] = useState("");

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!identifier.trim() || !passcode.trim()) {
      setFormError("Enter your ID and passcode, or use a demo sign-in.");
      return;
    }
    if (captchaAnswer.trim() !== captchaCode) {
      setFormError("The verification code does not match (check upper/lower case). Try again.");
      return;
    }
    setFormError("");
    signIn(activeRole, identifier);
    router.replace(safeNextPath(searchParams.get("next"), activeRole));
  };

  const demoLogin = (role: AuthenticatedRole) => {
    signInDemo(role);
    router.replace(safeNextPath(searchParams.get("next"), role));
  };

  const refreshCaptcha = () => {
    setCaptchaCode(generateMixedCaseCode());
    setCaptchaAnswer("");
    setFormError("");
  };

  return (
    <main
      className="relative isolate min-h-screen overflow-hidden bg-[#071927] text-white"
      style={{ fontFamily: "var(--font-geist-sans), Arial, sans-serif" }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/images/vidhana-soudha-karnataka.jpg')" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-[#061522]/75 via-[#061522]/35 to-[#061522]/85"
      />

      <div className="relative z-10 flex min-h-screen flex-col">
        <div className="flex min-h-8 items-center justify-center gap-2 bg-[#fff3cf] px-4 py-1 text-center text-xs font-semibold text-[#9b3432] sm:text-sm">
          <Megaphone className="size-4 shrink-0" aria-hidden="true" />
          <span>Notice / ಸೂಚನೆ: Demo sign-ins are available for evaluation.</span>
        </div>

        <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col px-4 pb-5 pt-5 sm:px-7 sm:pt-6 lg:px-9">
          <header className="flex items-center justify-between">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-[#5b202b]/90 px-5 py-2 text-sm font-semibold italic text-white shadow-lg transition hover:bg-[#73303a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <LayoutDashboard className="size-4" aria-hidden="true" />
              Dashboard
            </Link>
            <Badge className="hidden border border-white/15 bg-slate-950/30 px-3 py-1 text-slate-100 hover:bg-slate-950/30 sm:inline-flex">
              <Landmark className="mr-1.5 size-3.5 text-amber-200" aria-hidden="true" />
              Government of Karnataka
            </Badge>
          </header>

          <div className="flex flex-1 items-center justify-center py-7 lg:justify-end lg:py-2">
            <div className="grid w-full max-w-[1180px] items-center gap-8 lg:grid-cols-[minmax(0,1fr)_410px] xl:gap-14">
              <section className="hidden max-w-xl self-start pt-8 lg:block">
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-amber-200/90">
                  ಕರ್ನಾಟಕ ಸರ್ಕಾರ · Public Procurement
                </p>
                <h1 className="mt-4 max-w-md text-4xl font-semibold leading-tight tracking-tight text-white drop-shadow-lg xl:text-5xl">
                  Transparent procurement.
                  <span className="mt-1 block text-slate-200">Accountable delivery.</span>
                </h1>
                <p className="mt-4 max-w-md text-base leading-7 text-slate-300">
                  SATARKA AI · Public Procurement &amp; Social Audit Portal
                </p>
                <Link
                  href="/citizen"
                  className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-amber-100 transition hover:text-white"
                >
                  Continue to citizen reporting <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </section>

              <Card className="mx-auto w-full max-w-[430px] overflow-hidden rounded-xl border border-white/20 bg-[#253d4a]/80 text-white shadow-2xl shadow-black/35 backdrop-blur-xl lg:mx-0">
                <CardContent className="p-5 sm:p-7">
                  <div className="mb-5 text-center">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-100/80">SATARKA AI · ಕರ್ನಾಟಕ ಸರ್ಕಾರ</p>
                    <h2 className="mt-1 text-3xl font-bold tracking-wide text-[#ffe0a2]">LOGIN</h2>
                    <p className="mt-1 text-xs text-slate-300">Public Procurement &amp; Social Audit Portal</p>
                  </div>

                  <Tabs
                    value={activeRole}
                    onValueChange={(value) => {
                      if (value) {
                        setActiveRole(value as AuthenticatedRole);
                        setFormError("");
                      }
                    }}
                  >
                    <TabsList className="grid h-auto w-full grid-cols-2 rounded-lg border border-white/15 bg-slate-950/25 p-1">
                      <TabsTrigger
                        value="government"
                        className="gap-1.5 py-2 text-xs text-slate-200 data-[state=active]:bg-white/15 data-[state=active]:text-white sm:text-sm"
                      >
                        <ShieldCheck className="size-4" aria-hidden="true" /> Government
                      </TabsTrigger>
                      <TabsTrigger
                        value="bidder"
                        className="gap-1.5 py-2 text-xs text-slate-200 data-[state=active]:bg-white/15 data-[state=active]:text-white sm:text-sm"
                      >
                        <Store className="size-4" aria-hidden="true" /> Bidder / Vendor
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="government" className="mt-5">
                      <LoginForm
                        activeRole="government"
                        identifier={identifier}
                        passcode={passcode}
                        captchaAnswer={captchaAnswer}
                        captchaCode={captchaCode}
                        formError={formError}
                        setIdentifier={setIdentifier}
                        setPasscode={setPasscode}
                        setCaptchaAnswer={setCaptchaAnswer}
                        onRefreshCaptcha={refreshCaptcha}
                        onSubmit={submit}
                        onDemo={() => demoLogin("government")}
                      />
                    </TabsContent>
                    <TabsContent value="bidder" className="mt-5">
                      <LoginForm
                        activeRole="bidder"
                        identifier={identifier}
                        passcode={passcode}
                        captchaAnswer={captchaAnswer}
                        captchaCode={captchaCode}
                        formError={formError}
                        setIdentifier={setIdentifier}
                        setPasscode={setPasscode}
                        setCaptchaAnswer={setCaptchaAnswer}
                        onRefreshCaptcha={refreshCaptcha}
                        onSubmit={submit}
                        onDemo={() => demoLogin("bidder")}
                      />
                    </TabsContent>
                  </Tabs>

                  {storageError && (
                    <p role="alert" className="mt-4 rounded-md bg-amber-100 p-3 text-xs text-amber-950">
                      {storageError}
                    </p>
                  )}
                  <p className="mt-4 text-center text-[11px] leading-5 text-slate-300">
                    Demo access runs locally in this browser. No external authentication service is contacted.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>

          <footer className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-white/10 pt-3 text-center text-xs text-slate-300 sm:justify-between">
            <span>Government of Karnataka · Public Procurement &amp; Social Audit Portal</span>
            <Link href="/citizen" className="inline-flex items-center gap-1.5 font-medium text-amber-100 hover:text-white">
              Public reporting <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </footer>
        </div>
      </div>

      <Link
        href="/voice"
        className="fixed bottom-5 left-5 z-20 hidden items-center gap-2 rounded-full bg-[#087cf0] px-5 py-3 text-sm font-bold text-white shadow-xl shadow-black/30 transition hover:bg-blue-500 md:inline-flex"
      >
        <PhoneCall className="size-5" aria-hidden="true" />
        Ask Me
      </Link>
    </main>
  );
}

function LoginForm({
  activeRole,
  identifier,
  passcode,
  captchaAnswer,
  captchaCode,
  formError,
  setIdentifier,
  setPasscode,
  setCaptchaAnswer,
  onRefreshCaptcha,
  onSubmit,
  onDemo,
}: {
  activeRole: AuthenticatedRole;
  identifier: string;
  passcode: string;
  captchaAnswer: string;
  captchaCode: string;
  formError: string;
  setIdentifier: (value: string) => void;
  setPasscode: (value: string) => void;
  setCaptchaAnswer: (value: string) => void;
  onRefreshCaptcha: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onDemo: () => void;
}) {
  const government = activeRole === "government";
  const [showPasscode, setShowPasscode] = useState(false);
  const idLabel = government ? "User name / Employee ID" : "GSTIN / Vendor ID";

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor={`${activeRole}-identifier`} className="mb-1.5 block text-sm italic text-slate-200">
          {idLabel}
        </label>
        <Input
          id={`${activeRole}-identifier`}
          autoComplete="username"
          placeholder={government ? "e.g. KA-VIG-2041" : "e.g. 29AABCU9603R1ZM"}
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
          className="h-10 rounded-none border-white bg-white text-slate-950 placeholder:text-slate-500 focus-visible:border-sky-400 focus-visible:ring-sky-400/40"
        />
      </div>

      <div>
        <label htmlFor={`${activeRole}-passcode`} className="mb-1.5 block text-sm italic text-slate-200">
          Password
        </label>
        <div className="relative">
          <Input
            id={`${activeRole}-passcode`}
            type={showPasscode ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your password"
            value={passcode}
            onChange={(event) => setPasscode(event.target.value)}
            className="h-10 rounded-none border-white bg-white pr-11 text-slate-950 placeholder:text-slate-500 focus-visible:border-sky-400 focus-visible:ring-sky-400/40"
          />
          <button
            type="button"
            onClick={() => setShowPasscode((visible) => !visible)}
            aria-label={showPasscode ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 inline-flex w-10 items-center justify-center text-slate-600 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-500"
          >
            {showPasscode ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </div>

      <div>
        <label htmlFor={`${activeRole}-captcha`} className="mb-1.5 block text-sm italic text-slate-200">
          Verification (case-sensitive)
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            id={`${activeRole}-captcha`}
            inputMode="text"
            autoComplete="off"
            placeholder="Enter code"
            value={captchaAnswer}
            onChange={(event) => setCaptchaAnswer(event.target.value)}
            className="h-10 min-w-0 flex-1 rounded-none border-white bg-white font-mono text-slate-950 placeholder:font-sans placeholder:text-slate-500 focus-visible:border-sky-400 focus-visible:ring-sky-400/40"
          />
          <span
            aria-label={`Verification code: ${captchaCode.split("").join(" ")}`}
            className="relative inline-flex h-10 min-w-[118px] select-none items-center justify-center overflow-hidden rounded-md border border-slate-300 bg-gradient-to-br from-slate-100 via-amber-50 to-slate-200 px-3 font-mono text-lg font-bold tracking-[0.2em] text-slate-900 shadow-inner"
          >
            <span aria-hidden="true" className="pointer-events-none absolute inset-x-1 top-1/2 h-[1.5px] -rotate-6 bg-slate-500/35" />
            {captchaCode}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onRefreshCaptcha}
            aria-label="Refresh verification code"
            className="text-sky-200 hover:bg-white/10 hover:text-white"
          >
            <RefreshCw className="size-5" />
          </Button>
        </div>
      </div>

      {formError && (
        <p role="alert" className="rounded-md border border-red-300/30 bg-red-950/35 px-3 py-2 text-sm text-red-100">
          {formError}
        </p>
      )}

      <Button type="submit" className="h-10 w-full rounded-none bg-[#0879b8] text-white hover:bg-[#0a91d4]">
        Sign in
      </Button>

      <div className="relative py-1 text-center text-xs text-slate-300">
        <span className="bg-[#263e4b] px-2">or use the demo account</span>
        <span className="absolute left-0 right-0 top-1/2 -z-10 border-t border-white/15" />
      </div>
      <Button
        type="button"
        variant="outline"
        onClick={onDemo}
        className="h-10 w-full border-white/30 bg-white/5 text-white hover:bg-white/15 hover:text-white"
      >
        {government ? "Demo Govt Auditor Sign-In" : "Demo Registered Bidder Sign-In"}
      </Button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-[#071927] text-sm text-white">Loading sign-in…</div>}>
      <LoginPortal />
    </Suspense>
  );
}
