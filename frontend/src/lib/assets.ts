import { API_BASE } from "./api";

const modules = import.meta.glob("../assets/**/*.{jpg,jpeg,png,webp,svg}", {
  eager: true,
  import: "default",
}) as Record<string, string>;

export function resolveAsset(path?: string | null): string | undefined {
  if (!path) return undefined;
  if (path.startsWith("/uploads")) return API_BASE + path;
  if (/^https?:\/\//i.test(path)) return path;
  if (path.startsWith("/src/assets/")) {
    const rel = `../assets/${path.slice("/src/assets/".length)}`;
    return modules[rel] || undefined;
  }
  return path;
}
