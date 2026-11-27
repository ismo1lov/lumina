import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Camera, Check, Facebook, Globe, Instagram, Pencil, Send, User } from "lucide-react";
import { toast } from "sonner";

import { AdminShell, avatarUrl } from "@/components/admin/AdminShell";
import { AccountCard, AccountNav } from "@/components/admin/AccountLayout";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";

interface ProfileResponse {
  id: string;
  name: string;
  email: string;
  username: string;
  role: string;
  avatar: string;
  bio: string;
  phone: string;
  socials: {
    instagram?: string;
    telegram?: string;
    facebook?: string;
    website?: string;
  };
}

export const Route = createFileRoute("/admin/profile")({
  head: () => ({
    meta: [{ title: "Profilni tahrirlash — Lumina Admin" }, { name: "robots", content: "noindex" }],
  }),
  component: ProfilePage,
});

const inputClass =
  "w-full rounded-xl border border-input bg-background/50 px-4 py-3 text-sm outline-none transition-all duration-300 focus:border-walnut focus:bg-white focus:ring-4 focus:ring-walnut/10 disabled:opacity-60 dark:focus:bg-card";

function ProfilePage() {
  const { t } = useI18n();
  const { user, loading, setAuth } = useAuth();
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [avatar, setAvatar] = useState<string | undefined>(undefined);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [bio, setBio] = useState("");
  const [phone, setPhone] = useState("");
  const [socials, setSocials] = useState({
    instagram: "",
    telegram: "",
    facebook: "",
    website: "",
  });
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (loading) return;
    api
      .get<ProfileResponse>("/admin/profile")
      .then((data) => {
        setProfile(data);
        setName(data.name ?? "");
        setEmail(data.email ?? "");
        setBio(data.bio ?? "");
        setPhone(data.phone ?? "");
        setSocials({
          instagram: data.socials?.instagram ?? "",
          telegram: data.socials?.telegram ?? "",
          facebook: data.socials?.facebook ?? "",
          website: data.socials?.website ?? "",
        });
      })
      .catch(() => toast.error(t("Failed to load profile")));
  }, [loading, t]);

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) {
      toast.error(t("Image too large (max 2MB)"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setAvatar(reader.result as string);
    reader.readAsDataURL(f);
  };

  const save = async () => {
    setSaving(true);
    try {
      const body: Record<string, unknown> = { name, email, bio, phone, socials };
      if (avatar?.startsWith("data:")) body.avatar = avatar;
      const res = await api.patch<{ user: ProfileResponse }>("/admin/profile", body);
      setProfile(res.user);
      const token = localStorage.getItem("lumina-admin-token");
      if (token) setAuth(res.user, token);
      setAvatar(undefined);
      setEditing(false);
      toast.success(t("Profile updated successfully"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Failed to save"));
    } finally {
      setSaving(false);
    }
  };

  const currentAvatar =
    avatarUrl(avatar?.startsWith("data:") ? avatar : profile?.avatar) ?? "/admin-avatar.jpg";

  if (loading) return null;

  return (
    <AdminShell active="profile">
      <AccountNav />

      <div className="space-y-6">
        {/* Row 1 — the picture and the account card sit side by side */}
        <div className="grid items-stretch gap-6 lg:grid-cols-2">
          <AccountCard
            title={t("Profile picture")}
            description={t("Your photo is shown next to your orders and messages.")}
            icon={Camera}
          >
            <div className="flex flex-wrap items-center gap-5">
              <div className="relative">
                <img
                  src={currentAvatar}
                  alt=""
                  className="size-24 rounded-2xl object-cover ring-1 ring-border"
                />
                <label className="absolute -bottom-2 -right-2 grid size-9 cursor-pointer place-items-center rounded-full bg-walnut text-cream shadow-lg transition-transform hover:scale-110">
                  <Camera size={14} />
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={onFile}
                  />
                </label>
              </div>

              <div className="min-w-0">
                <p className="font-display text-lg">{profile?.name ?? user?.name}</p>
                <p className="mt-1 text-xs uppercase tracking-[0.14em] text-muted-foreground">
                  {t("Admin account")}
                </p>
              </div>
            </div>
          </AccountCard>

          <AccountCard title={t("Account")} icon={User}>
            <dl className="space-y-3 text-sm">
              <Row label={t("Login")} value={profile?.username || "—"} />
              <Row label={t("Role")} value={profile?.role ?? "—"} />
              <Row label={t("Email")} value={profile?.email ?? "—"} />
              <Row label={t("Phone number")} value={profile?.phone || "—"} />
            </dl>
          </AccountCard>
        </div>

        {/* Row 2 — personal details */}
        <AccountCard
          title={t("Personal details")}
          description={t("Your name, contact information and public description.")}
          icon={User}
          action={
            editing ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="cursor-pointer rounded-xl border border-border px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:border-walnut/40 hover:text-walnut"
                >
                  {t("Cancel")}
                </button>
                <button
                  type="button"
                  onClick={save}
                  disabled={saving}
                  className="flex cursor-pointer items-center gap-2 rounded-xl bg-walnut px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-cream transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  {saving ? (
                    <span className="size-3.5 animate-spin rounded-full border-2 border-cream/30 border-t-cream" />
                  ) : (
                    <Check size={13} strokeWidth={2.4} />
                  )}
                  {t("Save changes")}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="flex cursor-pointer items-center gap-2 rounded-xl border border-border px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:border-walnut/40 hover:text-walnut"
              >
                <Pencil size={13} strokeWidth={1.8} />
                {t("Edit")}
              </button>
            )
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("Full name")}>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={!editing}
                className={inputClass}
              />
            </Field>

            <Field label={t("Email")}>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={!editing}
                className={inputClass}
              />
            </Field>

            <Field label={t("Phone number")}>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={!editing}
                placeholder="+998 90 000 00 00"
                className={inputClass}
              />
            </Field>

            <Field label={t("Bio")}>
              <input
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                disabled={!editing}
                placeholder={t("Tell us a little about yourself")}
                className={inputClass}
              />
            </Field>
          </div>
        </AccountCard>

        {/* Row 3 — social links (always editable) */}
        <AccountCard
          title={t("Social links")}
          description={t("Where customers can find you online.")}
          icon={Globe}
          action={
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="flex cursor-pointer items-center gap-2 rounded-xl bg-walnut px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-cream transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {saving ? (
                <span className="size-3.5 animate-spin rounded-full border-2 border-cream/30 border-t-cream" />
              ) : (
                <Check size={13} strokeWidth={2.4} />
              )}
              {t("Save changes")}
            </button>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <SocialField
              label="Instagram"
              Icon={Instagram}
              value={socials.instagram}
              onChange={(v) => setSocials((s) => ({ ...s, instagram: v }))}
            />
            <SocialField
              label="Telegram"
              Icon={Send}
              value={socials.telegram}
              onChange={(v) => setSocials((s) => ({ ...s, telegram: v }))}
            />
            <SocialField
              label="Facebook"
              Icon={Facebook}
              value={socials.facebook}
              onChange={(v) => setSocials((s) => ({ ...s, facebook: v }))}
            />
            <SocialField
              label="Website"
              Icon={Globe}
              value={socials.website}
              onChange={(v) => setSocials((s) => ({ ...s, website: v }))}
            />
          </div>
        </AccountCard>
      </div>
    </AdminShell>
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

function SocialField({
  label,
  Icon,
  value,
  onChange,
}: {
  label: string;
  Icon: typeof Instagram;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
        {label}
      </label>
      <div className="relative">
        <Icon
          size={15}
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground/60"
        />
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={`https://${label.toLowerCase()}.com/...`}
          className="w-full rounded-xl border border-input bg-background/50 py-3 pl-10 pr-4 text-sm outline-none transition-all duration-300 focus:border-walnut focus:bg-white focus:ring-4 focus:ring-walnut/10 dark:focus:bg-card"
        />
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-2 last:border-0 last:pb-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="truncate text-sm font-medium">{value}</dd>
    </div>
  );
}
