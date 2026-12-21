export const themes = ["dark", "light", "system"] as const;
export const accents = ["violet", "jade", "amber"] as const;

export type ThemeMode = (typeof themes)[number];
export type Accent = (typeof accents)[number];

export interface MeloAppearance {
  theme: ThemeMode;
  accent: Accent;
}

const preferenceKey = "melo:appearance";
const defaultAppearance: MeloAppearance = { theme: "dark", accent: "violet" };

export function loadMeloAppearance(): MeloAppearance {
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(preferenceKey) ?? "null"
    );
    if (!stored || typeof stored !== "object") return defaultAppearance;
    const { theme, accent } = stored as Partial<MeloAppearance>;
    return {
      theme: theme && themes.includes(theme) ? theme : defaultAppearance.theme,
      accent:
        accent && accents.includes(accent) ? accent : defaultAppearance.accent,
    };
  } catch {
    return defaultAppearance;
  }
}

export function applyMeloAppearance(appearance: MeloAppearance) {
  document.documentElement.dataset.meloTheme = appearance.theme;
  document.documentElement.dataset.meloAccent = appearance.accent;
}

export function saveMeloAppearance(appearance: MeloAppearance) {
  localStorage.setItem(preferenceKey, JSON.stringify(appearance));
  applyMeloAppearance(appearance);
}

applyMeloAppearance(loadMeloAppearance());
window.addEventListener("storage", (event) => {
  if (event.key === preferenceKey) applyMeloAppearance(loadMeloAppearance());
});
