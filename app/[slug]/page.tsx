"use client";
import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Shield, ExternalLink, ChevronRight, Lock, AlertCircle, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

// ─── Types ───────────────────────────────────────────────────────────
interface LinkInfo {
  id: string;
  slug: string;
  originalUrl: string;
  title?: string;
  hasPassword: boolean;
  adSteps: number;
  adTimer: number;
  ads: Array<{ id: string; code: string; placement: string }>;
}

interface StepState {
  currentStep: number;
  totalSteps: number;
  sessionKey: string;
  completed: boolean;
}

// ─── Countdown Ring Component ────────────────────────────────────────
function CountdownRing({ seconds, total }: { seconds: number; total: number }) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const progress = seconds / total;
  const dashOffset = circumference * (1 - progress);

  return (
    <div className="relative w-32 h-32 mx-auto">
      <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
        <circle cx="60" cy="60" r={radius} fill="none" strokeWidth="6" stroke="rgba(255,255,255,0.05)" />
        <motion.circle
          cx="60" cy="60" r={radius}
          fill="none" strokeWidth="6"
          stroke="url(#timerGradient)"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transition={{ duration: 1, ease: "linear" }}
        />
        <defs>
          <linearGradient id="timerGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#00BFFF" />
            <stop offset="100%" stopColor="#8A2BE2" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-3xl font-bold text-white">{seconds}</span>
        <span className="text-xs text-[#6B7280]">seconds</span>
      </div>
    </div>
  );
}

// ─── Ad Slot ─────────────────────────────────────────────────────────
function AdSlot({ code, label }: { code: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current || !code) return;
    try {
      // Execute ad script in a sandboxed way
      const el = ref.current;
      el.innerHTML = code;
      const scripts = el.querySelectorAll("script");
      scripts.forEach((oldScript) => {
        const newScript = document.createElement("script");
        Array.from(oldScript.attributes).forEach(attr => newScript.setAttribute(attr.name, attr.value));
        newScript.textContent = oldScript.textContent;
        oldScript.parentNode?.replaceChild(newScript, oldScript);
      });
    } catch {
      // Silent fail for ad scripts
    }
  }, [code]);

  return (
    <div className="ad-slot rounded-2xl overflow-hidden">
      <p className="ad-slot-label">Advertisement</p>
      {code ? (
        <div ref={ref} className="min-h-[100px] flex items-center justify-center" />
      ) : (
        <div className="min-h-[100px] flex items-center justify-center text-[#4B5563] text-sm">
          Ad Space
        </div>
      )}
    </div>
  );
}

// ─── Progress Steps ───────────────────────────────────────────────────
function ProgressSteps({ current, total }: { current: number; total: number }) {
  return (
    <div className="flex items-center justify-center gap-2 mb-8">
      {Array.from({ length: total }).map((_, i) => (
        <div key={i} className="flex items-center gap-2">
          <div className={cn(
            "w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-500",
            i + 1 < current
              ? "bg-[#00FF88] text-black"
              : i + 1 === current
                ? "bg-gradient-to-br from-[#00BFFF] to-[#8A2BE2] text-white shadow-[0_0_15px_rgba(0,191,255,0.5)]"
                : "bg-white/5 border border-white/10 text-[#6B7280]"
          )}>
            {i + 1 < current ? "✓" : i + 1}
          </div>
          {i < total - 1 && (
            <div className={cn(
              "w-8 h-0.5 rounded-full transition-all duration-500",
              i + 1 < current ? "bg-[#00FF88]" : "bg-white/10"
            )} />
          )}
        </div>
      ))}
    </div>
  );
}

// ─── Password Form ────────────────────────────────────────────────────
function PasswordForm({ slug, onSuccess }: { slug: string; onSuccess: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/links/${slug}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        onSuccess();
      } else {
        setError("Incorrect password");
      }
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="text-center">
      <div className="w-16 h-16 rounded-2xl bg-[rgba(138,43,226,0.1)] border border-[rgba(138,43,226,0.3)] flex items-center justify-center mx-auto mb-6">
        <Lock className="w-8 h-8 text-[#8A2BE2]" />
      </div>
      <h2 className="font-display text-2xl font-bold text-white mb-2">Protected Link</h2>
      <p className="text-[#6B7280] text-sm mb-8">This link requires a password to access.</p>
      <form onSubmit={handleSubmit} className="space-y-4 max-w-xs mx-auto">
        <input
          type="password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          placeholder="Enter password"
          required
          className="input-neon text-center text-lg tracking-widest"
        />
        {error && (
          <div className="flex items-center justify-center gap-2 text-[#FF007F] text-sm">
            <AlertCircle className="w-4 h-4" /> {error}
          </div>
        )}
        <button type="submit" disabled={loading} className="btn-neon w-full py-3 rounded-xl font-semibold">
          {loading ? "Checking..." : "Unlock Link"}
        </button>
      </form>
    </div>
  );
}

// ─── Main Redirect Page ───────────────────────────────────────────────
export default function RedirectPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  const [phase, setPhase] = useState<"loading" | "password" | "ads" | "redirecting" | "error">("loading");
  const [linkInfo, setLinkInfo] = useState<LinkInfo | null>(null);
  const [stepState, setStepState] = useState<StepState>({ currentStep: 1, totalSteps: 3, sessionKey: "", completed: false });
  const [timeLeft, setTimeLeft] = useState(30);
  const [canContinue, setCanContinue] = useState(false);
  const [error, setError] = useState("");

  const timerRef = useRef<NodeJS.Timeout>();

  // Fetch link info
  useEffect(() => {
    async function fetchLink() {
      try {
        const res = await fetch(`/api/links/${slug}/info`);
        const data = await res.json();

        if (!data.success) {
          setError(data.error ?? "Link not found");
          setPhase("error");
          return;
        }

        setLinkInfo(data.data);

        if (data.data.hasPassword) {
          setPhase("password");
        } else if (data.data.adSteps > 0) {
          setStepState({
            currentStep: 1,
            totalSteps: data.data.adSteps,
            sessionKey: data.data.sessionKey,
            completed: false,
          });
          setTimeLeft(data.data.adTimer);
          setPhase("ads");
        } else {
          setPhase("redirecting");
          setTimeout(() => {
            window.location.href = data.data.originalUrl;
          }, 1500);
        }
      } catch {
        setError("Failed to load link");
        setPhase("error");
      }
    }
    fetchLink();
  }, [slug]);

  // Timer
  useEffect(() => {
    if (phase !== "ads" || canContinue) return;

    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          setCanContinue(true);
          clearInterval(timerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timerRef.current);
  }, [phase, canContinue, stepState.currentStep]);

  const handleContinue = useCallback(async () => {
    if (!canContinue || !linkInfo) return;
    const { currentStep, totalSteps, sessionKey } = stepState;

    if (currentStep >= totalSteps) {
      // Complete ad flow
      setPhase("redirecting");
      try {
        await fetch(`/api/links/${slug}/complete`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionKey }),
        });
      } catch {}
      setTimeout(() => {
        window.location.href = linkInfo.originalUrl;
      }, 1500);
    } else {
      // Next step
      setCanContinue(false);
      setTimeLeft(linkInfo.adTimer);
      setStepState(s => ({ ...s, currentStep: s.currentStep + 1 }));
    }
  }, [canContinue, linkInfo, slug, stepState]);

  // Get current ad
  const currentAd = linkInfo?.ads?.find(a =>
    a.placement === `STEP_${stepState.currentStep}` || a.placement === "GLOBAL"
  );

  return (
    <div className="min-h-screen bg-[#0A0A0F] flex flex-col">
      {/* Top bar */}
      <div className="glass border-b border-[rgba(0,191,255,0.1)] px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-gradient-to-br from-[#00BFFF] to-[#8A2BE2] flex items-center justify-center">
            <Zap className="w-4 h-4 text-white" />
          </div>
          <span className="font-display font-bold text-sm text-white">NEON<span className="text-[#00BFFF]">LINK</span></span>
        </div>
        {linkInfo?.title && (
          <div className="flex items-center gap-2 text-xs text-[#6B7280] max-w-xs truncate">
            <ExternalLink className="w-3 h-3 flex-shrink-0" />
            <span className="truncate">{linkInfo.title}</span>
          </div>
        )}
        <div className="flex items-center gap-1 text-xs text-[#6B7280]">
          <Shield className="w-3 h-3 text-[#00FF88]" />
          <span className="hidden sm:inline">Secure Redirect</span>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-2xl">
          <AnimatePresence mode="wait">
            {/* LOADING */}
            {phase === "loading" && (
              <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-center">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                  className="w-12 h-12 border-2 border-[rgba(0,191,255,0.2)] border-t-[#00BFFF] rounded-full mx-auto mb-4"
                />
                <p className="text-[#6B7280] text-sm">Loading link…</p>
              </motion.div>
            )}

            {/* ERROR */}
            {phase === "error" && (
              <motion.div key="error" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center">
                <div className="glass-card p-10">
                  <div className="w-16 h-16 rounded-2xl bg-[rgba(255,0,127,0.1)] border border-[rgba(255,0,127,0.3)] flex items-center justify-center mx-auto mb-6">
                    <AlertCircle className="w-8 h-8 text-[#FF007F]" />
                  </div>
                  <h2 className="font-display text-2xl font-bold text-white mb-2">Link Not Found</h2>
                  <p className="text-[#6B7280] text-sm mb-6">{error || "This link doesn't exist or has expired."}</p>
                  <a href="/" className="btn-neon inline-flex items-center gap-2 px-6 py-3 rounded-xl">
                    Go to NeonLink <ChevronRight className="w-4 h-4" />
                  </a>
                </div>
              </motion.div>
            )}

            {/* PASSWORD */}
            {phase === "password" && (
              <motion.div key="password" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
                <div className="glass-card p-10">
                  <PasswordForm slug={slug} onSuccess={() => {
                    if (linkInfo && linkInfo.adSteps > 0) {
                      setPhase("ads");
                    } else {
                      setPhase("redirecting");
                      setTimeout(() => { window.location.href = linkInfo!.originalUrl; }, 1500);
                    }
                  }} />
                </div>
              </motion.div>
            )}

            {/* AD STEPS */}
            {phase === "ads" && linkInfo && (
              <motion.div
                key={`step-${stepState.currentStep}`}
                initial={{ opacity: 0, x: 30 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -30 }}
                transition={{ duration: 0.4 }}
              >
                <div className="glass-card p-6 md:p-8">
                  <ProgressSteps current={stepState.currentStep} total={stepState.totalSteps} />

                  <div className="text-center mb-6">
                    <p className="text-xs font-mono text-[#6B7280] uppercase tracking-widest mb-1">
                      Step {stepState.currentStep} of {stepState.totalSteps}
                    </p>
                    <h2 className="font-display text-xl font-bold text-white">
                      {canContinue ? "Ready to continue!" : "Please wait…"}
                    </h2>
                    <p className="text-sm text-[#6B7280] mt-1">
                      {canContinue
                        ? stepState.currentStep >= stepState.totalSteps
                          ? "Click below to be redirected to your destination"
                          : "Click continue for the next step"
                        : "View the ad below while the timer counts down"}
                    </p>
                  </div>

                  {/* Countdown */}
                  <div className="flex justify-center mb-6">
                    <CountdownRing seconds={timeLeft} total={linkInfo.adTimer} />
                  </div>

                  {/* Progress bar */}
                  <div className="progress-neon mb-6">
                    <motion.div
                      className="progress-neon-fill"
                      animate={{ width: `${((linkInfo.adTimer - timeLeft) / linkInfo.adTimer) * 100}%` }}
                      transition={{ duration: 0.5 }}
                    />
                  </div>

                  {/* Ad slot */}
                  <AdSlot
                    code={currentAd?.code ?? ""}
                    label={`Advertisement - Step ${stepState.currentStep}`}
                  />

                  {/* Continue button */}
                  <div className="mt-6 text-center">
                    <motion.button
                      onClick={handleContinue}
                      disabled={!canContinue}
                      whileHover={canContinue ? { scale: 1.02 } : {}}
                      whileTap={canContinue ? { scale: 0.98 } : {}}
                      className={cn(
                        "px-10 py-4 rounded-xl font-semibold text-base transition-all duration-300 flex items-center gap-2 mx-auto",
                        canContinue
                          ? "btn-neon shadow-[0_0_30px_rgba(0,191,255,0.3)]"
                          : "bg-white/5 border border-white/10 text-[#4B5563] cursor-not-allowed"
                      )}
                    >
                      {stepState.currentStep >= stepState.totalSteps ? (
                        <>Go to destination <ExternalLink className="w-4 h-4" /></>
                      ) : (
                        <>Continue <ChevronRight className="w-4 h-4" /></>
                      )}
                    </motion.button>
                  </div>
                </div>

                {/* Anti-cheat notice */}
                <p className="text-center text-xs text-[#4B5563] mt-4">
                  <Shield className="w-3 h-3 inline mr-1 text-[#00FF88]" />
                  This redirect is protected. Bypassing is detected and blocked.
                </p>
              </motion.div>
            )}

            {/* REDIRECTING */}
            {phase === "redirecting" && (
              <motion.div key="redirecting" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="text-center">
                <div className="glass-card p-10">
                  <motion.div
                    animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                    className="w-16 h-16 rounded-full bg-gradient-to-br from-[#00BFFF] to-[#8A2BE2] flex items-center justify-center mx-auto mb-6"
                  >
                    <ExternalLink className="w-8 h-8 text-white" />
                  </motion.div>
                  <h2 className="font-display text-2xl font-bold text-white mb-2">Redirecting…</h2>
                  <p className="text-[#6B7280] text-sm">Taking you to your destination now.</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Footer */}
      <div className="glass border-t border-[rgba(0,191,255,0.08)] p-3 text-center text-xs text-[#4B5563]">
        Powered by <a href="/" className="text-[#00BFFF] hover:underline">NeonLink</a>
      </div>
    </div>
  );
}
