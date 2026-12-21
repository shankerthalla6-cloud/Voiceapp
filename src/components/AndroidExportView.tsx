import { useMemo, useState } from "react";
import { Download, Copy, Check, Smartphone, FileArchive, Info } from "lucide-react";
import { AndroidAppRecord } from "../types";
import {
  buildAndroidStudioZipEntries,
  generateAndroidProjectFiles,
} from "../utils/kotlinGenerator";
import { buildZipBlob, triggerDownload } from "../utils/zipBuilder";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface AndroidExportViewProps {
  apps: AndroidAppRecord[];
  installPromptEvent: BeforeInstallPromptEvent | null;
  onTriggerInstall: () => void;
  isStandaloneInstalled: boolean;
}

export function AndroidExportView({
  apps,
  installPromptEvent,
  onTriggerInstall,
  isStandaloneInstalled,
}: AndroidExportViewProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [copiedFile, setCopiedFile] = useState<string | null>(null);
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);

  const originUrl =
    typeof window !== "undefined" ? window.location.origin : "https://your-vocalaunch-host";

  const files = useMemo(
    () => generateAndroidProjectFiles(apps, originUrl),
    [apps, originUrl],
  );
  const activeFile = files[activeIndex] || files[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedFile(activeFile.filename);
      window.setTimeout(() => setCopiedFile(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownloadSingle = () => {
    const blob = new Blob([activeFile.content], { type: "text/plain;charset=utf-8" });
    triggerDownload(blob, activeFile.filename);
  };

  const handleDownloadProjectZip = () => {
    const entries = buildAndroidStudioZipEntries(apps, originUrl);
    const zipBlob = buildZipBlob(entries);
    triggerDownload(zipBlob, "VocaLaunch-Android.zip");
    setDownloadStatus("Downloaded VocaLaunch-Android.zip with GitHub Actions APK builder included.");
    window.setTimeout(() => setDownloadStatus(null), 5000);
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#111318] dark:text-[#F4F6F8]">
          Install on Android Phone
        </h1>
        <p className="text-sm text-[#5A6270] dark:text-[#9AA3B2] mt-1 max-w-2xl">
          Use VocaLaunch immediately as an installed Android app, or download the complete native Kotlin & Gradle project pre-loaded with your {apps.length} apps and voice triggers to compile an APK.
        </p>
      </div>

      {/* Honest Two-Path Phone Install Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Path 1: Instant Phone Install (Real-time right now) */}
        <section className="bg-white dark:bg-[#171A21] rounded-3xl border border-[#E4E7EB] dark:border-[#262A34] p-6 flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#D94826] text-white flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#111318] dark:text-[#F4F6F8]">
                1. Install Instantly on Your Phone
              </h2>
              <p className="text-xs text-[#5A6270] dark:text-[#9AA3B2] mt-1 leading-relaxed">
                Runs live in full-screen standalone mode on Android with microphone capture, real-time spectrum analysis, Gemini routing, and Android Intent app launching.
              </p>
            </div>
          </div>

          <div className="mt-auto pt-2 flex flex-col gap-3">
            {isStandaloneInstalled ? (
              <p className="text-xs font-medium text-[#16794B] flex items-center gap-2">
                <Check className="w-4 h-4" />
                VocaLaunch is already installed on this device.
              </p>
            ) : installPromptEvent ? (
              <button
                type="button"
                onClick={onTriggerInstall}
                className="w-full min-h-[48px] px-5 rounded-xl bg-[#D94826] hover:bg-[#C03A1B] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Smartphone className="w-4 h-4" />
                Install VocaLaunch on Device
              </button>
            ) : (
              <div className="rounded-xl bg-[#F6F7F8] dark:bg-[#0F1115] border border-[#E4E7EB] dark:border-[#262A34] p-4 text-xs text-[#3C4350] dark:text-[#C5CBD6] leading-relaxed">
                Open this app URL in <strong>Chrome on Android</strong>, tap the <strong>⋮ menu</strong>, and choose <strong>Add to Home screen</strong> or <strong>Install app</strong> to launch it like a native app right away.
              </div>
            )}
          </div>
        </section>

        {/* Path 2: Download Complete Native Android Studio Project (.zip) -> Build APK */}
        <section className="bg-white dark:bg-[#171A21] rounded-3xl border border-[#E4E7EB] dark:border-[#262A34] p-6 flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#111318] dark:bg-[#F4F6F8] text-white dark:text-[#111318] flex items-center justify-center shrink-0">
              <FileArchive className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#111318] dark:text-[#F4F6F8]">
                2. Native Android Project & APK Builder
              </h2>
              <p className="text-xs text-[#5A6270] dark:text-[#9AA3B2] mt-1 leading-relaxed">
                Downloads a complete Kotlin/Gradle project (<code className="font-mono">VocaLaunch-Android.zip</code>) with a GitHub Actions workflow that builds an installable <code className="font-mono">app-debug.apk</code> automatically.
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-[#F6F7F8] dark:bg-[#0F1115] border border-[#E4E7EB] dark:border-[#262A34] px-3.5 py-2.5 text-xs text-[#5A6270] dark:text-[#9AA3B2] flex items-start gap-2">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              This web server does not have the Android SDK/Gradle compiler installed, so it exports the ready-to-build project rather than a pre-compiled binary APK.
            </span>
          </div>

          <div className="mt-auto pt-1 flex flex-col gap-2">
            <button
              type="button"
              onClick={handleDownloadProjectZip}
              className="w-full min-h-[48px] px-5 rounded-xl bg-[#111318] dark:bg-[#F4F6F8] text-white dark:text-[#111318] hover:opacity-90 text-sm font-semibold transition-opacity flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download Android Project (.zip)
            </button>
            {downloadStatus && (
              <p className="text-xs text-[#16794B] font-medium flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 shrink-0" />
                {downloadStatus}
              </p>
            )}
          </div>
        </section>
      </div>

      {/* How to get app-debug.apk */}
      <div className="bg-white dark:bg-[#171A21] rounded-3xl border border-[#E4E7EB] dark:border-[#262A34] p-6">
        <h3 className="text-sm font-semibold text-[#111318] dark:text-[#F4F6F8] mb-3">
          How to generate your downloadable APK
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-[#5A6270] dark:text-[#9AA3B2] leading-relaxed">
          <div>
            <p className="font-semibold text-[#111318] dark:text-[#F4F6F8] mb-1">
              Option A: Build APK via GitHub Actions (No Android Studio needed)
            </p>
            <ol className="list-decimal list-inside space-y-1">
              <li>Extract <code className="font-mono">VocaLaunch-Android.zip</code> and push to a new GitHub repo.</li>
              <li>Open the <strong>Actions</strong> tab and run <strong>Build Android APK</strong>.</li>
              <li>Download <strong>VocaLaunch-debug-apk</strong> directly to your Android phone and tap to install.</li>
            </ol>
          </div>
          <div>
            <p className="font-semibold text-[#111318] dark:text-[#F4F6F8] mb-1">
              Option B: Build APK locally in Android Studio
            </p>
            <ol className="list-decimal list-inside space-y-1">
              <li>Open the extracted <code className="font-mono">VocaLaunch-Android</code> folder in Android Studio.</li>
              <li>Let Gradle sync dependencies, then open <strong>Build &gt; Build APK(s)</strong>.</li>
              <li>Install <code className="font-mono">app/build/outputs/apk/debug/app-debug.apk</code> on your device.</li>
            </ol>
          </div>
        </div>
      </div>

      {/* Code Previewer */}
      <div className="bg-white dark:bg-[#171A21] rounded-3xl border border-[#E4E7EB] dark:border-[#262A34] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#E4E7EB] dark:border-[#262A34]">
          <div className="flex items-center gap-1 overflow-x-auto">
            {files.map((file, idx) => (
              <button
                key={file.filename}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`min-h-[38px] px-3 rounded-lg font-mono text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  idx === activeIndex
                    ? "bg-[#111318] dark:bg-[#F4F6F8] text-white dark:text-[#111318]"
                    : "text-[#5A6270] dark:text-[#9AA3B2] hover:text-[#111318] dark:hover:text-[#F4F6F8]"
                }`}
              >
                {file.filename}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[38px] px-3 rounded-lg border border-[#E4E7EB] dark:border-[#262A34] text-xs font-medium text-[#111318] dark:text-[#F4F6F8] hover:bg-[#F6F7F8] dark:hover:bg-[#222630] flex items-center gap-1.5 cursor-pointer"
            >
              {copiedFile === activeFile.filename ? (
                <Check className="w-3.5 h-3.5 text-[#16794B]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedFile === activeFile.filename ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              onClick={handleDownloadSingle}
              className="min-h-[38px] px-3 rounded-lg border border-[#E4E7EB] dark:border-[#262A34] text-xs font-medium text-[#111318] dark:text-[#F4F6F8] hover:bg-[#F6F7F8] dark:hover:bg-[#222630] flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Save
            </button>
          </div>
        </div>

        <p className="px-5 py-2.5 text-xs text-[#5A6270] dark:text-[#9AA3B2] border-b border-[#E4E7EB] dark:border-[#262A34] bg-[#F6F7F8]/60 dark:bg-[#0F1115]/60">
          {activeFile.description}
        </p>

        <pre className="p-5 overflow-x-auto text-xs leading-relaxed font-mono text-[#1E2430] dark:text-[#D5DCE6] bg-[#FAFAFB] dark:bg-[#0F1115] max-h-[520px] overflow-y-auto">
          <code>{activeFile.content}</code>
        </pre>
      </div>
    </div>
  );
}
