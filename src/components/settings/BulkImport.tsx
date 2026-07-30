"use client";

import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Upload,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Loader2,
  Download,
} from "lucide-react";
import { useAppStore } from "@/lib/store";

type Step = "upload" | "preview" | "importing" | "done";

const steps: { id: Step; label: string }[] = [
  { id: "upload", label: "Upload" },
  { id: "preview", label: "Preview" },
  { id: "importing", label: "Import" },
  { id: "done", label: "Done" },
];

interface ParsedRow {
  displayName: string;
  email: string;
  imapHost: string;
  imapPort?: number;
  smtpHost: string;
  smtpPort?: number;
  authType?: string;
  password?: string;
}

interface ImportResult {
  email: string;
  success: boolean;
  mailboxId?: string;
  error?: string;
}

export default function BulkImport() {
  const { createMailbox } = useAppStore();
  const [currentStep, setCurrentStep] = useState<Step>("upload");
  const [progress, setProgress] = useState(0);
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [results, setResults] = useState<ImportResult[]>([]);
  const [fileError, setFileError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const stepIndex = steps.findIndex((s) => s.id === currentStep);

  const parseCSVText = (text: string): ParsedRow[] => {
    const lines = text.trim().split("\n");
    if (lines.length < 2) return [];
    const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
    return lines.slice(1).map((line) => {
      const values = line.split(",").map((v) => v.trim());
      const row: any = {};
      headers.forEach((h, i) => {
        row[h] = values[i] || "";
      });
      return {
        displayName: row.displayname || row.name || "",
        email: row.email || "",
        imapHost: row.imaphost || row.imap_host || "",
        imapPort: row.imapport ? parseInt(row.imapport) : 993,
        smtpHost: row.smtphost || row.smtp_host || "",
        smtpPort: row.smtpport ? parseInt(row.smtpport) : 465,
        authType: row.authtype || row.auth_type || "PASSWORD",
        password: row.password || "",
      } as ParsedRow;
    }).filter((r) => r.email && r.displayName && r.imapHost && r.smtpHost);
  };

  const handleFileUpload = () => {
    const file = fileRef.current?.files?.[0];
    if (!file) return;

    setFileError("");
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const rows = parseCSVText(text);
      if (rows.length === 0) {
        setFileError("No valid rows found. CSV must have columns: displayName, email, imapHost, smtpHost");
        return;
      }
      setParsedRows(rows);
      setCurrentStep("preview");
    };
    reader.onerror = () => {
      setFileError("Failed to read file");
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    setCurrentStep("importing");
    setProgress(0);
    const importResults: ImportResult[] = [];

    for (let i = 0; i < parsedRows.length; i++) {
      const row = parsedRows[i];
      try {
        await createMailbox(row);
        importResults.push({ email: row.email, success: true });
      } catch (err: any) {
        importResults.push({ email: row.email, success: false, error: err.message || "Import failed" });
      }
      setProgress(((i + 1) / parsedRows.length) * 100);
    }

    setResults(importResults);
    setCurrentStep("done");
  };

  const handleReset = () => {
    setCurrentStep("upload");
    setProgress(0);
    setParsedRows([]);
    setResults([]);
    setFileError("");
    if (fileRef.current) fileRef.current.value = "";
  };

  const passCount = results.filter((r) => r.success).length;
  const failCount = results.filter((r) => !r.success).length;

  const TEMPLATE_CSV = `displayName,email,imapHost,imapPort,smtpHost,smtpPort,authType,password
Sales — Priya,priya@acme.com,imap.gmail.com,993,smtp.gmail.com,465,PASSWORD,your_app_password
Support — Raj,support@acme.com,imap.outlook.com,993,smtp.outlook.com,587,PASSWORD,your_password`;

  return (
    <div>
      <div className="mb-6">
        <h3 className="text-base font-semibold text-white">Bulk Mailbox Import</h3>
        <p className="text-xs text-muted mt-1">
          Import mailboxes from a CSV file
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
            <div className="border-2 border-dashed border-border/50 rounded-2xl p-12 text-center hover:border-blue-500/30 transition-colors cursor-pointer"
              onClick={() => fileRef.current?.click()}
            >
              <Upload size={40} className="text-muted/40 mx-auto mb-4" />
              <p className="text-sm text-white font-medium mb-1">
                Drop your CSV file here or click to browse
              </p>
              <p className="text-xs text-muted">
                CSV columns: displayName, email, imapHost, smtpHost (minimum)
              </p>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                onClick={() => fileRef.current?.click()}
                className="mt-4 px-4 py-2 brand-gradient rounded-xl text-white text-sm font-semibold"
              >
                Select File
              </button>
            </div>
            {fileError && (
              <p className="text-xs text-red-400 mt-3">{fileError}</p>
            )}
            <div className="mt-4 flex items-center gap-2">
              <Download size={14} className="text-muted" />
              <button
                onClick={() => {
                  const blob = new Blob([TEMPLATE_CSV], { type: "text/csv" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "mailbox-template.csv";
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="text-xs text-blue-400 hover:text-blue-300"
              >
                Download CSV template
              </button>
            </div>
          </motion.div>
        )}

        {currentStep === "preview" && (
          <motion.div
            key="preview"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="glass-subtle glass-edge rounded-2xl p-6 mb-4"
          >
            <h4 className="text-sm font-semibold text-white mb-3">Preview ({parsedRows.length} mailboxes)</h4>
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {parsedRows.map((row, i) => (
                <div key={i} className="flex items-center gap-3 px-3 py-2 rounded-xl bg-white/[0.02]">
                  <div className="w-7 h-7 rounded-full brand-gradient flex items-center justify-center text-white text-[10px] shrink-0">
                    {row.displayName[0]}
                  </div>
                  <span className="text-sm text-white">{row.displayName}</span>
                  <span className="text-xs text-muted">{row.email}</span>
                  <span className="text-xs text-muted/50 ml-auto">{row.imapHost}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-3 mt-4">
              <button
                onClick={handleImport}
                className="px-4 py-2 brand-gradient rounded-xl text-white text-sm font-semibold"
              >
                Import {parsedRows.length} Mailboxes
              </button>
              <button
                onClick={handleReset}
                className="px-4 py-2 rounded-xl text-sm text-muted hover:text-white hover:bg-white/[0.04] transition-glass"
              >
                Cancel
              </button>
            </div>
          </motion.div>
        )}

        {currentStep === "importing" && (
          <motion.div
            key="importing"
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
            className="glass-subtle glass-edge rounded-2xl p-6"
          >
            <div className="text-center mb-4">
              <CheckCircle2 size={40} className="text-emerald-400 mx-auto mb-4" />
              <p className="text-sm text-white font-medium">Import Complete!</p>
              <p className="text-xs text-muted mt-1">
                {passCount} imported, {failCount} failed
              </p>
            </div>

            {results.length > 0 && (
              <div className="space-y-2 mb-4">
                {results.map((r, i) => (
                  <div key={i} className="flex items-center gap-3 px-3 py-2 rounded-xl bg-white/[0.02]">
                    {r.success ? (
                      <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle size={14} className="text-red-400 shrink-0" />
                    )}
                    <span className="text-sm text-white">{r.email}</span>
                    {r.error && (
                      <span className="text-xs text-red-400 ml-auto">{r.error}</span>
                    )}
                  </div>
                ))}
              </div>
            )}

            <button
              onClick={handleReset}
              className="px-4 py-2 brand-gradient rounded-xl text-white text-sm font-semibold"
            >
              Import More
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
