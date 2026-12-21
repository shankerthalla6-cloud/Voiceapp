import { AndroidAppRecord, CommandParameters, LaunchPlan } from "../types";

export const DEFAULT_ANDROID_APPS: AndroidAppRecord[] = [
  {
    id: "maps",
    name: "Google Maps",
    packageName: "com.google.android.apps.maps",
    category: "Navigation",
    description: "Turn-by-turn directions, traffic updates, and nearby place search.",
    icon: "map",
    accentHex: "#1E7B4F",
    schemeUri: "geo:0,0",
    webUrl: "https://www.google.com/maps",
    aliases: ["maps", "navigation", "directions", "gps", "take me to", "route", "coffee nearby"],
    supportedActions: ["open_app", "navigate", "search"],
    isFavorite: true,
  },
  {
    id: "spotify",
    name: "Spotify",
    packageName: "com.spotify.music",
    category: "Media",
    description: "Stream music, playlists, albums, and podcasts.",
    icon: "music",
    accentHex: "#1A7F3E",
    schemeUri: "spotify:",
    webUrl: "https://open.spotify.com",
    aliases: ["spotify", "music", "songs", "playlist", "podcast", "play music", "beats"],
    supportedActions: ["open_app", "play_media", "search"],
    isFavorite: true,
  },
  {
    id: "whatsapp",
    name: "WhatsApp",
    packageName: "com.whatsapp",
    category: "Communication",
    description: "Send encrypted chats, voice notes, and make calls.",
    icon: "whatsapp",
    accentHex: "#15803D",
    schemeUri: "whatsapp://send",
    webUrl: "https://web.whatsapp.com",
    aliases: ["whatsapp", "wa", "chat", "ping", "voice note"],
    supportedActions: ["open_app", "send_message", "call"],
    isFavorite: true,
  },
  {
    id: "camera",
    name: "Camera",
    packageName: "com.google.android.GoogleCamera",
    category: "Utility",
    description: "Capture photos, videos, portraits, and scan documents.",
    icon: "camera",
    accentHex: "#334155",
    schemeUri: "android.media.action.IMAGE_CAPTURE",
    webUrl: "https://lens.google.com",
    aliases: ["camera", "photo", "selfie", "picture", "snap", "scan receipt", "record video"],
    supportedActions: ["open_app", "take_photo"],
    isFavorite: true,
  },
  {
    id: "youtube",
    name: "YouTube",
    packageName: "com.google.android.youtube",
    category: "Media",
    description: "Watch videos, tutorials, live streams, and music clips.",
    icon: "video",
    accentHex: "#B91C1C",
    schemeUri: "vnd.youtube://",
    webUrl: "https://www.youtube.com",
    aliases: ["youtube", "yt", "video", "watch", "tutorial"],
    supportedActions: ["open_app", "play_media", "search"],
    isFavorite: true,
  },
  {
    id: "messages",
    name: "Messages",
    packageName: "com.google.android.apps.messaging",
    category: "Communication",
    description: "SMS and RCS text messaging app.",
    icon: "message",
    accentHex: "#1D4ED8",
    schemeUri: "sms:",
    webUrl: "https://messages.google.com/web",
    aliases: ["messages", "sms", "text", "send a text", "dm"],
    supportedActions: ["open_app", "send_message"],
    isFavorite: true,
  },
  {
    id: "phone",
    name: "Phone",
    packageName: "com.google.android.dialer",
    category: "Communication",
    description: "Make voice calls, check voicemail, and manage recents.",
    icon: "phone",
    accentHex: "#0F766E",
    schemeUri: "tel:",
    webUrl: "tel:",
    aliases: ["phone", "dialer", "call", "ring", "voice call"],
    supportedActions: ["open_app", "call"],
    isFavorite: true,
  },
  {
    id: "gmail",
    name: "Gmail",
    packageName: "com.google.android.gm",
    category: "Communication",
    description: "Read, search, and compose emails.",
    icon: "mail",
    accentHex: "#C2410C",
    schemeUri: "mailto:",
    webUrl: "https://mail.google.com",
    aliases: ["gmail", "email", "mail", "inbox", "compose email"],
    supportedActions: ["open_app", "compose_email", "search"],
    isFavorite: true,
  },
  {
    id: "clock",
    name: "Clock",
    packageName: "com.google.android.deskclock",
    category: "Utility",
    description: "Set alarms, countdown timers, stopwatches, and world clock.",
    icon: "clock",
    accentHex: "#4338CA",
    schemeUri: "android.intent.action.SET_TIMER",
    webUrl: "https://www.google.com/search?q=timer",
    aliases: ["clock", "alarm", "timer", "wake me up", "countdown", "stopwatch"],
    supportedActions: ["open_app", "set_timer", "set_alarm"],
    isFavorite: false,
  },
  {
    id: "calendar",
    name: "Calendar",
    packageName: "com.google.android.calendar",
    category: "Productivity",
    description: "View agenda, schedule meetings, and set reminders.",
    icon: "calendar",
    accentHex: "#2563EB",
    schemeUri: "content://com.android.calendar/time/",
    webUrl: "https://calendar.google.com",
    aliases: ["calendar", "schedule", "agenda", "meeting", "events"],
    supportedActions: ["open_app", "search"],
    isFavorite: false,
  },
  {
    id: "chrome",
    name: "Chrome",
    packageName: "com.android.chrome",
    category: "Utility",
    description: "Web browser for searching and opening sites.",
    icon: "globe",
    accentHex: "#0369A1",
    schemeUri: "googlechrome://navigate",
    webUrl: "https://www.google.com",
    aliases: ["chrome", "browser", "web", "google", "search the web", "look up"],
    supportedActions: ["open_app", "search"],
    isFavorite: false,
  },
  {
    id: "calculator",
    name: "Calculator",
    packageName: "com.google.android.calculator",
    category: "Utility",
    description: "Quick arithmetic, percentages, and scientific math.",
    icon: "calculator",
    accentHex: "#475569",
    schemeUri: "android.intent.category.APP_CALCULATOR",
    webUrl: "https://www.google.com/search?q=calculator",
    aliases: ["calculator", "calc", "math", "calculate", "tip", "percent"],
    supportedActions: ["open_app", "calculate"],
    isFavorite: false,
  },
  {
    id: "notes",
    name: "Keep Notes",
    packageName: "com.google.android.keep",
    category: "Productivity",
    description: "Capture quick notes, checklists, and ideas.",
    icon: "notes",
    accentHex: "#B45309",
    schemeUri: "https://keep.google.com",
    webUrl: "https://keep.google.com",
    aliases: ["notes", "keep", "note", "write down", "memo", "checklist", "reminder list"],
    supportedActions: ["open_app", "create_note", "search"],
    isFavorite: false,
  },
  {
    id: "settings",
    name: "Settings",
    packageName: "com.android.settings",
    category: "System",
    description: "Manage Wi-Fi, Bluetooth, display, sound, and battery.",
    icon: "settings",
    accentHex: "#52525B",
    schemeUri: "android.settings.SETTINGS",
    webUrl: "https://support.google.com/android",
    aliases: ["settings", "wifi", "bluetooth", "brightness", "display", "battery", "sound"],
    supportedActions: ["open_app", "toggle_setting"],
    isFavorite: false,
  },
  {
    id: "photos",
    name: "Google Photos",
    packageName: "com.google.android.apps.photos",
    category: "Media",
    description: "Browse photo gallery, albums, and recent screenshots.",
    icon: "image",
    accentHex: "#7C3AED",
    schemeUri: "https://photos.google.com",
    webUrl: "https://photos.google.com",
    aliases: ["photos", "gallery", "pictures", "album", "screenshots"],
    supportedActions: ["open_app", "search"],
    isFavorite: false,
  },
  {
    id: "uber",
    name: "Uber",
    packageName: "com.ubercab",
    category: "Navigation",
    description: "Book a ride or schedule airport pickup.",
    icon: "car",
    accentHex: "#18181B",
    schemeUri: "uber://",
    webUrl: "https://m.uber.com",
    aliases: ["uber", "cab", "ride", "taxi", "car", "airport ride"],
    supportedActions: ["open_app", "book_ride", "navigate"],
    isFavorite: false,
  },
  {
    id: "weather",
    name: "Weather",
    packageName: "com.google.android.apps.weather",
    category: "Utility",
    description: "Check live temperature, forecast, and rain alerts.",
    icon: "cloud-sun",
    accentHex: "#0284C7",
    schemeUri: "https://www.google.com/search?q=weather",
    webUrl: "https://www.google.com/search?q=weather",
    aliases: ["weather", "forecast", "temperature", "rain", "umbrella"],
    supportedActions: ["open_app", "check_weather"],
    isFavorite: false,
  },
  {
    id: "instagram",
    name: "Instagram",
    packageName: "com.instagram.android",
    category: "Social",
    description: "Stories, reels, messages, and feed.",
    icon: "instagram",
    accentHex: "#BE185D",
    schemeUri: "instagram://app",
    webUrl: "https://www.instagram.com",
    aliases: ["instagram", "insta", "ig", "reels", "stories"],
    supportedActions: ["open_app", "search"],
    isFavorite: false,
  },
  {
    id: "contacts",
    name: "Contacts",
    packageName: "com.google.android.contacts",
    category: "Communication",
    description: "Look up phone numbers, emails, and saved contacts.",
    icon: "users",
    accentHex: "#1E40AF",
    schemeUri: "content://contacts/people/",
    webUrl: "https://contacts.google.com",
    aliases: ["contacts", "address book", "phonebook", "find number"],
    supportedActions: ["open_app", "search"],
    isFavorite: false,
  },
  {
    id: "slack",
    name: "Slack",
    packageName: "com.Slack",
    category: "Productivity",
    description: "Team channels, work messages, and huddles.",
    icon: "hash",
    accentHex: "#5B21B6",
    schemeUri: "slack://open",
    webUrl: "https://app.slack.com",
    aliases: ["slack", "work chat", "team message", "channel"],
    supportedActions: ["open_app", "send_message", "search"],
    isFavorite: false,
  },
];

export const EXAMPLE_COMMANDS: string[] = [
  "Take me to the nearest coffee shop",
  "Play lo-fi focus beats on Spotify",
  "Send a WhatsApp message to Maya saying I am 5 minutes late",
  "Set a 10 minute timer for pasta",
  "Open the camera to scan a receipt",
  "Turn on Bluetooth settings",
];

const ACTION_LABELS: Record<string, string> = {
  open_app: "Launch App",
  search: "Search Inside App",
  navigate: "Start Navigation",
  play_media: "Play Media",
  send_message: "Compose Message",
  call: "Start Call",
  set_timer: "Set Timer",
  set_alarm: "Set Alarm",
  compose_email: "Draft Email",
  create_note: "Create Note",
  take_photo: "Open Camera",
  calculate: "Calculate",
  toggle_setting: "Open Setting",
  check_weather: "Check Weather",
  book_ride: "Book Ride",
  unknown: "Unrecognized Command",
};

export function formatActionLabel(action: string): string {
  return ACTION_LABELS[action] || action.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  if (mins > 0) return secs > 0 ? `${mins}m ${secs}s` : `${mins} min`;
  return `${secs} sec`;
}

export function buildLaunchPlan(
  app: AndroidAppRecord | undefined,
  action: string,
  params: CommandParameters,
): LaunchPlan {
  if (!app) {
    return {
      deepLinkUri: "",
      intentUri: "",
      webFallbackUrl: "",
      adbCommand: "",
      actionLabel: formatActionLabel(action),
    };
  }

  const enc = (val?: string) => encodeURIComponent(val?.trim() || "");
  let webFallbackUrl = app.webUrl;
  let deepLinkUri = app.schemeUri || app.webUrl;
  let intentUri = `intent://#Intent;package=${app.packageName};S.browser_fallback_url=${enc(app.webUrl)};end`;
  let adbCommand = `adb shell monkey -p ${app.packageName} -c android.intent.category.LAUNCHER 1`;

  const query = params.query || params.destination || "";

  switch (app.id) {
    case "maps": {
      if (params.destination || query) {
        const dest = params.destination || query;
        deepLinkUri = `google.navigation:q=${enc(dest)}`;
        webFallbackUrl = `https://www.google.com/maps/search/?api=1&query=${enc(dest)}`;
        intentUri = `intent://maps.google.com/maps?q=${enc(dest)}#Intent;scheme=https;package=${app.packageName};S.browser_fallback_url=${enc(webFallbackUrl)};end`;
        adbCommand = `adb shell am start -a android.intent.action.VIEW -d "geo:0,0?q=${dest.replace(/"/g, "")}" ${app.packageName}`;
      }
      break;
    }
    case "spotify": {
      if (query) {
        deepLinkUri = `spotify:search:${enc(query)}`;
        webFallbackUrl = `https://open.spotify.com/search/${enc(query)}`;
        intentUri = `intent://search/${enc(query)}#Intent;scheme=spotify;package=${app.packageName};S.browser_fallback_url=${enc(webFallbackUrl)};end`;
        adbCommand = `adb shell am start -a android.intent.action.VIEW -d "spotify:search:${enc(query)}" ${app.packageName}`;
      }
      break;
    }
    case "youtube": {
      if (query) {
        deepLinkUri = `vnd.youtube://results?search_query=${enc(query)}`;
        webFallbackUrl = `https://www.youtube.com/results?search_query=${enc(query)}`;
        intentUri = `intent://www.youtube.com/results?search_query=${enc(query)}#Intent;scheme=https;package=${app.packageName};S.browser_fallback_url=${enc(webFallbackUrl)};end`;
        adbCommand = `adb shell am start -a android.intent.action.VIEW -d "${webFallbackUrl}" ${app.packageName}`;
      }
      break;
    }
    case "whatsapp": {
      const msg = params.message ? enc(params.message) : "";
      if (msg) {
        deepLinkUri = `whatsapp://send?text=${msg}`;
        webFallbackUrl = `https://wa.me/?text=${msg}`;
        intentUri = `intent://send?text=${msg}#Intent;scheme=whatsapp;package=${app.packageName};S.browser_fallback_url=${enc(webFallbackUrl)};end`;
        adbCommand = `adb shell am start -a android.intent.action.VIEW -d "whatsapp://send?text=${msg}" ${app.packageName}`;
      }
      break;
    }
    case "messages": {
      const body = params.message ? `?body=${enc(params.message)}` : "";
      deepLinkUri = `sms:${body}`;
      webFallbackUrl = `https://messages.google.com/web`;
      intentUri = `intent://#Intent;scheme=sms;package=${app.packageName};end`;
      adbCommand = `adb shell am start -a android.intent.action.SENDTO -d "sms:" ${params.message ? `--es sms_body "${params.message.replace(/"/g, "")}"` : ""} ${app.packageName}`;
      break;
    }
    case "phone": {
      const recipient = params.recipient || "";
      deepLinkUri = `tel:${enc(recipient)}`;
      webFallbackUrl = `tel:${enc(recipient)}`;
      intentUri = `intent://#Intent;scheme=tel;package=${app.packageName};end`;
      adbCommand = `adb shell am start -a android.intent.action.DIAL -d "tel:${recipient.replace(/"/g, "")}"`;
      break;
    }
    case "gmail": {
      const subject = params.subject ? `subject=${enc(params.subject)}` : "";
      const body = params.message ? `body=${enc(params.message)}` : "";
      const qs = [subject, body].filter(Boolean).join("&");
      deepLinkUri = `mailto:${qs ? `?${qs}` : ""}`;
      webFallbackUrl = `https://mail.google.com/mail/?view=cm${subject ? `&su=${enc(params.subject)}` : ""}${body ? `&body=${enc(params.message)}` : ""}`;
      intentUri = `intent://#Intent;scheme=mailto;package=${app.packageName};S.browser_fallback_url=${enc(webFallbackUrl)};end`;
      adbCommand = `adb shell am start -a android.intent.action.SENDTO -d "mailto:" ${app.packageName}`;
      break;
    }
    case "clock": {
      if (action === "set_timer" && params.durationSeconds) {
        const secs = Math.max(1, Math.round(params.durationSeconds));
        webFallbackUrl = `https://www.google.com/search?q=${secs}+second+timer`;
        intentUri = `intent://#Intent;action=android.intent.action.SET_TIMER;i.android.intent.extra.alarm.LENGTH=${secs};B.android.intent.extra.alarm.SKIP_UI=false;package=${app.packageName};end`;
        adbCommand = `adb shell am start -a android.intent.action.SET_TIMER --ei android.intent.extra.alarm.LENGTH ${secs} --ez android.intent.extra.alarm.SKIP_UI false`;
      } else if (action === "set_alarm" && params.time) {
        const parts = params.time.split(":");
        const hr = Number(parts[0]) || 7;
        const min = Number(parts[1]) || 0;
        intentUri = `intent://#Intent;action=android.intent.action.SET_ALARM;i.android.intent.extra.alarm.HOUR=${hr};i.android.intent.extra.alarm.MINUTES=${min};package=${app.packageName};end`;
        adbCommand = `adb shell am start -a android.intent.action.SET_ALARM --ei android.intent.extra.alarm.HOUR ${hr} --ei android.intent.extra.alarm.MINUTES ${min}`;
      }
      break;
    }
    case "camera": {
      intentUri = `intent://#Intent;action=android.media.action.STILL_IMAGE_CAMERA;package=${app.packageName};end`;
      adbCommand = `adb shell am start -a android.media.action.STILL_IMAGE_CAMERA`;
      break;
    }
    case "chrome": {
      if (query) {
        webFallbackUrl = `https://www.google.com/search?q=${enc(query)}`;
        deepLinkUri = webFallbackUrl;
        intentUri = `intent://www.google.com/search?q=${enc(query)}#Intent;scheme=https;package=${app.packageName};S.browser_fallback_url=${enc(webFallbackUrl)};end`;
        adbCommand = `adb shell am start -a android.intent.action.VIEW -d "${webFallbackUrl}" ${app.packageName}`;
      }
      break;
    }
    case "calculator": {
      if (params.expression) {
        webFallbackUrl = `https://www.google.com/search?q=${enc(params.expression)}`;
      }
      intentUri = `intent://#Intent;action=android.intent.action.MAIN;category=android.intent.category.APP_CALCULATOR;package=${app.packageName};end`;
      adbCommand = `adb shell am start -a android.intent.action.MAIN -c android.intent.category.APP_CALCULATOR`;
      break;
    }
    case "settings": {
      const s = (params.settingName || "").toLowerCase();
      let settingsAction = "android.settings.SETTINGS";
      if (s.includes("wifi") || s.includes("wi-fi")) settingsAction = "android.settings.WIFI_SETTINGS";
      else if (s.includes("bluetooth")) settingsAction = "android.settings.BLUETOOTH_SETTINGS";
      else if (s.includes("display") || s.includes("brightness")) settingsAction = "android.settings.DISPLAY_SETTINGS";
      else if (s.includes("sound") || s.includes("volume")) settingsAction = "android.settings.SOUND_SETTINGS";
      else if (s.includes("battery")) settingsAction = "android.settings.BATTERY_SAVER_SETTINGS";
      intentUri = `intent://#Intent;action=${settingsAction};end`;
      adbCommand = `adb shell am start -a ${settingsAction}`;
      break;
    }
    case "uber": {
      if (params.destination) {
        deepLinkUri = `uber://?action=setPickup&dropoff[formatted_address]=${enc(params.destination)}`;
        webFallbackUrl = `https://m.uber.com/looking?dropoff[formatted_address]=${enc(params.destination)}`;
        intentUri = `intent://?action=setPickup&dropoff[formatted_address]=${enc(params.destination)}#Intent;scheme=uber;package=${app.packageName};S.browser_fallback_url=${enc(webFallbackUrl)};end`;
        adbCommand = `adb shell am start -a android.intent.action.VIEW -d "${deepLinkUri}" ${app.packageName}`;
      }
      break;
    }
    case "weather": {
      const q = params.destination ? `weather ${params.destination}` : "weather today";
      webFallbackUrl = `https://www.google.com/search?q=${enc(q)}`;
      deepLinkUri = webFallbackUrl;
      intentUri = `intent://www.google.com/search?q=${enc(q)}#Intent;scheme=https;S.browser_fallback_url=${enc(webFallbackUrl)};end`;
      adbCommand = `adb shell am start -a android.intent.action.VIEW -d "${webFallbackUrl}"`;
      break;
    }
    default: {
      if (app.webUrl && query) {
        webFallbackUrl = app.webUrl;
      }
      intentUri = `intent://#Intent;package=${app.packageName};S.browser_fallback_url=${enc(app.webUrl)};end`;
      break;
    }
  }

  return {
    deepLinkUri,
    intentUri,
    webFallbackUrl,
    adbCommand,
    actionLabel: formatActionLabel(action),
  };
}
