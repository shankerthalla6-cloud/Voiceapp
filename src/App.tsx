import { useEffect, useMemo, useRef, useState } from "react";
import {
  Mic,
  LayoutGrid,
  History,
  Smartphone,
  ArrowUpRight,
  Sun,
  Moon,
} from "lucide-react";
import {
  AcousticMetrics,
  AnalyzedCommand,
  AndroidAppRecord,
  NavTab,
  UserPreferences,
} from "./types";
import { DEFAULT_ANDROID_APPS } from "./data/androidApps";
import { LiveVoiceStage } from "./components/LiveVoiceStage";
import { IntentResultPanel } from "./components/IntentResultPanel";
import { AppsDirectory } from "./components/AppsDirectory";
import { HistoryView } from "./components/HistoryView";
import { AndroidExportView } from "./components/AndroidExportView";
import { LaunchModal } from "./components/LaunchModal";
import { AppIconGlyph } from "./components/AppIconGlyph";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const STORAGE_KEYS = {
  apps: "vocalaunch_apps_v1",
  history: "vocalaunch_history_v1",
  prefs: "vocalaunch_prefs_v1",
};

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") ?? "";

function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}

const DEFAULT_PREFS: UserPreferences = {
  autoStopOnSilence: true,
  spokenFeedback: false,
  autoLaunchOnHighConfidence: false,
  ttsVoice: "Kore",
  darkMode: false,
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>("launcher");
  const [apps, setApps] = useState<AndroidAppRecord[]>(() =>
    loadFromStorage(STORAGE_KEYS.apps, DEFAULT_ANDROID_APPS),
  );
  const [history, setHistory] = useState<AnalyzedCommand[]>(() =>
    loadFromStorage<AnalyzedCommand[]>(STORAGE_KEYS.history, []).map((item) => ({
      ...item,
      audioUrl: undefined,
    })),
  );
  const [preferences, setPreferences] = useState<UserPreferences>(() =>
    loadFromStorage(STORAGE_KEYS.prefs, DEFAULT_PREFS),
  );

  const [latestResult, setLatestResult] = useState<AnalyzedCommand | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [recordTrigger, setRecordTrigger] = useState(0);
  const [launchSheet, setLaunchSheet] = useState<{
    app: AndroidAppRecord;
    command: AnalyzedCommand | null;
  } | null>(null);

  const [installPromptEvent, setInstallPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isStandaloneInstalled, setIsStandaloneInstalled] = useState(false);

  const ttsAudioRef = useRef<HTMLAudioElement | null>(null);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle("dark", preferences.darkMode);
  }, [preferences.darkMode]);

  // Persist apps, history (strip ephemeral blob URLs), and preferences
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.apps, JSON.stringify(apps));
    } catch {
      // ignore storage quota errors
    }
  }, [apps]);

  useEffect(() => {
    try {
      const serializable = history.slice(0, 60).map(({ audioUrl: _drop, ...rest }) => rest);
      window.localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(serializable));
    } catch {
      // ignore
    }
  }, [history]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.prefs, JSON.stringify(preferences));
    } catch {
      // ignore
    }
  }, [preferences]);

  // Capture Android Chrome install prompt
  useEffect(() => {
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandaloneInstalled(Boolean(standalone));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsStandaloneInstalled(true);
      setInstallPromptEvent(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  const handleTriggerInstall = async () => {
    if (!installPromptEvent) return;
    await installPromptEvent.prompt();
    const choice = await installPromptEvent.userChoice;
    if (choice.outcome === "accepted") {
      setIsStandaloneInstalled(true);
    }
    setInstallPromptEvent(null);
  };

  const compactAppDescriptors = useMemo(
    () =>
      apps.map((app) => ({
        id: app.id,
        name: app.name,
        packageName: app.packageName,
        category: app.category,
        description: app.description,
        aliases: app.aliases,
        supportedActions: app.supportedActions,
      })),
    [apps],
  );

  const favoriteApps = useMemo(
    () => apps.filter((a) => a.isFavorite).slice(0, 8),
    [apps],
  );

  const updatePreferences = (patch: Partial<UserPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  };

  const playSpokenReply = async (text: string) => {
    if (!text.trim()) return;
    setIsSpeaking(true);
    try {
      const response = await fetch(apiUrl("/api/voice/speak"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, voice: preferences.ttsVoice }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not synthesize voice confirmation.");
      }

      if (ttsAudioRef.current) {
        ttsAudioRef.current.pause();
      }
      const audio = new Audio(`data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`);
      ttsAudioRef.current = audio;
      await audio.play();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not play spoken reply.",
      );
    } finally {
      setIsSpeaking(false);
    }
  };

  const recordCommandResult = (command: AnalyzedCommand) => {
    setLatestResult(command);
    setHistory((prev) => [command, ...prev.slice(0, 59)]);

    if (preferences.spokenFeedback && command.spokenResponse) {
      playSpokenReply(command.spokenResponse);
    }
  };

  const handleAudioCaptured = async (payload: {
    audioBase64: string;
    mimeType: string;
    audioUrl: string;
    acoustics: AcousticMetrics;
    source: "voice" | "upload";
  }) => {
    setIsAnalyzing(true);
    setErrorMessage(null);

    try {
      const response = await fetch(apiUrl("/api/voice/analyze-audio"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64: payload.audioBase64,
          mimeType: payload.mimeType,
          apps: compactAppDescriptors,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not analyze recorded audio.");
      }

      const command: AnalyzedCommand = {
        id: `cmd-${Date.now()}`,
        createdAt: Date.now(),
        source: payload.source,
        transcript: data.transcript,
        matchedAppId: data.matchedAppId || "",
        matchedAppName: data.matchedAppName || "",
        action: data.action || "unknown",
        parameters: data.parameters || {},
        confidence: typeof data.confidence === "number" ? data.confidence : 0,
        spokenResponse: data.spokenResponse || "",
        reasoning: data.reasoning || "",
        language: data.language || "English",
        sentiment: data.sentiment || "neutral",
        alternativeAppIds: Array.isArray(data.alternativeAppIds) ? data.alternativeAppIds : [],
        acoustics: payload.acoustics,
        audioUrl: payload.audioUrl,
      };
      recordCommandResult(command);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to analyze voice command.",
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleTextSubmit = async (text: string) => {
    setIsAnalyzing(true);
    setErrorMessage(null);

    try {
      const response = await fetch(apiUrl("/api/voice/analyze-text"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          apps: compactAppDescriptors,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not analyze command.");
      }

      const command: AnalyzedCommand = {
        id: `cmd-${Date.now()}`,
        createdAt: Date.now(),
        source: "text",
        transcript: data.transcript || text,
        matchedAppId: data.matchedAppId || "",
        matchedAppName: data.matchedAppName || "",
        action: data.action || "unknown",
        parameters: data.parameters || {},
        confidence: typeof data.confidence === "number" ? data.confidence : 0,
        spokenResponse: data.spokenResponse || "",
        reasoning: data.reasoning || "",
        language: data.language || "English",
        sentiment: data.sentiment || "neutral",
        alternativeAppIds: Array.isArray(data.alternativeAppIds) ? data.alternativeAppIds : [],
      };
      recordCommandResult(command);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to analyze natural language command.",
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleHeaderSpeakClick = () => {
    setActiveTab("launcher");
    setRecordTrigger((n) => n + 1);
  };

  const handleSwitchApp = (command: AnalyzedCommand, newApp: AndroidAppRecord) => {
    const updated: AnalyzedCommand = {
      ...command,
      matchedAppId: newApp.id,
      matchedAppName: newApp.name,
      spokenResponse: `Opening ${newApp.name}.`,
      alternativeAppIds: [command.matchedAppId, ...command.alternativeAppIds].filter(
        (id) => id && id !== newApp.id,
      ).slice(0, 2),
    };
    setLatestResult(updated);
    setHistory((prev) => prev.map((item) => (item.id === command.id ? updated : item)));
  };

  const navItems: { id: NavTab; label: string; Icon: typeof Mic }[] = [
    { id: "launcher", label: "Launcher", Icon: Mic },
    { id: "apps", label: "Apps", Icon: LayoutGrid },
    { id: "history", label: "History", Icon: History },
    { id: "android", label: "Android", Icon: Smartphone },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F8] dark:bg-[#0F1115] text-[#111318] dark:text-[#F4F6F8] pb-16 lg:pb-0">
      {/* Top Bar — Strict 3-zone contract */}
      <header className="sticky top-0 z-30 h-12 lg:h-16 bg-[#F6F7F8]/90 dark:bg-[#0F1115]/90 backdrop-blur-md border-b border-[#E4E7EB] dark:border-[#262A34]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single brand wordmark */}
          <a
            href="#launcher"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab("launcher");
            }}
            className="font-display text-lg font-bold tracking-tight text-[#111318] dark:text-[#F4F6F8] whitespace-nowrap shrink-0"
          >
            VocaLaunch
          </a>

          {/* Zone 2: 4 single-line nav links (desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-7 text-sm font-medium"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === item.id
                    ? "border-[#D94826] text-[#111318] dark:text-[#F4F6F8]"
                    : "border-transparent text-[#5A6270] dark:text-[#9AA3B2] hover:text-[#111318] dark:hover:text-[#F4F6F8]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleHeaderSpeakClick}
              className="min-h-[36px] lg:min-h-[40px] px-4 rounded-xl bg-[#D94826] hover:bg-[#C03A1B] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5" />
              Speak
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        {activeTab === "launcher" && (
          <div className="flex flex-col gap-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
              <div className="lg:col-span-7">
                <LiveVoiceStage
                  isAnalyzing={isAnalyzing}
                  errorMessage={errorMessage}
                  preferences={preferences}
                  onUpdatePreferences={updatePreferences}
                  onAudioCaptured={handleAudioCaptured}
                  onTextSubmit={handleTextSubmit}
                  onClearError={() => setErrorMessage(null)}
                  externalRecordTrigger={recordTrigger}
                />
              </div>

              <div className="lg:col-span-5">
                <IntentResultPanel
                  result={latestResult}
                  apps={apps}
                  isAnalyzing={isAnalyzing}
                  isSpeaking={isSpeaking}
                  recentCommands={history}
                  onOpenApp={(app, command) => setLaunchSheet({ app, command })}
                  onSelectResult={(command) => setLatestResult(command)}
                  onSpeakText={playSpokenReply}
                  onSwitchApp={handleSwitchApp}
                />
              </div>
            </div>

            {/* Full-width Quick Launch Grid */}
            <section aria-label="Favorite Android apps" className="flex flex-col gap-4">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="text-lg font-semibold text-[#111318] dark:text-[#F4F6F8]">
                  Quick Launch Apps
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab("apps")}
                  className="text-xs font-medium text-[#5A6270] dark:text-[#9AA3B2] hover:text-[#D94826] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Manage all {apps.length} apps
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
                {favoriteApps.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => setLaunchSheet({ app, command: null })}
                    className="group bg-white dark:bg-[#171A21] rounded-2xl border border-[#E4E7EB] dark:border-[#262A34] hover:border-[#D94826]/40 p-4 flex flex-col items-center gap-2.5 text-center transition-colors cursor-pointer min-h-[104px]"
                  >
                    <div
                      className="w-11 h-11 rounded-xl text-white flex items-center justify-center transition-transform duration-150 group-hover:scale-105"
                      style={{ backgroundColor: app.accentHex }}
                    >
                      <AppIconGlyph icon={app.icon} className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-medium text-[#111318] dark:text-[#F4F6F8] truncate w-full">
                      {app.name}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {activeTab === "apps" && (
          <AppsDirectory
            apps={apps}
            onAddApp={(newApp) => setApps((prev) => [newApp, ...prev])}
            onUpdateAliases={(appId, aliases) =>
              setApps((prev) =>
                prev.map((a) => (a.id === appId ? { ...a, aliases } : a)),
              )
            }
            onToggleFavorite={(appId) =>
              setApps((prev) =>
                prev.map((a) => (a.id === appId ? { ...a, isFavorite: !a.isFavorite } : a)),
              )
            }
            onDeleteApp={(appId) =>
              setApps((prev) => prev.filter((a) => a.id !== appId))
            }
            onQuickOpen={(app) => setLaunchSheet({ app, command: null })}
          />
        )}

        {activeTab === "history" && (
          <HistoryView
            history={history}
            apps={apps}
            onOpenCommand={(app, command) => setLaunchSheet({ app, command })}
            onInspectCommand={(command) => {
              setLatestResult(command);
              setActiveTab("launcher");
            }}
            onDeleteEntry={(id) =>
              setHistory((prev) => prev.filter((item) => item.id !== id))
            }
            onClearAll={() => {
              setHistory([]);
              setLatestResult(null);
            }}
          />
        )}

        {activeTab === "android" && (
          <AndroidExportView
            apps={apps}
            installPromptEvent={installPromptEvent}
            onTriggerInstall={handleTriggerInstall}
            isStandaloneInstalled={isStandaloneInstalled}
          />
        )}
      </main>

      {/* Quiet Footer with Theme Switch and Android Install shortcut */}
      <footer className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 border-t border-[#E4E7EB] dark:border-[#262A34] flex flex-wrap items-center justify-between gap-4 text-xs text-[#5A6270] dark:text-[#9AA3B2]">
        <p>VocaLaunch · Live voice analyzer and Android intent router</p>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setActiveTab("android")}
            className="hover:text-[#111318] dark:hover:text-[#F4F6F8] flex items-center gap-1 cursor-pointer min-h-[36px]"
          >
            Install on Android
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => updatePreferences({ darkMode: !preferences.darkMode })}
            aria-label={preferences.darkMode ? "Switch to light mode" : "Switch to dark mode"}
            className="hover:text-[#111318] dark:hover:text-[#F4F6F8] flex items-center gap-1.5 cursor-pointer min-h-[36px]"
          >
            {preferences.darkMode ? (
              <>
                <Sun className="w-3.5 h-3.5" />
                Light mode
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5" />
                Dark mode
              </>
            )}
          </button>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar (56px height + compact 48px header = 104px, well under 15% cap) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#171A21]/95 backdrop-blur-md border-t border-[#E4E7EB] dark:border-[#262A34] pb-safe"
      >
        <div className="grid grid-cols-4 h-14">
          {navItems.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[56px] transition-colors cursor-pointer ${
                  active
                    ? "text-[#D94826]"
                    : "text-[#5A6270] dark:text-[#9AA3B2]"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium tracking-tight">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Android Intent Launch Confirmation Sheet */}
      {launchSheet && (
        <LaunchModal
          app={launchSheet.app}
          command={launchSheet.command}
          onClose={() => setLaunchSheet(null)}
        />
      )}
    </div>
  );
}
