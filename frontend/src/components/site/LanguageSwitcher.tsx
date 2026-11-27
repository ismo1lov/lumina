import { useI18n, type Lang } from "@/lib/i18n";

const options: { lang: Lang; label: string; full: string; flag: string }[] = [
  { lang: "uz", label: "UZ", full: "O‘zbekcha", flag: "/flags/uz.png" },
  { lang: "ru", label: "RU", full: "Русский", flag: "/flags/ru.png" },
];

export function LanguageSwitcher({
  className = "",
  variant = "compact",
}: {
  className?: string;
  /** "compact" — small UZ / RU toggle, "full" — two labelled buttons, "flags" — country flags. */
  variant?: "compact" | "full" | "flags";
}) {
  const { lang, setLang, t } = useI18n();

  if (variant === "full") {
    return (
      <div
        className={`grid gap-2 sm:grid-cols-2 ${className}`}
        role="group"
        aria-label={t("Language")}
      >
        {options.map((option) => (
          <button
            key={option.lang}
            type="button"
            onClick={() => setLang(option.lang)}
            aria-pressed={lang === option.lang}
            className={`cursor-pointer rounded-xl border px-4 py-3 text-left text-sm transition-colors ${
              lang === option.lang
                ? "border-walnut bg-walnut text-cream"
                : "border-border bg-background/50 text-muted-foreground hover:border-walnut/40 hover:text-walnut"
            }`}
          >
            {option.full}
          </button>
        ))}
      </div>
    );
  }

  if (variant === "flags") {
    return (
      <div
        className={`flex items-center gap-2 ${className}`}
        role="group"
        aria-label={t("Language")}
      >
        {options.map((option) => {
          const selected = lang === option.lang;
          return (
            <button
              key={option.lang}
              type="button"
              onClick={() => setLang(option.lang)}
              aria-label={option.full}
              aria-pressed={selected}
              title={option.full}
              className={`relative flex h-5 w-7 shrink-0 cursor-pointer items-center justify-center transition-all duration-300 ${
                selected
                  ? "opacity-100 shadow-[0_2px_8px_-2px_rgba(255,255,255,0.9)]"
                  : "opacity-50 hover:opacity-100"
              }`}
            >
              <img
                src={option.flag}
                alt={option.full}
                className="pointer-events-none absolute inset-0 size-full rounded-[3px] border border-border object-cover"
              />
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className={`flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.16em] ${className}`}
      aria-label={t("Language")}
    >
      {options.map((option, index) => (
        <span key={option.lang} className="flex items-center gap-1">
          {index > 0 && <span className="text-muted-foreground/40">/</span>}
          <button
            type="button"
            onClick={() => setLang(option.lang)}
            aria-label={option.full}
            aria-pressed={lang === option.lang}
            className={`cursor-pointer rounded px-1 py-0.5 transition-colors ${
              lang === option.lang
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {option.label}
          </button>
        </span>
      ))}
    </div>
  );
}
