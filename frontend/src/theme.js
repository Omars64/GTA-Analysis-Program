const key = "gta-intel.theme";
const palettes = { gta6: "#130e26", gta5: "#111410" };

export function getTheme() {
  try {
    return localStorage.getItem(key) === "gta5" ? "gta5" : "gta6";
  } catch {
    return "gta6";
  }
}

export function applyTheme(theme) {
  const value = theme === "gta5" ? "gta5" : "gta6";
  document.documentElement.dataset.theme = value;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", palettes[value]);
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Theme still applies for this page. */
  }
}

export function getAccessibility() {
  try {
    return JSON.parse(
      localStorage.getItem("gta-intel.accessibility.v1") || "{}",
    );
  } catch {
    return {};
  }
}

export function applyAccessibility(preferences) {
  document.documentElement.dataset.largeText = preferences.largeText
    ? "true"
    : "false";
  document.documentElement.dataset.reduceMotion = preferences.reduceMotion
    ? "true"
    : "false";
  try {
    localStorage.setItem(
      "gta-intel.accessibility.v1",
      JSON.stringify(preferences),
    );
  } catch {
    /* Applies for this visit. */
  }
}
