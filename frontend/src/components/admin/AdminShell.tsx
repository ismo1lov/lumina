import { Link, useRouter } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import {
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CirclePlus,
  Languages,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Package,
  Pencil,
  Percent,
  Search,
  Settings,
  Sofa,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";

import { useAuth } from "@/lib/auth-context";
import { api, API_BASE } from "@/lib/api";
import { getRealtimeSocket } from "@/lib/realtime";
import { useI18n } from "@/lib/i18n";
import { useConfirm } from "@/lib/use-confirm";
import { ADMIN_EASE } from "@/components/admin/admin-motion";
import { LanguageSwitcher } from "@/components/site/LanguageSwitcher";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function avatarUrl(avatar?: string): string | null {
  if (!avatar) return null;
  if (avatar.startsWith("/uploads")) return API_BASE + avatar;
  return avatar;
}

export const adminNav: {
  id: string;
  label: string;
  tab: string;
  Icon: LucideIcon;
  /** Optional per-item icon size — some glyphs need a nudge to match. */
  iconSize?: number;
}[] = [
  { id: "overview", label: "Overview", tab: "overview", Icon: LayoutDashboard },
  { id: "orders", label: "Orders", tab: "orders", Icon: Package },
  { id: "products", label: "Products", tab: "products", Icon: Sofa },
  { id: "product-new", label: "Add product", tab: "product-new", Icon: CirclePlus, iconSize: 19 },
  { id: "discount", label: "Discount", tab: "discount", Icon: Percent },
  { id: "users", label: "Users", tab: "users", Icon: Users },
  { id: "messages", label: "Messages", tab: "messages", Icon: Mail },
];

/** Inline logo — keeps the same light tile in both light and dark mode. */
function AdminLogo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <rect width="100" height="100" rx="22" fill="var(--logo-tile)" />
      <rect x="60" y="10" width="10" height="19" rx="3" fill="#B87A5A" />
      <path
        d="M22 76 L22 40 L50 15 L78 40 L78 76 Z"
        fill="none"
        stroke="#2D2418"
        strokeWidth="10"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        x="41"
        y="43"
        width="18"
        height="18"
        rx="2"
        fill="none"
        stroke="#B87A5A"
        strokeWidth="5"
      />
    </svg>
  );
}

/** Admin brand block — favicon next to the LuminaAdmin wordmark. */
function AdminBrand({ compact = false, onClick }: { compact?: boolean; onClick?: () => void }) {
  return (
    <Link
      to="/admin"
      onClick={onClick}
      className="flex items-center gap-3 rounded-xl"
      aria-label="LuminaAdmin"
    >
      <AdminLogo className={`${compact ? "size-7" : "size-8"} shrink-0`} />
      <span
        className={`font-display tracking-tight text-foreground ${compact ? "text-lg" : "text-xl"}`}
      >
        LuminaAdmin<span className="text-accent">.</span>
      </span>
    </Link>
  );
}

/** Shape returned by GET /notifications for the signed-in admin. */
interface ShellNotification {
  id: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export function AdminShell({
  active,
  counts = {},
  children,
}: {
  active: string;
  /** Optional counter next to a nav item, e.g. orders: 12. */
  counts?: Record<string, number>;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const { user, logout } = useAuth();
  const { confirm, dialog } = useConfirm();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  /** Desktop side panel is collapsed on small screens of the desktop range. */
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<ShellNotification[]>([]);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");

  const unreadNotifications = notifications.filter((n) => !n.isRead).length;

  // Keep the bell in sync with the inbox and react instantly to new events.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const rows = await api.get<ShellNotification[]>("/notifications");
        if (!cancelled) setNotifications(rows);
      } catch {
        // A failed refresh must not break the admin layout.
      }
    };
    void load();
    const socket = getRealtimeSocket();
    socket?.on("notification:new", load);
    return () => {
      cancelled = true;
      socket?.off("notification:new", load);
    };
  }, []);

  /** Opening the panel marks everything as seen so the red dot disappears. */
  const openNotifications = async () => {
    const next = !notificationsOpen;
    setNotificationsOpen(next);
    if (next) setProfileOpen(false);
    if (!next) return;
    const unread = notifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    await Promise.all(
      unread.map((n) => api.patch(`/notifications/${n.id}/read`, { isRead: true }).catch(() => {})),
    );
  };

  /** Opening a notification takes the admin to the conversation list. */
  const openNotification = (notification: ShellNotification) => {
    setNotificationsOpen(false);
    if (!notification.isRead) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === notification.id ? { ...n, isRead: true } : n)),
      );
      void api.patch(`/notifications/${notification.id}/read`, { isRead: true }).catch(() => {});
    }
    void router.navigate({ to: "/admin", search: { tab: "messages" } });
  };

  const removeNotification = async (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    try {
      await api.delete(`/notifications/${id}`);
    } catch {
      // The row is already gone from the UI; a failed request is not critical.
    }
  };

  // Clicking anywhere outside an open popover closes it, on every breakpoint.
  useEffect(() => {
    if (!notificationsOpen && !profileOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        notificationsOpen &&
        notificationsRef.current &&
        !notificationsRef.current.contains(target)
      ) {
        setNotificationsOpen(false);
      }
      if (profileOpen && profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [notificationsOpen, profileOpen]);

  const handleLogout = async () => {
    const ok = await confirm({
      title: t("Sign out?"),
      description: t("Are you sure you want to sign out of the admin panel?"),
      confirmLabel: t("Yes, sign out"),
      cancelLabel: t("Cancel"),
    });
    if (!ok) return;
    logout();
    router.navigate({ to: "/admin/login" });
  };

  const toggleSidebar = () => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setMenuOpen(true);
      return;
    }
    setSidebarOpen((v) => !v);
  };

  const avatar = avatarUrl(user?.avatar);

  const navItems = (
    <nav className="space-y-1.5">
      {adminNav.map((n) => {
        const isActive = active === n.id;
        const count = counts[n.id];
        return (
          <Link
            key={n.id}
            to="/admin"
            search={{ tab: n.tab }}
            onClick={() => setMenuOpen(false)}
            title={t(n.label)}
            className={`flex items-center rounded-xl py-3 text-[13px] font-semibold first-letter:uppercase tracking-[0.01em] transition-colors ${
              sidebarOpen ? "gap-3 px-4" : "justify-center px-0"
            } ${
              isActive
                ? "bg-walnut text-cream shadow-[0_12px_28px_-14px_rgba(38,27,20,0.6)]"
                : "text-muted-foreground hover:bg-cream hover:text-walnut"
            }`}
          >
            <n.Icon size={n.iconSize ?? 16} strokeWidth={1.6} className="shrink-0" />
            {sidebarOpen && (
              <>
                <span className="flex-1">{t(n.label)}</span>
                {typeof count === "number" && count > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] tabular-nums ${
                      isActive ? "bg-cream/20 text-cream" : "bg-cream text-walnut"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </>
            )}
          </Link>
        );
      })}
    </nav>
  );

  const signOutButton = (
    <button
      type="button"
      onClick={handleLogout}
      title={t("Sign Out")}
      className={`flex w-full cursor-pointer items-center rounded-xl py-3 text-[13px] font-semibold first-letter:uppercase tracking-[0.01em] text-muted-foreground transition-colors hover:bg-cream hover:text-walnut ${
        sidebarOpen ? "gap-3 px-4" : "justify-center px-0"
      }`}
    >
      <LogOut size={15} strokeWidth={1.6} className="shrink-0" />
      {sidebarOpen && <span>{t("Sign Out")}</span>}
    </button>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="admin-scope min-h-screen bg-background text-foreground"
        data-sidebar={sidebarOpen ? "open" : "closed"}
      >
        {/* Desktop side panel — slides in from the left with a soft scale */}
        <motion.aside
          initial={{ opacity: 0, x: -28, scale: 0.98 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: ADMIN_EASE }}
          style={{ transformOrigin: "left center" }}
          className={`fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-border bg-white/80 dark:bg-background/80 backdrop-blur-xl transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:flex ${
            sidebarOpen ? "w-[264px]" : "w-[72px]"
          }`}
        >
          <div
            className={`flex h-20 shrink-0 items-center ${
              sidebarOpen ? "px-6" : "justify-center px-0"
            }`}
          >
            {sidebarOpen ? (
              <AdminBrand />
            ) : (
              <Link to="/admin" aria-label="LuminaAdmin" className="shrink-0">
                <AdminLogo className="size-8 shrink-0" />
              </Link>
            )}
          </div>

          <div className="mt-8 flex-1 overflow-y-auto px-3 pb-4">{navItems}</div>

          <div className="border-t border-border p-3">{signOutButton}</div>
        </motion.aside>

        {/* Mobile side panel */}
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              className="fixed inset-0 z-50 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <button
                type="button"
                aria-label={t("Close menu")}
                onClick={() => setMenuOpen(false)}
                className="absolute inset-0 bg-foreground/30"
              />
              <motion.aside
                initial={{ x: "-100%", opacity: 0, scale: 0.98 }}
                animate={{ x: 0, opacity: 1, scale: 1 }}
                exit={{ x: "-100%", opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.38, ease: ADMIN_EASE }}
                style={{ transformOrigin: "left center" }}
                className="absolute inset-y-0 left-0 flex w-[280px] flex-col border-r border-border bg-background"
              >
                <div className="flex h-16 items-center justify-between px-5">
                  <AdminBrand compact onClick={() => setMenuOpen(false)} />
                  <button
                    type="button"
                    onClick={() => setMenuOpen(false)}
                    aria-label={t("Close menu")}
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="mt-6 flex-1 overflow-y-auto px-3 pb-4">{navItems}</div>
                <div className="border-t border-border p-3">{signOutButton}</div>
              </motion.aside>
            </motion.div>
          )}
        </AnimatePresence>

        <main
          className={`relative z-10 transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            sidebarOpen ? "lg:pl-[264px]" : "lg:pl-[72px]"
          }`}
        >
          <motion.div
            initial={{ opacity: 0, y: -22, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: ADMIN_EASE }}
            style={{ transformOrigin: "top center" }}
            className="sticky top-0 z-30 border-b border-border bg-white/80 dark:bg-background/80 backdrop-blur-xl"
          >
            <div className="flex h-20 items-center gap-3 px-4 md:px-6 lg:px-8">
              {/* 1. Side panel toggle — same look as the search input */}
              <button
                type="button"
                onClick={toggleSidebar}
                aria-label={sidebarOpen ? t("Close menu") : t("Open menu")}
                title={sidebarOpen ? t("Close menu") : t("Open menu")}
                className="flex h-[42px] w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-xl border border-input bg-icon-surface text-muted-foreground transition-all duration-300 hover:border-walnut/40 hover:text-walnut focus:border-walnut focus:outline-none"
              >
                <span className="hidden lg:block">
                  {sidebarOpen ? (
                    <ChevronLeft size={18} strokeWidth={1.6} />
                  ) : (
                    <ChevronRight size={18} strokeWidth={1.6} />
                  )}
                </span>
                <span className="lg:hidden">
                  <Menu size={18} strokeWidth={1.6} />
                </span>
              </button>

              {/* 2. Search */}
              <div className="relative min-w-0 flex-1">
                <Search
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground/60"
                />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("Search")}
                  aria-label={t("Search")}
                  className="w-full max-w-md rounded-xl border border-input bg-icon-surface py-2.5 pl-10 pr-3 text-sm transition-all duration-300 focus:border-walnut focus:outline-2 focus:outline-walnut/50 focus:bg-white dark:focus:bg-background"
                />
              </div>

              {/* 3. Dark mode toggle */}
              <ThemeToggle />

              {/* 4. Notifications */}
              <div className="relative shrink-0" ref={notificationsRef}>
                <button
                  type="button"
                  onClick={openNotifications}
                  aria-expanded={notificationsOpen}
                  aria-label={t("Notifications")}
                  title={t("Notifications")}
                  className="relative flex h-[42px] w-[42px] cursor-pointer items-center justify-center rounded-xl border border-input bg-icon-surface text-muted-foreground transition-all duration-300 hover:border-walnut/40 hover:text-walnut focus:border-walnut focus:outline-none"
                >
                  <Bell size={18} strokeWidth={1.6} />
                  {unreadNotifications > 0 && (
                    <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-accent ring-2 ring-white" />
                  )}
                </button>

                <AnimatePresence>
                  {notificationsOpen && (
                    <>
                      <motion.div
                        initial={{ opacity: 0, y: -8, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.97 }}
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute right-0 top-[calc(100%+0.6rem)] z-50 w-80 rounded-2xl border border-border bg-white dark:bg-background p-6 shadow-[0_24px_60px_-24px_rgba(38,27,20,0.4)]"
                      >
                        <p className="text-[15px] font-semibold">{t("Notifications")}</p>
                        <div
                          className="mt-4 max-h-80 space-y-2 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                          data-lenis-prevent
                        >
                          {notifications.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-[14px] text-muted-foreground">
                              {t("No new notifications")}
                            </div>
                          ) : (
                            notifications.map((notification) => (
                              <div key={notification.id} className="relative">
                                <button
                                  type="button"
                                  onClick={() => openNotification(notification)}
                                  className="w-full cursor-pointer rounded-xl border border-border py-2.5 pl-3 pr-9 text-left transition-colors hover:border-walnut/30 hover:bg-cream/60"
                                >
                                  <p className="text-[13px] font-semibold">{notification.title}</p>
                                  <p className="mt-0.5 line-clamp-2 text-[12px] text-muted-foreground">
                                    {notification.body}
                                  </p>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void removeNotification(notification.id)}
                                  aria-label={t("Delete notification")}
                                  title={t("Delete notification")}
                                  className="absolute right-1.5 top-1.5 grid size-6 cursor-pointer place-items-center rounded-md text-muted-foreground/60 transition-colors hover:bg-red-50 hover:text-red-500"
                                >
                                  <X size={13} />
                                </button>
                              </div>
                            ))
                          )}
                        </div>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>

              {/* 5. Admin profile */}
              <div className="relative shrink-0" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((v) => !v);
                    setNotificationsOpen(false);
                  }}
                  aria-expanded={profileOpen}
                  aria-label={t("Account settings")}
                  className="flex cursor-pointer items-center gap-2 rounded-xl border border-input bg-icon-surface py-1 pl-1 pr-2 transition-all duration-300 hover:border-walnut/40 hover:text-walnut focus:border-walnut focus:outline-none"
                >
                  <img
                    src={avatar ?? "/admin-avatar.jpg"}
                    alt=""
                    className="size-9 rounded-[3px] object-cover ring-1 ring-border"
                  />
                  <span className="hidden max-w-[9rem] truncate text-sm font-medium md:block">
                    {user?.name}
                  </span>
                  <ChevronDown
                    size={15}
                    className={`text-muted-foreground transition-transform duration-300 ${
                      profileOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {profileOpen && (
                    <>
                      <motion.div
                        initial={{ opacity: 0, y: -8, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.97 }}
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute right-0 top-[calc(100%+0.6rem)] z-50 w-64 overflow-hidden rounded-2xl border border-border bg-white dark:bg-background shadow-[0_24px_60px_-24px_rgba(38,27,20,0.4)]"
                      >
                        <div className="border-b border-border px-5 py-4">
                          <p className="truncate text-[15px] font-semibold">{user?.name}</p>
                          <p className="truncate text-[13px] text-muted-foreground">
                            {user?.email}
                          </p>
                        </div>

                        <div className="p-2">
                          <button
                            type="button"
                            onClick={() => {
                              setProfileOpen(false);
                              router.navigate({ to: "/admin/profile" });
                            }}
                            className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium transition-colors hover:bg-cream hover:text-walnut"
                          >
                            <Pencil size={16} strokeWidth={1.6} />
                            {t("Edit profile")}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setProfileOpen(false);
                              router.navigate({ to: "/admin/account" });
                            }}
                            className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium transition-colors hover:bg-cream hover:text-walnut"
                          >
                            <Settings size={16} strokeWidth={1.6} />
                            {t("Account settings")}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setProfileOpen(false);
                              router.navigate({ to: "/admin/support" });
                            }}
                            className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium transition-colors hover:bg-cream hover:text-walnut"
                          >
                            <CircleAlert size={17} strokeWidth={1.7} className="text-walnut" />
                            {t("Support")}
                          </button>
                          <div className="flex items-center gap-2.5 rounded-xl px-3 py-3 text-[15px] font-medium">
                            <Languages
                              size={16}
                              strokeWidth={1.6}
                              className="text-muted-foreground"
                            />
                            <span className="flex-1">{t("Language")}</span>
                            <LanguageSwitcher variant="flags" />
                          </div>
                        </div>

                        <div className="border-t border-border p-2">
                          <button
                            type="button"
                            onClick={handleLogout}
                            className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium text-red-600 transition-colors hover:bg-red-50"
                          >
                            <LogOut size={16} strokeWidth={1.6} />
                            {t("Sign Out")}
                          </button>
                        </div>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>

          <div className="w-full px-6 py-6">{children}</div>
        </main>

        {dialog}
      </div>
    </MotionConfig>
  );
}
