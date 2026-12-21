import { useMemo, useState } from "react";
import { Search, Plus, Star, Trash2, X, ArrowUpRight, Check } from "lucide-react";
import { AndroidAppRecord, AppCategory, AppIconKey } from "../types";
import { AppIconGlyph } from "./AppIconGlyph";

interface AppsDirectoryProps {
  apps: AndroidAppRecord[];
  onAddApp: (app: AndroidAppRecord) => void;
  onUpdateAliases: (appId: string, aliases: string[]) => void;
  onToggleFavorite: (appId: string) => void;
  onDeleteApp: (appId: string) => void;
  onQuickOpen: (app: AndroidAppRecord) => void;
}

const CATEGORIES: Array<"All" | AppCategory> = [
  "All",
  "Communication",
  "Navigation",
  "Media",
  "Productivity",
  "Utility",
  "Social",
  "System",
];

const ICON_OPTIONS: AppIconKey[] = [
  "smartphone",
  "message",
  "music",
  "video",
  "map",
  "camera",
  "mail",
  "notes",
  "globe",
  "shopping-bag",
  "folder",
  "terminal",
];

const ACCENT_OPTIONS = [
  "#D94826",
  "#1D4ED8",
  "#15803D",
  "#0F766E",
  "#B45309",
  "#4338CA",
  "#BE185D",
  "#334155",
];

export function AppsDirectory({
  apps,
  onAddApp,
  onUpdateAliases,
  onToggleFavorite,
  onDeleteApp,
  onQuickOpen,
}: AppsDirectoryProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<"All" | AppCategory>("All");
  const [editingAppId, setEditingAppId] = useState<string | null>(null);
  const [aliasDraft, setAliasDraft] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);

  // Add custom app form state
  const [newName, setNewName] = useState("");
  const [newPackage, setNewPackage] = useState("");
  const [newWebUrl, setNewWebUrl] = useState("");
  const [newCategory, setNewCategory] = useState<AppCategory>("Utility");
  const [newAliases, setNewAliases] = useState("");
  const [newIcon, setNewIcon] = useState<AppIconKey>("smartphone");
  const [newAccent, setNewAccent] = useState("#D94826");
  const [formError, setFormError] = useState<string | null>(null);

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return apps.filter((app) => {
      const catMatch = selectedCategory === "All" || app.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        app.name.toLowerCase().includes(q) ||
        app.packageName.toLowerCase().includes(q) ||
        app.description.toLowerCase().includes(q) ||
        app.aliases.some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [apps, searchQuery, selectedCategory]);

  const startEditAliases = (app: AndroidAppRecord) => {
    setEditingAppId(app.id);
    setAliasDraft(app.aliases.join(", "));
  };

  const saveAliases = (appId: string) => {
    const parsed = aliasDraft
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    onUpdateAliases(appId, parsed);
    setEditingAppId(null);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    const pkg = newPackage.trim() || `com.custom.${name.toLowerCase().replace(/[^a-z0-9]+/g, "")}`;
    const url = newWebUrl.trim();
    if (!name) {
      setFormError("Please enter an app name.");
      return;
    }

    const safeUrl = url && /^https?:\/\//i.test(url) ? url : url ? `https://${url}` : "";
    const aliases = newAliases
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const record: AndroidAppRecord = {
      id: `custom-${Date.now()}`,
      name,
      packageName: pkg,
      category: newCategory,
      description: `Custom Android app (${pkg}).`,
      icon: newIcon,
      accentHex: newAccent,
      schemeUri: safeUrl || `android-app://${pkg}`,
      webUrl: safeUrl,
      aliases: aliases.length > 0 ? aliases : [name.toLowerCase()],
      supportedActions: ["open_app", "search"],
      isCustom: true,
      isFavorite: true,
    };

    onAddApp(record);
    setNewName("");
    setNewPackage("");
    setNewWebUrl("");
    setNewAliases("");
    setFormError(null);
    setShowAddModal(false);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#111318] dark:text-[#F4F6F8]">
            Android App Registry
          </h1>
          <p className="text-sm text-[#5A6270] dark:text-[#9AA3B2] mt-1">
            Manage {apps.length} launch targets and customize the natural language phrases that trigger each app.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="min-h-[44px] px-5 rounded-xl bg-[#D94826] hover:bg-[#C03A1B] text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Custom App
        </button>
      </div>

      {/* Search and Category Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#5A6270] dark:text-[#9AA3B2] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search app name, package, or voice phrase..."
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-white dark:bg-[#171A21] border border-[#E4E7EB] dark:border-[#262A34] text-sm text-[#111318] dark:text-[#F4F6F8] placeholder:text-[#7D8696] focus:outline-none focus:border-[#D94826]"
          />
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-1">
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCategory === category
                  ? "bg-[#111318] dark:bg-[#F4F6F8] text-white dark:text-[#111318]"
                  : "text-[#5A6270] dark:text-[#9AA3B2] hover:bg-white dark:hover:bg-[#171A21] hover:text-[#111318] dark:hover:text-[#F4F6F8]"
              }`}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      {/* App Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredApps.map((app) => {
          const isEditing = editingAppId === app.id;
          return (
            <article
              key={app.id}
              className="bg-white dark:bg-[#171A21] rounded-2xl border border-[#E4E7EB] dark:border-[#262A34] p-5 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-11 h-11 rounded-xl text-white flex items-center justify-center shrink-0"
                    style={{ backgroundColor: app.accentHex }}
                  >
                    <AppIconGlyph icon={app.icon} className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-[#111318] dark:text-[#F4F6F8] truncate">
                      {app.name}
                    </h2>
                    <p className="font-mono text-[11px] text-[#5A6270] dark:text-[#9AA3B2] truncate">
                      {app.packageName}
                    </p>
                  </div>
                </div>

                <div className="flex items-center shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(app.id)}
                    aria-label={app.isFavorite ? `Remove ${app.name} from favorites` : `Favorite ${app.name}`}
                    className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#5A6270] dark:text-[#9AA3B2] hover:text-[#D94826] cursor-pointer"
                  >
                    <Star
                      className={`w-4 h-4 ${app.isFavorite ? "fill-[#D94826] text-[#D94826]" : ""}`}
                    />
                  </button>
                  {app.isCustom && (
                    <button
                      type="button"
                      onClick={() => onDeleteApp(app.id)}
                      aria-label={`Delete ${app.name}`}
                      className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#5A6270] dark:text-[#9AA3B2] hover:text-[#D94826] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <p className="text-xs text-[#5A6270] dark:text-[#9AA3B2] leading-relaxed">
                {app.description}
              </p>

              {/* Voice Aliases */}
              <div className="pt-2 border-t border-[#E4E7EB] dark:border-[#262A34] flex flex-col gap-2">
                {isEditing ? (
                  <div className="flex flex-col gap-2">
                    <label className="text-[11px] text-[#5A6270] dark:text-[#9AA3B2]">
                      Comma-separated voice triggers
                    </label>
                    <input
                      type="text"
                      value={aliasDraft}
                      onChange={(e) => setAliasDraft(e.target.value)}
                      className="min-h-[40px] px-3 rounded-lg bg-[#F6F7F8] dark:bg-[#0F1115] border border-[#E4E7EB] dark:border-[#262A34] text-xs text-[#111318] dark:text-[#F4F6F8]"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => saveAliases(app.id)}
                        className="min-h-[36px] px-3 rounded-lg bg-[#111318] dark:bg-[#F4F6F8] text-white dark:text-[#111318] text-xs font-medium flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingAppId(null)}
                        className="min-h-[36px] px-3 rounded-lg border border-[#E4E7EB] dark:border-[#262A34] text-xs text-[#5A6270] dark:text-[#9AA3B2] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] text-[#5A6270] dark:text-[#9AA3B2] truncate">
                      Triggers: <span className="text-[#111318] dark:text-[#F4F6F8]">{app.aliases.join(", ")}</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => startEditAliases(app)}
                      className="text-[11px] font-medium text-[#D94826] hover:underline whitespace-nowrap shrink-0 cursor-pointer min-h-[32px] px-1"
                    >
                      Edit
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-auto pt-1 flex items-center justify-between">
                <span className="text-[11px] text-[#5A6270] dark:text-[#9AA3B2]">
                  {app.category}{app.isCustom ? " · Custom" : ""}
                </span>
                <button
                  type="button"
                  onClick={() => onQuickOpen(app)}
                  className="min-h-[36px] px-3 rounded-lg text-xs font-medium text-[#111318] dark:text-[#F4F6F8] hover:bg-[#F6F7F8] dark:hover:bg-[#222630] transition-colors flex items-center gap-1 cursor-pointer"
                >
                  Open
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {filteredApps.length === 0 && (
        <div className="bg-white dark:bg-[#171A21] rounded-2xl border border-[#E4E7EB] dark:border-[#262A34] p-10 text-center text-sm text-[#5A6270] dark:text-[#9AA3B2]">
          No apps match “{searchQuery}”. Try another filter or add a custom Android app.
        </div>
      )}

      {/* Add Custom App Modal */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add Custom Android App"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onSubmit={handleAddSubmit}
            className="w-full sm:max-w-lg bg-white dark:bg-[#171A21] rounded-t-3xl sm:rounded-3xl border border-[#E4E7EB] dark:border-[#262A34] p-6 flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="w-10 h-1 bg-[#D0D5DD] dark:bg-[#3A404E] rounded-full mx-auto sm:hidden" />
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#111318] dark:text-[#F4F6F8]">
                Add Custom Android App
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Close modal"
                className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#5A6270] hover:text-[#111318] dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && <p className="text-xs text-[#D94826]">{formError}</p>}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-xs font-medium text-[#5A6270] dark:text-[#9AA3B2]">
                App Name
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Notion"
                  className="min-h-[44px] px-3 rounded-xl bg-[#F6F7F8] dark:bg-[#0F1115] border border-[#E4E7EB] dark:border-[#262A34] text-sm text-[#111318] dark:text-[#F4F6F8]"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-medium text-[#5A6270] dark:text-[#9AA3B2]">
                Category
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as AppCategory)}
                  className="min-h-[44px] px-3 rounded-xl bg-[#F6F7F8] dark:bg-[#0F1115] border border-[#E4E7EB] dark:border-[#262A34] text-sm text-[#111318] dark:text-[#F4F6F8]"
                >
                  {CATEGORIES.filter((c) => c !== "All").map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="flex flex-col gap-1 text-xs font-medium text-[#5A6270] dark:text-[#9AA3B2]">
              Android Package Name (optional)
              <input
                type="text"
                value={newPackage}
                onChange={(e) => setNewPackage(e.target.value)}
                placeholder="e.g., notion.id"
                className="min-h-[44px] px-3 rounded-xl bg-[#F6F7F8] dark:bg-[#0F1115] border border-[#E4E7EB] dark:border-[#262A34] text-sm font-mono text-[#111318] dark:text-[#F4F6F8]"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-[#5A6270] dark:text-[#9AA3B2]">
              Web Fallback URL (optional)
              <input
                type="text"
                value={newWebUrl}
                onChange={(e) => setNewWebUrl(e.target.value)}
                placeholder="https://www.notion.so"
                className="min-h-[44px] px-3 rounded-xl bg-[#F6F7F8] dark:bg-[#0F1115] border border-[#E4E7EB] dark:border-[#262A34] text-sm text-[#111318] dark:text-[#F4F6F8]"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-[#5A6270] dark:text-[#9AA3B2]">
              Voice Trigger Phrases (comma-separated)
              <input
                type="text"
                value={newAliases}
                onChange={(e) => setNewAliases(e.target.value)}
                placeholder="notion, workspace, docs, wiki"
                className="min-h-[44px] px-3 rounded-xl bg-[#F6F7F8] dark:bg-[#0F1115] border border-[#E4E7EB] dark:border-[#262A34] text-sm text-[#111318] dark:text-[#F4F6F8]"
              />
            </label>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-[#5A6270] dark:text-[#9AA3B2]">Icon</span>
              <div className="flex flex-wrap gap-2">
                {ICON_OPTIONS.map((icon) => (
                  <button
                    key={icon}
                    type="button"
                    onClick={() => setNewIcon(icon)}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center border transition-colors cursor-pointer ${
                      newIcon === icon
                        ? "border-[#D94826] bg-[#D94826]/10 text-[#D94826]"
                        : "border-[#E4E7EB] dark:border-[#262A34] text-[#5A6270] dark:text-[#9AA3B2]"
                    }`}
                  >
                    <AppIconGlyph icon={icon} className="w-4 h-4" />
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-[#5A6270] dark:text-[#9AA3B2]">Accent Color</span>
              <div className="flex flex-wrap gap-2">
                {ACCENT_OPTIONS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setNewAccent(hex)}
                    aria-label={`Select color ${hex}`}
                    className={`w-9 h-9 rounded-full cursor-pointer transition-transform ${
                      newAccent === hex ? "ring-2 ring-offset-2 ring-[#111318] dark:ring-[#F4F6F8] scale-105" : ""
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="min-h-[44px] px-4 rounded-xl border border-[#E4E7EB] dark:border-[#262A34] text-sm font-medium text-[#5A6270] dark:text-[#9AA3B2] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-[#D94826] hover:bg-[#C03A1B] text-white text-sm font-medium cursor-pointer"
              >
                Save App
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
