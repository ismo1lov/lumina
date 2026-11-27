import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  AlertTriangle,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Languages,
  LogOut,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";

import { AdminShell } from "@/components/admin/AdminShell";
import { AccountCard, AccountNav } from "@/components/admin/AccountLayout";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useConfirm } from "@/lib/use-confirm";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/admin/account")({
  head: () => ({
    meta: [{ title: "Hisob sozlamalari — Lumina Admin" }, { name: "robots", content: "noindex" }],
  }),
  component: AccountPage,
});

const inputClass =
  "w-full rounded-xl border border-input bg-background/50 px-4 py-3 text-sm outline-none transition-all duration-300 focus:border-walnut focus:bg-white focus:ring-4 focus:ring-walnut/10 dark:focus:bg-card";

function AccountPage() {
  const { t, lang, setLang } = useI18n();
  const { user, loading } = useAuth();
  const { confirm, dialog } = useConfirm();

  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [conf, setConf] = useState("");
  const [show, setShow] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [twoFactor, setTwoFactor] = useState(false);
  const [twoFactorBusy, setTwoFactorBusy] = useState(false);

  const changePassword = async () => {
    if (next !== conf) {
      toast.error(t("New passwords do not match"));
      return;
    }
    setPwBusy(true);
    try {
      await api.patch("/admin/password", { currentPassword: cur, newPassword: next });
      setCur("");
      setNext("");
      setConf("");
      toast.success(t("Password changed successfully"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Failed to change password"));
    } finally {
      setPwBusy(false);
    }
  };

  const toggleTwoFactor = async (value: boolean) => {
    setTwoFactorBusy(true);
    try {
      await api.patch("/admin/account/security", { twoFactor: value });
      setTwoFactor(value);
      toast.success(
        value ? t("Two-factor authentication enabled") : t("Two-factor authentication disabled"),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Failed to save"));
    } finally {
      setTwoFactorBusy(false);
    }
  };

  const logoutAll = async () => {
    const ok = await confirm({
      title: t("Log out of all devices?"),
      description: t(
        "Every signed-in device will be signed out. You will stay signed in on this one.",
      ),
      confirmLabel: t("Log out all devices"),
      destructive: true,
    });
    if (!ok) return;
    localStorage.removeItem("lumina-admin-token");
    localStorage.removeItem("lumina-admin-user");
    window.location.href = "/admin/login";
  };

  if (loading) return null;

  return (
    <AdminShell active="account">
      <AccountNav />

      <div className="space-y-6">
        {/* Row 1 — password (wide) next to language */}
        <div className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <AccountCard
            title={t("Change password")}
            description={t("Use at least 6 characters and avoid common passwords.")}
            icon={KeyRound}
          >
            <div className="grid gap-4 md:grid-cols-3">
              <Field label={t("Current password")}>
                <input
                  type="password"
                  value={cur}
                  onChange={(e) => setCur(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label={t("New password")}>
                <input
                  type={show ? "text" : "password"}
                  value={next}
                  onChange={(e) => setNext(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label={t("Confirm")}>
                <input
                  type={show ? "text" : "password"}
                  value={conf}
                  onChange={(e) => setConf(e.target.value)}
                  className={inputClass}
                />
              </Field>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground transition-colors hover:text-walnut"
              >
                {show ? <EyeOff size={14} /> : <Eye size={14} />}
                {show ? t("Hide passwords") : t("Show passwords")}
              </button>

              <button
                type="button"
                onClick={changePassword}
                disabled={pwBusy}
                className="flex cursor-pointer items-center gap-2 rounded-xl bg-walnut px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-cream transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {pwBusy ? (
                  <span className="size-3.5 animate-spin rounded-full border-2 border-cream/30 border-t-cream" />
                ) : (
                  <Check size={13} strokeWidth={2.4} />
                )}
                {t("Change password")}
              </button>
            </div>
          </AccountCard>

          {/* Language — same height as the password card */}
          <AccountCard
            title={t("Language")}
            description={t("Choose the language of the admin panel.")}
            icon={Languages}
          >
            <div className="flex h-full flex-col justify-center gap-3">
              <LanguageRow
                label={t("O‘zbekcha")}
                flag="/flags/uz.png"
                active={lang === "uz"}
                onClick={() => setLang("uz")}
              />
              <LanguageRow
                label={t("Русский")}
                flag="/flags/ru.png"
                active={lang === "ru"}
                onClick={() => setLang("ru")}
              />
            </div>
          </AccountCard>
        </div>

        {/* Row 2 — security */}
        <AccountCard
          title={t("Security")}
          description={t("Extra protection on top of your password.")}
          icon={ShieldCheck}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-cream text-walnut dark:bg-muted dark:text-foreground">
                <Smartphone size={18} strokeWidth={1.6} />
              </span>
              <div>
                <p className="text-sm font-semibold">{t("Two-factor authentication (2FA)")}</p>
                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                  {t("Ask for a one-time code from your phone when signing in.")}
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={twoFactor}
              onClick={() => toggleTwoFactor(!twoFactor)}
              disabled={twoFactorBusy}
              className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors disabled:opacity-60 ${
                twoFactor ? "bg-walnut" : "bg-cream dark:bg-muted"
              }`}
            >
              <span
                className={`absolute top-1 size-5 rounded-full bg-white shadow transition-transform ${
                  twoFactor ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>
        </AccountCard>

        {/* Row 3 — signed in as */}
        <AccountCard title={t("Signed in as")} icon={ShieldCheck}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-display text-lg">{user?.name}</p>
              <p className="mt-1 text-xs text-muted-foreground">{user?.email}</p>
            </div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
              {lang === "uz" ? "O‘zbekcha" : "Русский"}
            </p>
          </div>
        </AccountCard>

        {/* Row 4 — danger zone spans the full width */}
        <AccountCard
          title={t("Danger zone")}
          description={t("These actions affect your whole account.")}
          icon={AlertTriangle}
          tone="danger"
        >
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50/60 p-5 dark:border-red-900/40 dark:bg-red-950/20">
              <div className="min-w-0">
                <p className="text-sm font-semibold">{t("Log out of all devices")}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("Sign out everywhere except this browser.")}
                </p>
              </div>
              <button
                type="button"
                onClick={logoutAll}
                className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-red-300 bg-white px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-red-600 transition-colors hover:bg-red-600 hover:text-white"
              >
                <LogOut size={13} strokeWidth={2} />
                {t("Log out all devices")}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-cream/60 p-5">
              <div className="min-w-0">
                <p className="text-sm font-semibold">{t("Primary admin account")}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("The main admin account cannot be deleted.")}
                </p>
              </div>
              <span className="flex shrink-0 items-center gap-2 rounded-xl border border-emerald-600/20 bg-emerald-50 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700">
                <ShieldCheck size={13} strokeWidth={2} />
                {t("Protected")}
              </span>
            </div>
          </div>
        </AccountCard>
      </div>

      {dialog}
    </AdminShell>
  );
}

/** One language row — the flag sits next to the language name. */
function LanguageRow({
  label,
  flag,
  active,
  onClick,
}: {
  label: string;
  flag: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
        active ? "border-walnut bg-walnut/5" : "border-border hover:border-walnut/40"
      }`}
    >
      <span className="flex-1 text-sm font-medium">{label}</span>
      {active && <Check size={15} strokeWidth={2.4} className="text-walnut" />}
      <img src={flag} alt="" className="h-6 w-9 shrink-0 rounded-[3px] object-cover" />
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}
