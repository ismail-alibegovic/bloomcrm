"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  Calendar,
  ChevronDown,
  CreditCard,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Stethoscope,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { BRAND_CONFIG } from "@/config/brand";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/states";
import { Badge } from "@/components/ui/badge";
import type { Permission } from "@/lib/auth/rbac";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: Permission;
}

export function BrandCloverMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={cn("h-5 w-5 text-primary", className)}
      aria-hidden="true"
    >
      <circle cx="8.4" cy="8.4" r="3.2" fill="currentColor" />
      <circle cx="15.6" cy="8.4" r="3.2" fill="currentColor" />
      <circle cx="8.4" cy="15.6" r="3.2" fill="currentColor" />
      <circle cx="15.6" cy="15.6" r="3.2" fill="currentColor" />
      <circle cx="12" cy="12" r="2.1" fill="#FFFFFF" />
    </svg>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout, switchClinic, can } = useAuth();
  const { locale, setLocale, t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<{
    patients: Array<{ id: string; patientNumber: string; firstName: string; lastName: string; phone: string }>;
    appointments: Array<{ id: string; startTime: string; patient: { id: string; firstName: string; lastName: string }; service: { nameBs: string; nameEn: string } | null }>;
  } | null>(null);

  type NotificationItem = { id: string; title: string; body: string; readAt: string | null };
  const notifQueryKey = useMemo(
    () => ["notifications", user?.clinicId ?? null, user?.id ?? null] as const,
    [user?.clinicId, user?.id],
  );
  const { data: notifications = [] } = useQuery<NotificationItem[]>({
    queryKey: notifQueryKey,
    enabled: Boolean(user?.clinicId),
    staleTime: 60_000,
    queryFn: async () => {
      const res = await fetch("/api/notifications");
      if (!res.ok) throw new Error("Failed to load notifications");
      const d = (await res.json()) as { notifications?: NotificationItem[] };
      return d.notifications ?? [];
    },
  });

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`).catch(() => null);
      if (res?.ok) {
        setSearchResults(await res.json());
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const primaryNav = useMemo(() => {
    const items: NavItem[] = [
      { href: "/", label: t.nav.overview, icon: LayoutDashboard, permission: "dashboard:read" },
      { href: "/patients", label: t.nav.patients, icon: Users, permission: "patients:read" },
      { href: "/calendar", label: t.nav.calendar, icon: Calendar, permission: "appointments:read" },
      { href: "/treatments", label: t.nav.treatments, icon: Stethoscope, permission: "treatment_plans:read" },
      { href: "/billing", label: t.nav.billing, icon: CreditCard, permission: "billing:read" },
      { href: "/reports", label: t.nav.reports, icon: BarChart3, permission: "reports:read" },
    ];
    return items.filter((item) => !item.permission || can(item.permission));
  }, [t, can]);

  const secondaryLinks = useMemo(() => {
    const items: NavItem[] = [
      { href: "/documents", label: t.nav.documents, icon: FolderOpen, permission: "documents:read" },
      { href: "/team", label: t.nav.team, icon: UserPlus, permission: "team:read" },
      { href: "/settings", label: t.nav.settings, icon: Settings, permission: "settings:read" },
    ];
    return items.filter((item) => !item.permission || can(item.permission));
  }, [t, can]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <div className="flex items-center gap-3 rounded-card border border-border bg-surface px-5 py-3 shadow-card">
          <Activity className="h-4 w-4 animate-spin text-primary" />
          <span className="text-sm font-medium text-text-secondary">{t.common.loading}</span>
        </div>
      </div>
    );
  }

  const unreadCount = notifications.filter((n) => !n.readAt).length;

  const isActivePath = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      {/* Calm Natural Oak Demo Strip */}
      {BRAND_CONFIG.demoMode && (
        <div className="no-print flex items-center justify-between bg-oak-subtle border-b border-oak/30 px-4 lg:px-8 py-1 text-[11px] font-medium text-text-primary">
          <span>{t.brand.demoBanner}</span>
          <span className="max-sm:hidden sm:inline text-text-secondary">
            {user.clinicName ? `${user.clinicName} · ` : ""}
            {user.clinicTimezone} · {user.clinicCurrency}
          </span>
        </div>
      )}

      {/* Floating Pill Header Matching Reference Composition on Warm Canvas */}
      <header className="no-print sticky top-0 z-30 bg-canvas/95">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 sm:gap-3 px-3 sm:px-4 pt-3.5 pb-2 lg:px-7">
          {/* Left: Clover Brand + Floating White Pill Nav */}
          <div className="flex items-center gap-1.5 sm:gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={t.topbar.openMenu}
              className="relative lg:hidden flex h-11 w-11 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-text-primary shadow-card hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              <Menu className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-oak sm:hidden" />
              )}
            </button>

            <Link
              href="/"
              className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface shadow-card">
                <BrandCloverMark />
              </div>
              <span className="font-display text-[14px] sm:text-[18px] font-semibold tracking-tight text-text-primary truncate max-w-[108px] sm:max-w-none">
                {BRAND_CONFIG.productName}
              </span>
            </Link>

            {/* Floating White Pill Container (Desktop) */}
            <nav
              aria-label="Primary"
              className="max-lg:hidden lg:flex items-center gap-1 rounded-full border border-border bg-surface p-1.5 shadow-card"
            >
              {primaryNav.map((item) => {
                const active = isActivePath(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "rounded-full px-3.5 py-1.5 text-[13px] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                      active
                        ? "bg-ink font-medium text-white"
                        : "font-medium text-text-secondary hover:bg-surface-elevated hover:text-text-primary",
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Center-Right: Floating Pill Search + Circular Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {can("patients:read") && (
              <div className="relative max-md:hidden md:block w-48 lg:w-52 xl:w-64 shrink-0">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.topbar.searchPlaceholder}
                  aria-label={t.topbar.searchPlaceholder}
                  className="h-10 w-full rounded-full border border-border bg-surface pl-10 pr-4 text-xs text-text-primary shadow-card placeholder:text-text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                {searchResults && (
                  <div className="absolute left-0 right-0 mt-2 min-w-[280px] rounded-panel border border-border bg-surface p-2 shadow-dropdown z-50">
                    {searchResults.patients.length === 0 && searchResults.appointments.length === 0 ? (
                      <p className="px-3 py-2 text-xs text-text-muted">{t.common.noData}</p>
                    ) : (
                      <div className="space-y-1">
                        {searchResults.patients.map((p) => (
                          <Link
                            key={p.id}
                            href={`/patients/${p.id}`}
                            onClick={() => {
                              setSearchQuery("");
                              setSearchResults(null);
                            }}
                            className="flex items-center justify-between rounded-control px-3 py-2 text-xs hover:bg-surface-elevated"
                          >
                            <span className="font-medium text-text-primary">
                              {p.firstName} {p.lastName}
                            </span>
                            <span className="text-text-muted tabular-nums">
                              {p.patientNumber} · {p.phone}
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Quick Create Circular Olive Button */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setQuickOpen(!quickOpen)}
                title={t.topbar.quickCreate}
                aria-label={t.topbar.quickCreate}
                className="flex h-11 w-11 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-primary text-white shadow-card hover:bg-primary-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              >
                <Plus className="h-4 w-4" />
              </button>
              {quickOpen && (
                <div className="absolute right-0 mt-2 w-56 max-w-[calc(100vw-1.5rem)] rounded-panel border border-border bg-surface p-1.5 shadow-dropdown z-50">
                  {can("appointments:write") && (
                    <Link
                      href="/calendar?new=1"
                      onClick={() => setQuickOpen(false)}
                      className="flex items-center gap-2.5 rounded-control px-3 py-2 text-xs font-medium text-text-primary hover:bg-surface-elevated"
                    >
                      <Calendar className="h-4 w-4 text-primary" />
                      {t.topbar.newAppointment}
                    </Link>
                  )}
                  {can("patients:write") && (
                    <Link
                      href="/patients?new=1"
                      onClick={() => setQuickOpen(false)}
                      className="flex items-center gap-2.5 rounded-control px-3 py-2 text-xs font-medium text-text-primary hover:bg-surface-elevated"
                    >
                      <UserPlus className="h-4 w-4 text-primary" />
                      {t.topbar.newPatient}
                    </Link>
                  )}
                  {can("treatment_plans:write") && (
                    <Link
                      href="/treatments"
                      onClick={() => setQuickOpen(false)}
                      className="flex items-center gap-2.5 rounded-control px-3 py-2 text-xs font-medium text-text-primary hover:bg-surface-elevated"
                    >
                      <Stethoscope className="h-4 w-4 text-primary" />
                      {t.topbar.newTreatmentPlan}
                    </Link>
                  )}
                </div>
              )}
            </div>

            {/* BS / EN Switcher */}
            <button
              type="button"
              data-testid="locale-switcher"
              onClick={() => void setLocale(locale === "bs" ? "en" : "bs")}
              title={t.topbar.switchLanguage}
              aria-label={t.topbar.switchLanguage}
              className="flex h-11 sm:h-10 min-w-[44px] sm:min-w-0 items-center justify-center rounded-full border border-border bg-surface px-3 sm:px-3.5 text-xs font-semibold text-text-primary shadow-card hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              {locale.toUpperCase()}
            </button>

            {/* Notifications */}
            <div className="relative max-sm:hidden sm:block">
              <button
                type="button"
                onClick={() => setNotifOpen(!notifOpen)}
                aria-label={t.topbar.notifications}
                title={t.topbar.notifications}
                className="relative flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-text-secondary shadow-card hover:bg-surface-elevated hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-oak" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-panel border border-border bg-surface p-3 shadow-dropdown z-50">
                  <div className="flex items-center justify-between pb-2 border-b border-border">
                    <span className="text-xs font-semibold text-text-primary">
                      {t.topbar.notifications}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void fetch("/api/notifications", { method: "PATCH", body: "{}" });
                        queryClient.setQueryData<NotificationItem[]>(notifQueryKey, (prev) =>
                          (prev ?? []).map((n) => ({ ...n, readAt: new Date().toISOString() })),
                        );
                      }}
                      className="text-[11px] font-medium text-primary hover:underline"
                    >
                      {t.topbar.markAllRead}
                    </button>
                  </div>
                  <div className="mt-2 max-h-56 overflow-y-auto space-y-2">
                    {notifications.length === 0 ? (
                      <p className="py-4 text-center text-xs text-text-muted">
                        {t.topbar.noNotifications}
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className="rounded-control bg-surface-elevated p-2.5 text-xs">
                          <p className="font-semibold text-text-primary">{n.title}</p>
                          <p className="mt-0.5 text-text-muted">{n.body}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Settings */}
            {can("settings:read") && (
              <Link
                href="/settings"
                title={t.nav.settings}
                aria-label={t.nav.settings}
                className={cn(
                  "max-sm:hidden sm:flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-text-secondary shadow-card hover:bg-surface-elevated hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                  isActivePath("/settings") && "border-ink bg-ink text-white hover:bg-ink hover:text-white",
                )}
              >
                <Settings className="h-4 w-4" />
              </Link>
            )}

            {/* User & Clinic Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                aria-label={user.fullName}
                className="flex h-11 sm:h-10 min-w-[44px] sm:min-w-0 items-center justify-center gap-1.5 rounded-full border border-border bg-surface p-1 sm:pr-2.5 shadow-card hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <Avatar name={user.fullName} size="sm" color="#65744D" />
                <ChevronDown className="h-3.5 w-3.5 text-text-muted max-sm:hidden sm:inline" />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-64 max-w-[calc(100vw-1.5rem)] rounded-panel border border-border bg-surface p-2 shadow-dropdown z-50 space-y-1">
                  <div className="px-2.5 py-2 border-b border-border">
                    <p className="text-xs font-semibold text-text-primary truncate">{user.fullName}</p>
                    <p className="text-[11px] text-text-muted truncate">
                      {user.clinicRole ? t.team.roles[user.clinicRole] : t.topbar.platformAdminRole}
                    </p>
                  </div>

                  {secondaryLinks.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-control px-2.5 py-2 text-xs text-text-primary hover:bg-surface-elevated"
                      >
                        <Icon className="h-4 w-4 text-text-muted" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}

                  {user.isPlatformAdmin && (
                    <Link
                      href="/admin"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-control px-2.5 py-2 text-xs text-primary font-medium hover:bg-olive-soft"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      <span>{t.nav.admin}</span>
                    </Link>
                  )}

                  {user.memberships.length > 1 && (
                    <div className="border-t border-border pt-1 mt-1">
                      <p className="px-2.5 py-1 text-[10px] font-semibold uppercase text-text-muted">
                        {t.topbar.switchClinic}
                      </p>
                      {user.memberships.map((m) => (
                        <button
                          key={m.clinicId}
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            void switchClinic(m.clinicId);
                          }}
                          className={cn(
                            "flex w-full items-center justify-between rounded-control px-2.5 py-1.5 text-left text-xs hover:bg-surface-elevated",
                            m.clinicId === user.clinicId && "bg-olive-soft text-text-primary font-semibold",
                          )}
                        >
                          <span className="truncate flex items-center gap-1.5">
                            <Building2 className="h-3.5 w-3.5 shrink-0" />
                            {m.clinicName}
                          </span>
                          <Badge tone="neutral">
                            {t.team.roles[m.role as keyof typeof t.team.roles] || m.role}
                          </Badge>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="border-t border-border pt-1 mt-1">
                    <button
                      type="button"
                      onClick={() => void logout()}
                      className="flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-xs font-medium text-danger hover:bg-danger-subtle"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>{t.nav.signOut}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Menu */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.topbar.openMenu}
            className="w-[min(320px,88vw)] bg-surface border-r border-border flex flex-col h-[100dvh] p-4 justify-between overflow-y-auto overscroll-contain shadow-dropdown"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-border">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-primary/20 bg-olive-soft">
                    <BrandCloverMark className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="block font-display text-sm font-semibold text-text-primary truncate">
                      {BRAND_CONFIG.productName}
                    </span>
                    <span className="block text-[11px] text-text-muted truncate">
                      {user.clinicName || user.fullName}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label={t.topbar.closeMenu}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-text-muted hover:bg-surface-elevated hover:text-text-primary"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {can("patients:read") && (
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t.topbar.mobileSearchPlaceholder}
                      aria-label={t.topbar.searchLabel}
                      className="h-11 w-full rounded-control border border-border bg-surface-elevated pl-9 pr-3 text-base text-text-primary placeholder:text-text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  {searchResults && (
                    <div className="rounded-control border border-border bg-surface p-1.5 space-y-1 max-h-44 overflow-y-auto">
                      {searchResults.patients.length === 0 ? (
                        <p className="px-2.5 py-2 text-xs text-text-muted">{t.common.noData}</p>
                      ) : (
                        searchResults.patients.map((p) => (
                          <Link
                            key={p.id}
                            href={`/patients/${p.id}`}
                            onClick={() => {
                              setSearchQuery("");
                              setSearchResults(null);
                              setMobileOpen(false);
                            }}
                            className="flex min-h-[40px] items-center justify-between gap-2 rounded-control px-2.5 py-1.5 text-xs hover:bg-surface-elevated"
                          >
                            <span className="font-medium text-text-primary truncate">
                              {p.firstName} {p.lastName}
                            </span>
                            <span className="text-text-muted tabular-nums shrink-0">
                              {p.patientNumber}
                            </span>
                          </Link>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}

              <nav aria-label={t.nav.workspace} className="space-y-1">
                {[...primaryNav, ...secondaryLinks].map((item) => {
                  const Icon = item.icon;
                  const active = isActivePath(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "flex min-h-[44px] items-center gap-3 rounded-control px-3 py-2 text-sm",
                        active
                          ? "bg-olive-soft font-semibold text-text-primary"
                          : "font-medium text-text-secondary hover:bg-surface-elevated hover:text-text-primary",
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
                {user.isPlatformAdmin && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex min-h-[44px] items-center gap-3 rounded-control px-3 py-2 text-sm font-medium text-primary hover:bg-olive-soft",
                      isActivePath("/admin") && "bg-olive-soft font-semibold",
                    )}
                  >
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span>{t.nav.admin}</span>
                  </Link>
                )}
              </nav>

              {/* Mobile Notifications Summary */}
              <div className="border-t border-border pt-3 space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
                    <Bell className="h-3.5 w-3.5 text-primary" />
                    {t.topbar.notifications}
                    {unreadCount > 0 && <Badge tone="oak">{unreadCount}</Badge>}
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        void fetch("/api/notifications", { method: "PATCH", body: "{}" });
                        queryClient.setQueryData<NotificationItem[]>(notifQueryKey, (prev) =>
                          (prev ?? []).map((n) => ({ ...n, readAt: new Date().toISOString() })),
                        );
                      }}
                      className="text-[11px] font-medium text-primary hover:underline"
                    >
                      {t.topbar.markAllRead}
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <p className="px-1 text-xs text-text-muted">{t.topbar.noNotifications}</p>
                ) : (
                  <div className="max-h-36 overflow-y-auto space-y-1.5">
                    {notifications.slice(0, 5).map((n) => (
                      <div key={n.id} className="rounded-control bg-surface-elevated p-2 text-xs">
                        <p className="font-semibold text-text-primary">{n.title}</p>
                        <p className="mt-0.5 text-text-muted">{n.body}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {user.memberships.length > 1 && (
                <div className="border-t border-border pt-3 space-y-1.5">
                  <p className="px-2 text-[10px] font-semibold uppercase text-text-muted">
                    {t.topbar.switchClinic}
                  </p>
                  {user.memberships.map((m) => (
                    <button
                      key={m.clinicId}
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        void switchClinic(m.clinicId);
                      }}
                      className={cn(
                        "flex min-h-[44px] w-full items-center justify-between gap-2 rounded-control px-3 py-1.5 text-left text-xs",
                        m.clinicId === user.clinicId
                          ? "bg-olive-soft font-semibold text-text-primary"
                          : "text-text-secondary hover:bg-surface-elevated",
                      )}
                    >
                      <span className="truncate">{m.clinicName}</span>
                      <Badge tone="neutral">
                        {t.team.roles[m.role as keyof typeof t.team.roles] || m.role}
                      </Badge>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-4 mt-4 border-t border-border space-y-2">
              <button
                type="button"
                onClick={() => void setLocale(locale === "bs" ? "en" : "bs")}
                className="flex min-h-[44px] w-full items-center justify-between rounded-control border border-border bg-surface-elevated px-3.5 py-2 text-xs font-semibold text-text-primary"
              >
                <span>{t.topbar.switchLanguage}</span>
                <Badge tone="primary">{locale.toUpperCase()}</Badge>
              </button>
              <button
                type="button"
                onClick={() => void logout()}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-control bg-danger-subtle px-4 py-2 text-xs font-semibold text-danger hover:bg-danger/15"
              >
                <LogOut className="h-4 w-4" />
                <span>{t.nav.signOut}</span>
              </button>
            </div>
          </div>
          <div className="flex-1 bg-ink/35" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 px-3 sm:px-4 py-4 lg:px-7 lg:py-5">{children}</main>
    </div>
  );
}
