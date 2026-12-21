import { useState } from "react";
import { X, ArrowUpRight, Copy, Check, Smartphone, ExternalLink } from "lucide-react";
import { AnalyzedCommand, AndroidAppRecord } from "../types";
import { buildLaunchPlan } from "../data/androidApps";
import { AppIconGlyph } from "./AppIconGlyph";

interface LaunchModalProps {
  app: AndroidAppRecord;
  command: AnalyzedCommand | null;
  onClose: () => void;
}

export function LaunchModal({ app, command, onClose }: LaunchModalProps) {
  const [copied, setCopied] = useState(false);

  const plan = buildLaunchPlan(
    app,
    command?.action || "open_app",
    command?.parameters || {},
  );

  const isAndroid =
    typeof navigator !== "undefined" && /android/i.test(navigator.userAgent);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(plan.intentUri);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Launch ${app.name}`}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white dark:bg-[#171A21] rounded-t-3xl sm:rounded-3xl border border-[#E4E7EB] dark:border-[#262A34] p-6 flex flex-col gap-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-[#D0D5DD] dark:bg-[#3A404E] rounded-full mx-auto sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className="w-14 h-14 rounded-2xl text-white flex items-center justify-center shrink-0"
              style={{ backgroundColor: app.accentHex }}
            >
              <AppIconGlyph icon={app.icon} className="w-7 h-7" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xl font-bold text-[#111318] dark:text-[#F4F6F8] truncate">
                {app.name}
              </h2>
              <p className="font-mono text-xs text-[#5A6270] dark:text-[#9AA3B2] truncate">
                {app.packageName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close launch sheet"
            className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#5A6270] hover:text-[#111318] dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-[#3C4350] dark:text-[#C5CBD6] leading-relaxed">
          {command?.spokenResponse || `Ready to launch ${app.name} (${plan.actionLabel}).`}
        </p>

        <div className="flex flex-col gap-2.5">
          <a
            href={isAndroid ? plan.intentUri : plan.deepLinkUri || plan.webFallbackUrl}
            target={isAndroid ? undefined : "_blank"}
            rel={isAndroid ? undefined : "noopener noreferrer"}
            className="w-full min-h-[50px] px-5 rounded-xl bg-[#D94826] hover:bg-[#C03A1B] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
          >
            <Smartphone className="w-4 h-4" />
            {isAndroid ? `Launch ${app.name} on Android` : `Trigger App Deep Link`}
            <ArrowUpRight className="w-4 h-4" />
          </a>

          {plan.webFallbackUrl && /^https?:\/\//i.test(plan.webFallbackUrl) && (
            <a
              href={plan.webFallbackUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[46px] px-5 rounded-xl border border-[#E4E7EB] dark:border-[#262A34] text-sm font-medium text-[#111318] dark:text-[#F4F6F8] hover:bg-[#F6F7F8] dark:hover:bg-[#222630] transition-colors flex items-center justify-center gap-2"
            >
              Open Web App Fallback
              <ExternalLink className="w-4 h-4" />
            </a>
          )}

          <button
            type="button"
            onClick={handleCopy}
            className="w-full min-h-[44px] px-5 rounded-xl border border-[#E4E7EB] dark:border-[#262A34] text-xs font-medium text-[#5A6270] dark:text-[#9AA3B2] hover:text-[#111318] dark:hover:text-[#F4F6F8] transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-[#16794B]" /> : <Copy className="w-4 h-4" />}
            {copied ? "Android Intent URI Copied" : "Copy Android Intent URI"}
          </button>
        </div>

        <code className="block font-mono text-[11px] bg-[#F6F7F8] dark:bg-[#0F1115] border border-[#E4E7EB] dark:border-[#262A34] rounded-xl p-3 text-[#5A6270] dark:text-[#9AA3B2] break-all">
          {plan.intentUri}
        </code>
      </div>
    </div>
  );
}
