export type AppCategory =
  | "Communication"
  | "Media"
  | "Navigation"
  | "Productivity"
  | "Utility"
  | "Social"
  | "System";

export type AppIconKey =
  | "phone"
  | "message"
  | "whatsapp"
  | "camera"
  | "map"
  | "music"
  | "video"
  | "mail"
  | "calendar"
  | "globe"
  | "clock"
  | "calculator"
  | "settings"
  | "notes"
  | "image"
  | "instagram"
  | "car"
  | "cloud-sun"
  | "users"
  | "folder"
  | "shopping-bag"
  | "hash"
  | "terminal"
  | "smartphone";

export interface AndroidAppRecord {
  id: string;
  name: string;
  packageName: string;
  category: AppCategory;
  description: string;
  icon: AppIconKey;
  accentHex: string;
  schemeUri: string;
  webUrl: string;
  aliases: string[];
  supportedActions: string[];
  isCustom?: boolean;
  isFavorite?: boolean;
}

export interface CommandParameters {
  query?: string;
  recipient?: string;
  message?: string;
  destination?: string;
  durationSeconds?: number;
  time?: string;
  subject?: string;
  expression?: string;
  settingName?: string;
}

export interface AcousticMetrics {
  durationSec: number;
  peakDb: number;
  avgRms: number;
  dominantHz: number;
  speechActiveRatio: number;
  sampleMimeType: string;
}

export interface LaunchPlan {
  deepLinkUri: string;
  intentUri: string;
  webFallbackUrl: string;
  adbCommand: string;
  actionLabel: string;
}

export interface AnalyzedCommand {
  id: string;
  createdAt: number;
  source: "voice" | "upload" | "text";
  transcript: string;
  matchedAppId: string;
  matchedAppName: string;
  action: string;
  parameters: CommandParameters;
  confidence: number;
  spokenResponse: string;
  reasoning: string;
  language: string;
  sentiment: string;
  alternativeAppIds: string[];
  acoustics?: AcousticMetrics;
  audioUrl?: string;
}

export type NavTab = "launcher" | "apps" | "history" | "android";

export type TtsVoiceName = "Kore" | "Puck" | "Charon" | "Fenrir" | "Zephyr";

export interface UserPreferences {
  autoStopOnSilence: boolean;
  spokenFeedback: boolean;
  autoLaunchOnHighConfidence: boolean;
  ttsVoice: TtsVoiceName;
  darkMode: boolean;
}
