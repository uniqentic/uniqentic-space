"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Mail, Lock, Eye, EyeOff, ArrowRight } from "lucide-react";
import { useAppStore } from "@/lib/store";
import OtpVerification from "@/components/auth/OtpVerification";

export default function LoginPage() {
  const router = useRouter();
  const { login, authError, pendingOtp, verifyOtp, resendOtp, cancelOtp, isAuthenticated, authLoading } = useAppStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isAuthenticated) router.push("/");
  }, [isAuthenticated, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email || !password) {
      setError("Please fill in all fields");
      return;
    }
    setLoading(true);
    try {
      const success = await login(email, password);
      if (!success) {
        setError(useAppStore.getState().authError || "Invalid email or password");
      }
    } catch (e: any) {
      setError(e.message || "Login failed. Please try again.");
    }
    setLoading(false);
  };

  if (pendingOtp?.purpose === "login") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg relative overflow-hidden">
        <div className="glow-blue" style={{ top: "-50px", left: "10%" }} />
        <div className="glow-violet" style={{ bottom: "-50px", right: "10%" }} />
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-md mx-4"
        >
          <div className="text-center mb-8">
            <div className="w-14 h-14 rounded-2xl brand-gradient flex items-center justify-center mx-auto mb-4 shadow-lg shadow-blue-500/20">
              <Mail size={28} className="text-white" />
            </div>
            <h1 className="text-2xl font-semibold text-white">Uniqentic Space</h1>
          </div>
          <OtpVerification
            email={pendingOtp.email}
            title="Two-factor verification"
            loading={authLoading}
            error={authError}
            onVerify={verifyOtp}
            onResend={resendOtp}
            onBack={cancelOtp}
          />
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg relative overflow-hidden">
      {/* Ambient glow */}
      <div className="glow-blue" style={{ top: "-50px", left: "10%" }} />
      <div className="glow-violet" style={{ bottom: "-50px", right: "10%" }} />
      <div className="glow-indigo" style={{ top: "40%", left: "60%" }} />

      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md mx-4"
      >
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl brand-gradient flex items-center justify-center mx-auto mb-4 shadow-lg shadow-blue-500/20">
            <Mail size={28} className="text-white" />
          </div>
          <h1 className="text-2xl font-semibold text-white">Uniqentic Space</h1>
          <p className="text-sm text-muted mt-1">Less Busy. More Business.</p>
        </div>

        {/* Login Card */}
        <div className="glass glass-edge rounded-2xl p-8">
          <h2 className="text-lg font-semibold text-white mb-1">Welcome back</h2>
          <p className="text-sm text-muted mb-6">Sign in to your account</p>

          {/* OAuth Buttons — Coming Soon */}
          <div className="grid grid-cols-2 gap-3 mb-6">
            <button disabled className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.04] border border-border/50 text-sm text-muted/50 cursor-not-allowed opacity-60">
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              Google
            </button>
            <button disabled className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.04] border border-border/50 text-sm text-muted/50 cursor-not-allowed opacity-60">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#00A4EF">
                <path d="M11.4 24H0V12.6h11.4V24zM24 24H12.6V12.6H24V24zM11.4 11.4H0V0h11.4v11.4zM24 11.4H12.6V0H24v11.4z" />
              </svg>
              Microsoft
            </button>
          </div>

          {/* Divider */}
          <div className="flex items-center gap-3 mb-6">
            <div className="flex-1 h-px bg-border/50" />
            <span className="text-xs text-muted/50">or continue with email</span>
            <div className="flex-1 h-px bg-border/50" />
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-xs text-muted block mb-1.5">Email address</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted/50" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-white/[0.04] border border-border/50 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white outline-none focus:border-blue-500/50 transition-colors placeholder-muted/40"
                  placeholder="you@company.com"
                />
              </div>
            </div>
            <div>
              <label className="text-xs text-muted block mb-1.5">Password</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted/50" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-white/[0.04] border border-border/50 rounded-xl pl-10 pr-10 py-2.5 text-sm text-white outline-none focus:border-blue-500/50 transition-colors placeholder-muted/40"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted/50 hover:text-muted transition-colors"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {(error || authError) && (
              <motion.p
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-xs text-red-400"
              >
                {error || authError}
              </motion.p>
            )}

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" className="w-3.5 h-3.5 rounded accent-blue-500" />
                <span className="text-xs text-muted">Remember me</span>
              </label>
              <button type="button" className="text-xs text-blue-400 hover:text-blue-300 transition-colors">
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 brand-gradient rounded-xl text-white text-sm font-semibold shadow-lg shadow-blue-500/20 disabled:opacity-60 transition-glass"
            >
              {loading ? (
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                >
                  <ArrowRight size={16} />
                </motion.div>
              ) : (
                <>
                  Sign In
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Signup link */}
        <p className="text-center text-sm text-muted mt-6">
          Don&apos;t have an account?{" "}
          <a href="/signup" className="text-blue-400 hover:text-blue-300 font-medium transition-colors">
            Create one
          </a>
        </p>
      </motion.div>
    </div>
  );
}
