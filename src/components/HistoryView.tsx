import { useMemo, useState } from "react";
import { Search, Trash2, ArrowUpRight, RotateCcw, Clock } from "lucide-react";
import { AnalyzedCommand, AndroidAppRecord } from "../types";
import { formatActionLabel } from "../data/androidApps";
import { AppIconGlyph } from "./AppIconGlyph";

interface HistoryViewProps {
  history: AnalyzedCommand[];
  apps: AndroidAppRecord[];
  onOpenCommand: (app: AndroidAppRecord, command: AnalyzedCommand) => void;
  onInspectCommand: (command: AnalyzedCommand) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
}

export function HistoryView({
  history,
  apps,
  onOpenCommand,
  onInspectCommand,
  onDeleteEntry,
  onClearAll,
}: HistoryViewProps) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return history;
    return history.filter(
      (item) =>
        item.transcript.toLowerCase().includes(q) ||
        item.matchedAppName.toLowerCase().includes(q) ||
        item.action.toLowerCase().includes(q),
    );
  }, [history, query]);

  const formatTime = (ts: number) => {
    try {
      return new Date(ts).toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
    } catch {
      return "";
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#111318] dark:text-[#F4F6F8]">
            Command History
          </h1>
          <p className="text-sm text-[#5A6270] dark:text-[#9AA3B2] mt-1">
            All analyzed voice and natural language commands saved locally on this device.
          </p>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="min-h-[44px] px-4 rounded-xl border border-[#E4E7EB] dark:border-[#262A34] text-xs font-medium text-[#5A6270] dark:text-[#9AA3B2] hover:text-[#D94826] hover:border-[#D94826]/40 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            Clear History
          </button>
        )}
      </div>

      {history.length > 0 && (
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[#5A6270] dark:text-[#9AA3B2] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter transcripts or apps..."
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-white dark:bg-[#171A21] border border-[#E4E7EB] dark:border-[#262A34] text-sm text-[#111318] dark:text-[#F4F6F8] placeholder:text-[#7D8696] focus:outline-none focus:border-[#D94826]"
          />
        </div>
      )}

      {history.length === 0 ? (
        <div className="bg-white dark:bg-[#171A21] rounded-3xl border border-[#E4E7EB] dark:border-[#262A34] p-12 flex flex-col items-center justify-center gap-3 text-center">
          <Clock className="w-7 h-7 text-[#5A6270] dark:text-[#9AA3B2]" />
          <p className="text-sm font-medium text-[#111318] dark:text-[#F4F6F8]">
            No command history yet
          </p>
          <p className="text-xs text-[#5A6270] dark:text-[#9AA3B2] max-w-sm">
            Record a live voice command or run a prompt in the Launcher tab and your analyzed intents will appear here.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#171A21] rounded-3xl border border-[#E4E7EB] dark:border-[#262A34] divide-y divide-[#E4E7EB] dark:divide-[#262A34]">
          {filtered.map((item) => {
            const matchedApp = apps.find((a) => a.id === item.matchedAppId);
            return (
              <div
                key={item.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0 mt-0.5"
                    style={{ backgroundColor: matchedApp?.accentHex || "#52525B" }}
                  >
                    <AppIconGlyph icon={matchedApp?.icon || "smartphone"} className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#111318] dark:text-[#F4F6F8] break-words">
                      “{item.transcript}”
                    </p>
                    <div className="text-xs text-[#5A6270] dark:text-[#9AA3B2] flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 font-sans">
                      <span>{matchedApp?.name || "Unmatched"}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatActionLabel(item.action)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{item.confidence}%</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatTime(item.createdAt)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => onInspectCommand(item)}
                    className="min-h-[40px] px-3 rounded-lg border border-[#E4E7EB] dark:border-[#262A34] text-xs font-medium text-[#111318] dark:text-[#F4F6F8] hover:bg-[#F6F7F8] dark:hover:bg-[#222630] flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Inspect
                  </button>
                  {matchedApp && (
                    <button
                      type="button"
                      onClick={() => onOpenCommand(matchedApp, item)}
                      className="min-h-[40px] px-3 rounded-lg bg-[#D94826] hover:bg-[#C03A1B] text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
                    >
                      Open
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteEntry(item.id)}
                    aria-label="Delete history entry"
                    className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#5A6270] dark:text-[#9AA3B2] hover:text-[#D94826] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="p-8 text-center text-sm text-[#5A6270] dark:text-[#9AA3B2]">
              No matching history entries found.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
