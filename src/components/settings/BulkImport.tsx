"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Loader2,
  Download,
} from "lucide-react";

type Step = "upload" | "map" | "validate" | "import" | "done";

const steps: { id: Step; label: string }[] = [
  { id: "upload", label: "Upload" },
  { id: "map", label: "Map Columns" },
  { id: "validate", label: "Validate" },
  { id: "import", label: "Import" },
  { id: "done", label: "Done" },
];

const mockRows = [
  { name: "Sales — Priya", email: "priya@acme.com", status: "pass", reason: "" },
  { name: "Support — Raj", email: "raj@acme.com", status: "pass", reason: "" },
  { name: "Marketing — Alex", email: "alex@acme.com", status: "fail", reason: "Auth failed: invalid app password" },
  { name: "Sales — Jordan", email: "jordan@acme.com", status: "pass", reason: "" },
  { name: "Ops — Mike", email: "mike@acme.com", status: "fail", reason: "Host unreachable: smtp.acme.com" },
  { name: "Sales — Sarah", email: "sarah@acme.com", status: "pass", reason: "" },
];

export default function BulkImport() {
  const [currentStep, setCurrentStep] = useState<Step>("upload");
  const [progress, setProgress] = useState(0);

  const stepIndex = steps.findIndex((s) => s.id === currentStep);

  const handleUpload = () => {
    setCurrentStep("map");
  };

  const handleMap = () => {
    setCurrentStep("validate");
  };

  const handleValidate = () => {
    setCurrentStep("import");
    let p = 0;
    const interval = setInterval(() => {
      p += Math.random() * 15;
      if (p >= 100) {
        p = 100;
        clearInterval(interval);
        setTimeout(() => setCurrentStep("done"), 500);
      }
      setProgress(p);
    }, 200);
  };

  const handleReset = () => {
    setCurrentStep("upload");
    setProgress(0);
  };

  const passCount = mockRows.filter((r) => r.status === "pass").length;
  const failCount = mockRows.filter((r) => r.status === "fail").length;

  return (
    <div>
      <div className="mb-6">
        <h3 className="text-base font-semibold text-white">Bulk Mailbox Import</h3>
        <p className="text-xs text-muted mt-1">
          Import hundreds of mailboxes at once from an XLSX spreadsheet
        </p>
      </div>

      {/* Stepper */}
      <div className="flex items-center gap-2 mb-8">
        {steps.map((step, idx) => (
          <div key={step.id} className="flex items-center gap-2">
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium ${
                idx <= stepIndex
                  ? "brand-gradient text-white"
                  : "bg-white/[0.04] text-muted"
              }`}
            >
              <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] bg-white/20">
                {idx < stepIndex ? "✓" : idx + 1}
              </span>
              {step.label}
            </div>
            {idx < steps.length - 1 && (
              <ArrowRight size={12} className="text-muted/30" />
            )}
          </div>
        ))}
      </div>

      {/* Step Content */}
      <AnimatePresence mode="wait">
        {currentStep === "upload" && (
          <motion.div
            key="upload"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="glass-subtle glass-edge rounded-2xl p-8"
          >
            <div className="border-2 border-dashed border-border/50 rounded-2xl p-12 text-center hover:border-blue-500/30 transition-colors cursor-pointer">
              <Upload size={40} className="text-muted/40 mx-auto mb-4" />
              <p className="text-sm text-white font-medium mb-1">
                Drop your XLSX file here or click to browse
              </p>
              <p className="text-xs text-muted">
                Accepts .xlsx files with mailbox details
              </p>
              <button
                onClick={handleUpload}
                className="mt-4 px-4 py-2 brand-gradient rounded-xl text-white text-sm font-semibold"
              >
                Select File
              </button>
            </div>
            <div className="mt-4 flex items-center gap-2">
              <Download size={14} className="text-muted" />
              <button className="text-xs text-blue-400 hover:text-blue-300">
                Download template (XLSX)
              </button>
            </div>
          </motion.div>
        )}

        {currentStep === "map" && (
          <motion.div
            key="map"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <div className="glass-subtle glass-edge rounded-2xl p-6 mb-4">
              <h4 className="text-sm font-semibold text-white mb-3">Column Mapping</h4>
              <div className="text-xs text-muted mb-4">
                Columns auto-detected from your file. Adjust if needed.
              </div>
              <div className="grid grid-cols-2 gap-3">
                {["Name", "Email", "Auth Type", "Password", "IMAP Host", "IMAP Port", "SMTP Host", "SMTP Port"].map(
                  (col) => (
                    <div key={col} className="flex items-center gap-2">
                      <span className="text-xs text-muted w-24">{col}</span>
                      <span className="text-xs text-white">→</span>
                      <span className="text-xs text-blue-400">{col}</span>
                    </div>
                  )
                )}
              </div>
            </div>
            <button
              onClick={handleMap}
              className="px-4 py-2 brand-gradient rounded-xl text-white text-sm font-semibold"
            >
              Validate Connections
            </button>
          </motion.div>
        )}

        {currentStep === "validate" && (
          <motion.div
            key="validate"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <div className="glass-subtle glass-edge rounded-2xl p-6 mb-4">
              <h4 className="text-sm font-semibold text-white mb-3">Validation Preview</h4>
              <div className="space-y-2">
                {mockRows.map((row, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-3 px-3 py-2 rounded-xl bg-white/[0.02]"
                  >
                    {row.status === "pass" ? (
                      <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle size={16} className="text-red-400 shrink-0" />
                    )}
                    <span className="text-sm text-white">{row.name}</span>
                    <span className="text-xs text-muted">{row.email}</span>
                    {row.reason && (
                      <span className="text-xs text-red-400 ml-auto">{row.reason}</span>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-4 mt-4 text-xs text-muted">
                <span className="text-emerald-400">{passCount} passed</span>
                <span className="text-red-400">{failCount} failed</span>
              </div>
            </div>
            <button
              onClick={handleValidate}
              className="px-4 py-2 brand-gradient rounded-xl text-white text-sm font-semibold"
            >
              Import {passCount} Valid Mailboxes
            </button>
          </motion.div>
        )}

        {currentStep === "import" && (
          <motion.div
            key="import"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="glass-subtle glass-edge rounded-2xl p-8 text-center"
          >
            <Loader2 size={32} className="text-blue-400 mx-auto mb-4 animate-spin" />
            <p className="text-sm text-white font-medium">Importing mailboxes…</p>
            <p className="text-xs text-muted mt-1">{Math.round(progress)}%</p>
            <div className="w-full h-2 bg-white/[0.06] rounded-full mt-3 overflow-hidden">
              <motion.div
                className="h-full brand-gradient rounded-full"
                style={{ width: `${progress}%` }}
              />
            </div>
          </motion.div>
        )}

        {currentStep === "done" && (
          <motion.div
            key="done"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="glass-subtle glass-edge rounded-2xl p-8 text-center"
          >
            <CheckCircle2 size={40} className="text-emerald-400 mx-auto mb-4" />
            <p className="text-sm text-white font-medium">Import Complete!</p>
            <p className="text-xs text-muted mt-1">
              {passCount} mailboxes imported successfully, {failCount} failed
            </p>
            <button
              onClick={handleReset}
              className="mt-4 px-4 py-2 brand-gradient rounded-xl text-white text-sm font-semibold"
            >
              Import More
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
