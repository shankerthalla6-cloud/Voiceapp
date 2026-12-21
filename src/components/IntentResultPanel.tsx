import { useState } from "react";
import {
  ArrowUpRight,
  Copy,
  Check,
  Volume2,
  Loader2,
  Terminal,
  AudioLines,
  HelpCircle,
} from "lucide-react";
import { AnalyzedCommand, AndroidAppRecord } from "../types";
import { buildLaunchPlan, formatDuration } from "../data/androidApps";
import { AppIconGlyph } from "./AppIconGlyph";

interface IntentResultPanelProps {
  result: AnalyzedCommand | null;
  apps: AndroidAppRecord[];
  isAnalyzing: boolean;
  isSpeaking: boolean;
  recentCommands: AnalyzedCommand[];
  onOpenApp: (app: AndroidAppRecord, command: AnalyzedCommand) => void;
  onSelectResult: (command: AnalyzedCommand) => void;
  onSpeakText: (text: string) => void;
  onSwitchApp: (command: AnalyzedCommand, newApp: AndroidAppRecord) => void;
}

export function IntentResultPanel({
  result,
  apps,
  isAnalyzing,
  isSpeaking,
  recentCommands,
  onOpenApp,
  onSelectResult,
  onSpeakText,
  onSwitchApp,
}: IntentResultPanelProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const matchedApp = result ? apps.find((a) => a.id === result.matchedAppId) : undefined;
  const alternatives = result
    ? result.alternativeAppIds
        .map((id) => apps.find((a) => a.id === id))
        .filter((a): a is AndroidAppRecord => Boolean(a))
    : [];

  const plan = result ? buildLaunchPlan(matchedApp, result.action, result.parameters) : null;

  const copyText = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const parameterEntries = result
    ? ([
        result.parameters.query ? ["Query", result.parameters.query] : null,
        result.parameters.destination ? ["Destination", result.parameters.destination] : null,
        result.parameters.recipient ? ["Recipient", result.parameters.recipient] : null,
        result.parameters.message ? ["Message", result.parameters.message] : null,
        result.parameters.subject ? ["Subject", result.parameters.subject] : null,
        result.parameters.durationSeconds
          ? ["Duration", formatDuration(result.parameters.durationSeconds)]
          : null,
        result.parameters.time ? ["Time", result.parameters.time] : null,
        result.parameters.expression ? ["Expression", result.parameters.expression] : null,
        result.parameters.settingName ? ["Setting", result.parameters.settingName] : null,
      ].filter(Boolean) as [string, string][])
    : [];

  return (
    <aside className="flex flex-col gap-5">
      {/* Main Intent Result Card */}
      <div className="bg-white dark:bg-[#171A21] rounded-3xl border border-[#E4E7EB] dark:border-[#262A34] p-5 sm:p-6 flex flex-col gap-5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold text-[#111318] dark:text-[#F4F6F8]">
            Intent & Launch Target
          </h2>
          {result && (
            <span className="font-mono text-xs tabular-nums text-[#5A6270] dark:text-[#9AA3B2]">
              {result.confidence}% match
            </span>
          )}
        </div>

        {isAnalyzing && (
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
            <Loader2 className="w-7 h-7 text-[#D94826] animate-spin" />
            <p className="text-sm font-medium text-[#111318] dark:text-[#F4F6F8]">
              Analyzing voice & natural language...
            </p>
            <p className="text-xs text-[#5A6270] dark:text-[#9AA3B2]">
              Matching intent parameters against {apps.length} Android apps
            </p>
          </div>
        )}

        {!isAnalyzing && !result && (
          <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#F6F7F8] dark:bg-[#0F1115] border border-[#E4E7EB] dark:border-[#262A34] flex items-center justify-center text-[#5A6270] dark:text-[#9AA3B2]">
              <AudioLines className="w-5 h-5" />
            </div>
            <p className="text-sm font-medium text-[#111318] dark:text-[#F4F6F8]">
              No command analyzed yet
            </p>
            <p className="text-xs text-[#5A6270] dark:text-[#9AA3B2] max-w-xs leading-relaxed">
              Record your voice, upload a clip, or click an example prompt to inspect the detected Android intent and deep link.
            </p>
          </div>
        )}

        {!isAnalyzing && result && (
          <>
            {/* Transcript + Audio Info */}
            <div className="flex flex-col gap-2">
              <div className="text-xs text-[#5A6270] dark:text-[#9AA3B2] flex flex-wrap items-center gap-1.5">
                <span className="capitalize">{result.source === "voice" ? "Live mic" : result.source === "upload" ? "Audio clip" : "Text command"}</span>
                <span aria-hidden="true">·</span>
                <span>{result.language}</span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">{result.sentiment}</span>
              </div>
              <p className="text-base font-medium text-[#111318] dark:text-[#F4F6F8] leading-snug">
                “{result.transcript}”
              </p>

              {result.audioUrl && (
                <audio
                  controls
                  src={result.audioUrl}
                  className="w-full h-9 mt-1"
                  aria-label="Recorded voice clip playback"
                />
              )}

              {result.acoustics && (
                <div className="font-mono text-[11px] tabular-nums text-[#5A6270] dark:text-[#9AA3B2] flex flex-wrap items-center gap-x-2 gap-y-1 pt-1">
                  <span>{result.acoustics.durationSec}s</span>
                  <span aria-hidden="true">·</span>
                  <span>Peak {result.acoustics.peakDb} dB</span>
                  {result.acoustics.dominantHz > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Dominant {result.acoustics.dominantHz} Hz</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>Speech {Math.round(result.acoustics.speechActiveRatio * 100)}%</span>
                </div>
              )}
            </div>

            <div className="border-t border-[#E4E7EB] dark:border-[#262A34]" />

            {/* Matched Android App */}
            {matchedApp && plan ? (
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-12 h-12 rounded-2xl text-white flex items-center justify-center shrink-0"
                      style={{ backgroundColor: matchedApp.accentHex }}
                    >
                      <AppIconGlyph icon={matchedApp.icon} className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-[#111318] dark:text-[#F4F6F8] truncate">
                        {matchedApp.name}
                      </h3>
                      <p className="text-xs text-[#5A6270] dark:text-[#9AA3B2] truncate">
                        {plan.actionLabel} · {matchedApp.category}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Primary Launch Button */}
                <button
                  type="button"
                  onClick={() => onOpenApp(matchedApp, result)}
                  className="w-full min-h-[48px] px-5 rounded-xl bg-[#D94826] hover:bg-[#C03A1B] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  Open {matchedApp.name}
                  <ArrowUpRight className="w-4 h-4" />
                </button>

                {/* Spoken Response */}
                <div className="flex items-start justify-between gap-3 pt-1">
                  <p className="text-xs text-[#3C4350] dark:text-[#C5CBD6] leading-relaxed">
                    {result.spokenResponse}
                  </p>
                  <button
                    type="button"
                    disabled={isSpeaking}
                    onClick={() => onSpeakText(result.spokenResponse)}
                    aria-label="Play spoken confirmation"
                    className="min-w-[40px] min-h-[40px] rounded-lg border border-[#E4E7EB] dark:border-[#262A34] flex items-center justify-center text-[#5A6270] dark:text-[#9AA3B2] hover:text-[#D94826] hover:border-[#D94826]/40 transition-colors shrink-0 cursor-pointer"
                  >
                    {isSpeaking ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Extracted Parameters */}
                {parameterEntries.length > 0 && (
                  <dl className="divide-y divide-[#E4E7EB] dark:divide-[#262A34] border-y border-[#E4E7EB] dark:border-[#262A34]">
                    {parameterEntries.map(([label, value]) => (
                      <div key={label} className="py-2.5 flex items-baseline justify-between gap-4 text-xs">
                        <dt className="text-[#5A6270] dark:text-[#9AA3B2] shrink-0">{label}</dt>
                        <dd className="text-[#111318] dark:text-[#F4F6F8] font-medium text-right break-words min-w-0">
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}

                {/* Reasoning */}
                <p className="text-xs text-[#5A6270] dark:text-[#9AA3B2] leading-relaxed">
                  {result.reasoning}
                </p>

                {/* Android Intent URI & ADB Command */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#5A6270] dark:text-[#9AA3B2] font-medium">
                      Android Intent URI
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(plan.intentUri, "intent")}
                      className="text-xs font-medium text-[#111318] dark:text-[#F4F6F8] hover:text-[#D94826] flex items-center gap-1 cursor-pointer min-h-[32px] px-1"
                    >
                      {copiedKey === "intent" ? <Check className="w-3.5 h-3.5 text-[#16794B]" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedKey === "intent" ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <code className="block font-mono text-[11px] bg-[#F6F7F8] dark:bg-[#0F1115] border border-[#E4E7EB] dark:border-[#262A34] rounded-xl p-3 text-[#3C4350] dark:text-[#C5CBD6] break-all">
                    {plan.intentUri}
                  </code>

                  <div className="flex items-center justify-between gap-2 text-xs pt-1">
                    <span className="text-[#5A6270] dark:text-[#9AA3B2] font-medium flex items-center gap-1.5">
                      <Terminal className="w-3.5 h-3.5" />
                      ADB test command
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(plan.adbCommand, "adb")}
                      className="text-xs font-medium text-[#111318] dark:text-[#F4F6F8] hover:text-[#D94826] flex items-center gap-1 cursor-pointer min-h-[32px] px-1"
                    >
                      {copiedKey === "adb" ? <Check className="w-3.5 h-3.5 text-[#16794B]" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedKey === "adb" ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <code className="block font-mono text-[11px] bg-[#F6F7F8] dark:bg-[#0F1115] border border-[#E4E7EB] dark:border-[#262A34] rounded-xl p-3 text-[#3C4350] dark:text-[#C5CBD6] break-all">
                    {plan.adbCommand}
                  </code>
                </div>

                {/* Alternatives */}
                {alternatives.length > 0 && (
                  <div className="pt-2 border-t border-[#E4E7EB] dark:border-[#262A34] flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-[#5A6270] dark:text-[#9AA3B2]">Switch to:</span>
                    {alternatives.map((alt) => (
                      <button
                        key={alt.id}
                        type="button"
                        onClick={() => onSwitchApp(result, alt)}
                        className="min-h-[36px] px-3 rounded-lg border border-[#E4E7EB] dark:border-[#262A34] text-[#111318] dark:text-[#F4F6F8] hover:border-[#D94826]/50 transition-colors cursor-pointer"
                      >
                        {alt.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="py-4 flex items-start gap-3 text-sm text-[#5A6270] dark:text-[#9AA3B2]">
                <HelpCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-[#111318] dark:text-[#F4F6F8]">
                    No matching app found
                  </p>
                  <p className="text-xs mt-1 leading-relaxed">
                    {result.reasoning} You can add custom apps and voice aliases in the Apps tab.
                  </p>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Compact Recent Commands */}
      {recentCommands.length > 0 && (
        <div className="bg-white dark:bg-[#171A21] rounded-3xl border border-[#E4E7EB] dark:border-[#262A34] p-5 flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-[#111318] dark:text-[#F4F6F8] pb-1">
            Recent commands
          </h3>
          <div className="divide-y divide-[#E4E7EB] dark:divide-[#262A34]">
            {recentCommands.slice(0, 3).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectResult(item)}
                className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:opacity-80 transition-opacity cursor-pointer min-h-[48px]"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#111318] dark:text-[#F4F6F8] truncate">
                    {item.transcript}
                  </p>
                  <p className="text-[11px] text-[#5A6270] dark:text-[#9AA3B2] truncate mt-0.5">
                    {item.matchedAppName || "Unmatched"} · {item.confidence}% match
                  </p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#5A6270] dark:text-[#9AA3B2] shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}
