"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  Calendar,
  ChevronDown,
  CreditCard,
  FileText,
  FolderOpen,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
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
import { Button } from "@/components/ui/button";
import type { Permission } from "@/lib/auth/rbac";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: Permission;
  platformOnly?: boolean;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout, switchClinic, can } = useAuth();
  const { locale, setLocale, t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [clinicMenuOpen, setClinicMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<{
    patients: Array<{ id: string; patientNumber: string; firstName: string; lastName: string; phone: string }>;
    appointments: Array<{ id: string; startTime: string; patient: { id: string; firstName: string; lastName: string }; service: { nameBs: string; nameEn: string } | null }>;
  } | null>(null);
  const [notifications, setNotifications] = useState<Array<{ id: string; title: string; body: string; readAt: string | null }>>([]);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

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

  useEffect(() => {
    if (!user?.clinicId) return;
    fetch("/api/notifications")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.notifications) setNotifications(d.notifications);
      })
      .catch(() => undefined);
  }, [user?.clinicId]);

  const navGroups = useMemo(() => {
    const workspace: NavItem[] = [
      { href: "/", label: t.nav.overview, icon: LayoutDashboard, permission: "dashboard:read" },
      { href: "/calendar", label: t.nav.calendar, icon: Calendar, permission: "appointments:read" },
      { href: "/patients", label: t.nav.patients, icon: Users, permission: "patients:read" },
      { href: "/treatments", label: t.nav.treatments, icon: Stethoscope, permission: "treatment_plans:read" },
    ];
    const practice: NavItem[] = [
      { href: "/billing", label: t.nav.billing, icon: CreditCard, permission: "billing:read" },
      { href: "/documents", label: t.nav.documents, icon: FolderOpen, permission: "documents:read" },
      { href: "/reports", label: t.nav.reports, icon: BarChart3, permission: "reports:read" },
    ];
    const admin: NavItem[] = [
      { href: "/team", label: t.nav.team, icon: UserPlus, permission: "team:read" },
      { href: "/settings", label: t.nav.settings, icon: Settings, permission: "settings:read" },
    ];
    return {
      workspace: workspace.filter((item) => !item.permission || can(item.permission)),
      practice: practice.filter((item) => !item.permission || can(item.permission)),
      admin: admin.filter((item) => !item.permission || can(item.permission)),
    };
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

  const renderSidebarLinks = () => (
    <div className="flex flex-1 flex-col justify-between overflow-y-auto px-3 py-4">
      <div className="space-y-5">
        {navGroups.workspace.length > 0 && (
          <div>
            {!collapsed && (
              <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-text-muted">
                {t.nav.workspace}
              </p>
            )}
            <div className="space-y-1">
              {navGroups.workspace.map((item) => {
                const Icon = item.icon;
                const active = isActivePath(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-full px-3 py-2 text-[13px] font-medium transition-colors",
                      active
                        ? "bg-ink text-ink-foreground"
                        : "text-text-secondary hover:bg-surface-elevated hover:text-text-primary",
                      collapsed && "justify-center px-2",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed && <span>{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {navGroups.practice.length > 0 && (
          <div>
            {!collapsed && (
              <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-text-muted">
                {t.nav.practiceManagement}
              </p>
            )}
            <div className="space-y-1">
              {navGroups.practice.map((item) => {
                const Icon = item.icon;
                const active = isActivePath(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-full px-3 py-2 text-[13px] font-medium transition-colors",
                      active
                        ? "bg-ink text-ink-foreground"
                        : "text-text-secondary hover:bg-surface-elevated hover:text-text-primary",
                      collapsed && "justify-center px-2",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed && <span>{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {navGroups.admin.length > 0 && (
          <div>
            {!collapsed && (
              <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-text-muted">
                {t.nav.administration}
              </p>
            )}
            <div className="space-y-1">
              {navGroups.admin.map((item) => {
                const Icon = item.icon;
                const active = isActivePath(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-full px-3 py-2 text-[13px] font-medium transition-colors",
                      active
                        ? "bg-ink text-ink-foreground"
                        : "text-text-secondary hover:bg-surface-elevated hover:text-text-primary",
                      collapsed && "justify-center px-2",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed && <span>{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {user.isPlatformAdmin && (
          <div>
            {!collapsed && (
              <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-text-muted">
                {t.nav.platform}
              </p>
            )}
            <Link
              href="/admin"
              onClick={() => setMobileOpen(false)}
              title={collapsed ? t.nav.admin : undefined}
              className={cn(
                "flex items-center gap-3 rounded-full px-3 py-2 text-[13px] font-medium transition-colors",
                isActivePath("/admin")
                  ? "bg-ink text-ink-foreground"
                  : "text-text-secondary hover:bg-surface-elevated hover:text-text-primary",
                collapsed && "justify-center px-2",
              )}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              {!collapsed && <span>{t.nav.admin}</span>}
            </Link>
          </div>
        )}
      </div>

      {/* Bottom section */}
      <div className="mt-6 space-y-2 border-t border-border pt-4">
        <div className={cn("flex items-center gap-1 px-2", collapsed ? "flex-col" : "justify-between")}>
          <button
            type="button"
            onClick={() => void setLocale(locale === "bs" ? "en" : "bs")}
            className="rounded-full border border-border bg-surface-elevated px-2.5 py-1 text-xs font-semibold text-text-primary hover:border-primary/40"
            title="Switch language (BS / EN)"
          >
            {locale.toUpperCase()}
          </button>
          {!collapsed && (
            <Link
              href="/settings"
              className="flex items-center gap-1.5 text-xs text-text-muted hover:text-text-primary"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>{t.nav.help}</span>
            </Link>
          )}
        </div>

        <div className={cn("flex items-center gap-2.5 rounded-panel bg-surface-elevated p-2", collapsed && "justify-center")}>
          <Avatar name={user.fullName} size="sm" />
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-text-primary">{user.fullName}</p>
              <p className="truncate text-[11px] text-text-muted">
                {user.clinicRole ? t.team.roles[user.clinicRole] : "Platform Admin"}
              </p>
            </div>
          )}
          {!collapsed && (
            <button
              type="button"
              onClick={() => void logout()}
              title={t.nav.signOut}
              aria-label={t.nav.signOut}
              className="rounded-control p-1.5 text-text-muted hover:bg-surface hover:text-danger"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "no-print max-lg:hidden lg:flex flex-col border-r border-border bg-surface transition-all duration-150 shrink-0 sticky top-0 h-screen",
          collapsed ? "w-[74px]" : "w-[244px]",
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-border px-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-white font-display font-bold text-sm">
              {BRAND_CONFIG.productName.slice(0, 1)}
            </div>
            {!collapsed && (
              <span className="font-display text-lg font-bold tracking-tight text-text-primary">
                {BRAND_CONFIG.productName}
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            title={collapsed ? t.nav.expandSidebar : t.nav.collapseSidebar}
            className="rounded-control p-1.5 text-text-muted hover:bg-surface-elevated hover:text-text-primary"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>
        {renderSidebarLinks()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="w-[260px] bg-surface border-r border-border flex flex-col h-full">
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <span className="font-display text-lg font-bold text-text-primary">
                {BRAND_CONFIG.productName}
              </span>
              <button type="button" onClick={() => setMobileOpen(false)} className="p-1.5 text-text-muted">
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderSidebarLinks()}
          </div>
          <div className="flex-1 bg-ink/40" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {BRAND_CONFIG.demoMode && (
          <div className="no-print flex items-center justify-between bg-primary-subtle border-b border-primary/15 px-4 py-1.5 text-[11px] font-medium text-primary">
            <span>{t.brand.demoBanner}</span>
            <span className="max-sm:hidden sm:inline text-text-muted">
              {user.clinicTimezone} · {user.clinicCurrency}
            </span>
          </div>
        )}

        {/* Topbar */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-surface/95 px-4 lg:px-6 backdrop-blur">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-control p-2 text-text-secondary hover:bg-surface-elevated lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Clinic Selector Pill */}
            {user.clinicName && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setClinicMenuOpen(!clinicMenuOpen)}
                  className="flex items-center gap-2 rounded-full border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-text-primary hover:border-primary/40"
                >
                  <Building2 className="h-3.5 w-3.5 text-primary" />
                  <span className="max-w-[170px] truncate">{user.clinicName}</span>
                  {user.memberships.length > 1 && <ChevronDown className="h-3 w-3 text-text-muted" />}
                </button>
                {clinicMenuOpen && user.memberships.length > 1 && (
                  <div className="absolute left-0 mt-2 w-64 rounded-panel border border-border bg-surface p-1.5 shadow-dropdown z-40">
                    <p className="px-2.5 py-1 text-[11px] font-semibold text-text-muted">
                      {t.topbar.switchClinic}
                    </p>
                    {user.memberships.map((m) => (
                      <button
                        key={m.clinicId}
                        type="button"
                        onClick={() => {
                          setClinicMenuOpen(false);
                          void switchClinic(m.clinicId);
                        }}
                        className={cn(
                          "flex w-full items-center justify-between rounded-control px-2.5 py-2 text-left text-xs hover:bg-surface-elevated",
                          m.clinicId === user.clinicId && "bg-primary-subtle text-primary font-semibold",
                        )}
                      >
                        <span className="truncate">{m.clinicName}</span>
                        <Badge tone="neutral">{m.role}</Badge>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Global Rounded Search */}
            {can("patients:read") && (
              <div className="relative max-md:hidden md:block w-full max-w-md">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.topbar.searchPlaceholder}
                  className="h-9 w-full rounded-full border border-border bg-surface-elevated pl-10 pr-4 text-xs text-text-primary placeholder:text-text-muted focus:border-primary focus:bg-surface focus:outline-none"
                />
                {searchResults && (
                  <div className="absolute left-0 right-0 mt-2 rounded-panel border border-border bg-surface p-2 shadow-dropdown z-50">
                    {searchResults.patients.length === 0 && searchResults.appointments.length === 0 ? (
                      <p className="px-3 py-2 text-xs text-text-muted">{t.common.noData}</p>
                    ) : (
                      <div className="space-y-2">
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
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            {/* Quick Create Menu */}
            <div className="relative">
              <Button
                size="pill"
                variant="primary"
                onClick={() => setQuickOpen(!quickOpen)}
                className="gap-1.5"
              >
                <Plus className="h-4 w-4" />
                <span className="max-sm:hidden sm:inline">{t.topbar.quickCreate}</span>
              </Button>
              {quickOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-panel border border-border bg-surface p-1.5 shadow-dropdown z-40">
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
                  {can("clinical_notes:write") && (
                    <Link
                      href="/patients"
                      onClick={() => setQuickOpen(false)}
                      className="flex items-center gap-2.5 rounded-control px-3 py-2 text-xs font-medium text-text-primary hover:bg-surface-elevated"
                    >
                      <FileText className="h-4 w-4 text-primary" />
                      {t.topbar.newClinicalEntry}
                    </Link>
                  )}
                </div>
              )}
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen(!notifOpen)}
                aria-label={t.topbar.notifications}
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-text-secondary hover:bg-surface-elevated"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-panel border border-border bg-surface p-3 shadow-dropdown z-40">
                  <div className="flex items-center justify-between pb-2 border-b border-border">
                    <span className="text-xs font-semibold text-text-primary">
                      {t.topbar.notifications}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void fetch("/api/notifications", { method: "PATCH", body: "{}" });
                        setNotifications((prev) => prev.map((n) => ({ ...n, readAt: new Date().toISOString() })));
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
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
