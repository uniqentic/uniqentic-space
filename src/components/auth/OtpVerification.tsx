"use client";

import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { Mail, ArrowRight, ArrowLeft } from "lucide-react";

interface OtpVerificationProps {
  email: string;
  title?: string;
  subtitle?: string;
  loading: boolean;
  error: string | null;
  onVerify: (code: string) => Promise<boolean>;
  onResend: () => Promise<void>;
  onBack: () => void;
}

const CODE_LENGTH = 6;

export default function OtpVerification({
  email,
  title = "Check your email",
  subtitle,
  loading,
  error,
  onVerify,
  onResend,
  onBack,
}: OtpVerificationProps) {
  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(""));
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  const handleChange = (index: number, value: string) => {
    const digit = value.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[index] = digit;
    setDigits(next);

    if (digit && index < CODE_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }

    if (next.every((d) => d) && next.join("").length === CODE_LENGTH) {
      onVerify(next.join(""));
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, CODE_LENGTH);
    if (!pasted) return;
    const next = Array(CODE_LENGTH).fill("");
    pasted.split("").forEach((d, i) => (next[i] = d));
    setDigits(next);
    if (pasted.length === CODE_LENGTH) {
      onVerify(pasted);
    } else {
      inputRefs.current[pasted.length]?.focus();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = digits.join("");
    if (code.length === CODE_LENGTH) onVerify(code);
  };

  const handleResend = async () => {
    setResending(true);
    setResent(false);
    setDigits(Array(CODE_LENGTH).fill(""));
    await onResend();
    setResending(false);
    setResent(true);
    inputRefs.current[0]?.focus();
    setTimeout(() => setResent(false), 4000);
  };

  return (
    <div className="glass glass-edge rounded-2xl p-8">
      <button
        onClick={onBack}
        className="flex items-center gap-1.5 text-xs text-muted hover:text-white transition-colors mb-6"
      >
        <ArrowLeft size={12} /> Back
      </button>

      <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center mb-4">
        <Mail size={22} className="text-blue-400" />
      </div>

      <h2 className="text-lg font-semibold text-white mb-1">{title}</h2>
      <p className="text-sm text-muted mb-6">
        {subtitle ?? (
          <>
            We sent a 6-digit code to <span className="text-white/80">{email}</span>
          </>
        )}
      </p>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="flex items-center justify-between gap-2">
          {digits.map((digit, i) => (
            <input
              key={i}
              ref={(el) => {
                inputRefs.current[i] = el;
              }}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={(e) => handleChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              onPaste={handlePaste}
              className="w-11 h-13 py-2.5 text-center text-lg font-semibold bg-white/[0.04] border border-border/50 rounded-xl text-white outline-none focus:border-blue-500/50 transition-colors"
            />
          ))}
        </div>

        {error && (
          <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="text-xs text-red-400">
            {error}
          </motion.p>
        )}
        {resent && (
          <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="text-xs text-emerald-400">
            A new code has been sent.
          </motion.p>
        )}

        <button
          type="submit"
          disabled={loading || digits.some((d) => !d)}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 brand-gradient rounded-xl text-white text-sm font-semibold shadow-lg shadow-blue-500/20 disabled:opacity-60 transition-glass"
        >
          {loading ? (
            <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }}>
              <ArrowRight size={16} />
            </motion.div>
          ) : (
            <>
              Verify
              <ArrowRight size={16} />
            </>
          )}
        </button>

        <p className="text-center text-xs text-muted">
          Didn&apos;t get a code?{" "}
          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="text-blue-400 hover:text-blue-300 font-medium transition-colors disabled:opacity-60"
          >
            {resending ? "Sending…" : "Resend code"}
          </button>
        </p>
      </form>
    </div>
  );
}
