import { crossfadeTheme } from "./animations";

const KEY = "bt-theme";

export const isDark = () =>
  typeof document !== "undefined" && document.documentElement.classList.contains("dark");

export async function toggleTheme(): Promise<boolean> {
  const next = !isDark();
  await crossfadeTheme();

  document.documentElement.classList.toggle("dark", next);
  try {
    localStorage.setItem(KEY, next ? "dark" : "light");
  } catch {
    // Private browsing: the theme simply does not persist.
  }
  return next;
}
