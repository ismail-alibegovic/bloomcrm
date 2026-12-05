"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  ChevronDown,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { toast } from "sonner";
import { BRAND_CONFIG } from "@/config/brand";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { translateApiError } from "@/lib/i18n/api-errors";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/providers/AuthProvider";
import { BrandCloverMark } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/states";

const DEMO_ACCOUNTS = [
  { roleKey: "ownerBloomDent", displayName: "dr. stom. Haris Efović", email: "haris.efovic@bloomdent.ba" },
  { roleKey: "dentistBloomDent", displayName: "Dr. Tarik Kovačević", email: "tarik.kovacevic@bloomdent.ba" },
  { roleKey: "receptionistBloomDent", displayName: "Selma Mujić", email: "selma.mujic@bloomdent.ba" },
  { roleKey: "accountantBloomDent", displayName: "Adnan Smajić", email: "adnan.smajic@bloomdent.ba" },
  { roleKey: "assistantBloomDent", displayName: "Amina Suljić", email: "amina.suljic@bloomdent.ba" },
  { roleKey: "ownerVrbas", displayName: "Dr. Marko Petrović", email: "marko.petrovic@vrbas.demo" },
  { roleKey: "platformAdmin", displayName: "Platform Administrator", email: "admin@dentora.demo" },
] as const;

export default function LoginPage() {
  const { t, locale, setLocale } = useI18n();
  const { hydrateUser, refreshUser } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showAllDemo, setShowAllDemo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const primaryDemo = DEMO_ACCOUNTS[0];
  const otherDemos = DEMO_ACCOUNTS.slice(1);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => null)) as { error?: string } | null;
        if (res.status === 429) {
          setError(t.auth.rateLimited);
        } else if (res.status === 401) {
          setError(t.auth.invalidCredentials);
        } else {
          setError(translateApiError(errData?.error, t, t.auth.validationRequired));
        }
        return;
      }
      const data = await res.json();
      if (data.user && Array.isArray(data.user.permissions)) {
        hydrateUser(data.user);
      } else {
        await refreshUser();
      }
      toast.success(BRAND_CONFIG.productName);
      if (data.user?.isPlatformAdmin && !data.user?.activeClinicId) {
        router.push("/admin");
      } else {
        router.push("/");
      }
    } catch {
      setError(t.common.errorLoad);
    } finally {
      setSubmitting(false);
    }
  };

  const applyDemoCredentials = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword("DentoraDemo2026!");
    setError(null);
  };

  return (
    <div className="min-h-screen bg-canvas grid lg:grid-cols-12">
      {/* Left Architectural Olive Editorial Panel */}
      <aside className="hidden lg:flex lg:col-span-5 xl:col-span-6 p-5 xl:p-6">
        <div className="w-full rounded-[28px] border border-border bg-olive-soft p-8 xl:p-11 flex flex-col justify-between">
          {/* Top brand bar */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface shadow-card">
              <BrandCloverMark />
            </div>
            <div className="min-w-0">
              <span className="font-display text-lg font-semibold tracking-tight text-text-primary block truncate">
                {BRAND_CONFIG.productName}
              </span>
              <p className="text-[11px] text-text-secondary truncate">{t.brand.tagline}</p>
            </div>
          </div>

          {/* Center editorial hero & capabilities */}
          <div className="my-8 max-w-lg">
            <div className="flex items-center gap-2.5">
              <span className="h-[2px] w-6 rounded-full bg-oak" aria-hidden="true" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-secondary">
                {t.auth.clinicalPlatformBadge}
              </span>
            </div>

            <h2 className="mt-3 font-display text-3xl xl:text-[38px] font-medium tracking-[-0.03em] leading-[1.12] text-text-primary">
              {t.auth.heroHeadline}
            </h2>
            <p className="mt-3 text-sm text-text-secondary leading-relaxed max-w-md">
              {t.auth.heroDescription}
            </p>

            <div className="mt-7 space-y-2.5 max-w-md">
              <div className="flex items-start gap-3 rounded-panel border border-border/80 bg-surface/90 px-4 py-3 shadow-card">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-olive-soft text-primary">
                  <Calendar className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-text-primary">
                    {t.auth.featureSchedulingTitle}
                  </p>
                  <p className="mt-0.5 text-[11px] text-text-muted">
                    {t.auth.featureSchedulingDesc}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-panel border border-border/80 bg-surface/90 px-4 py-3 shadow-card">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-oak-subtle text-oak">
                  <Stethoscope className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-text-primary">
                    {t.auth.featureClinicalTitle}
                  </p>
                  <p className="mt-0.5 text-[11px] text-text-muted">
                    {t.auth.featureClinicalDesc}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-panel border border-border/80 bg-surface/90 px-4 py-3 shadow-card">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-olive-soft text-primary">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-text-primary">
                    {t.auth.featureSecurityTitle}
                  </p>
                  <p className="mt-0.5 text-[11px] text-text-muted">
                    {t.auth.featureSecurityDesc}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom featured practice card */}
          <div className="rounded-panel border border-oak/35 bg-surface p-4 shadow-card flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-oak">
                {t.auth.featuredPracticeLabel}
              </p>
              <p className="mt-1 font-display text-base font-semibold text-text-primary">
                BloomDent clinic
              </p>
              <p className="text-xs font-medium text-text-secondary">dr. stom. Haris Efović</p>
              <p className="mt-1 text-[11px] text-text-muted">
                Kralja Tvrtka br.13, Sarajevo · +387 61 146 148 · www.bloomdent.ba
              </p>
            </div>
            <span className="shrink-0 rounded-full border border-oak/30 bg-oak-subtle px-2.5 py-1 text-[10px] font-semibold text-text-primary whitespace-nowrap">
              Europe/Sarajevo · BAM
            </span>
          </div>
        </div>
      </aside>

      {/* Right Focused Login Workspace */}
      <main className="lg:col-span-7 xl:col-span-6 flex flex-col justify-between p-4 sm:p-8 lg:p-10 min-w-0">
        {/* Top utility bar */}
        <div className="flex items-center justify-between gap-3 w-full">
          <div className="flex items-center gap-2.5 min-w-0 lg:hidden">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-primary/20 bg-olive-soft shadow-card">
              <BrandCloverMark />
            </div>
            <div className="min-w-0">
              <span className="font-display text-base font-semibold tracking-tight text-text-primary block truncate">
                {BRAND_CONFIG.productName}
              </span>
              <p className="text-[11px] text-text-muted truncate">{t.brand.tagline}</p>
            </div>
          </div>

          <button
            type="button"
            data-testid="locale-switcher"
            onClick={() => void setLocale(locale === "bs" ? "en" : "bs")}
            title={t.topbar.switchLanguage}
            aria-label={t.topbar.switchLanguage}
            className="ml-auto min-h-[44px] sm:min-h-[38px] shrink-0 rounded-full border border-border bg-surface px-4 py-1.5 text-xs font-semibold text-text-primary shadow-card hover:bg-surface-elevated transition-colors"
          >
            {locale === "bs" ? "BS / EN" : "EN / BS"}
          </button>
        </div>

        {/* Centered Auth Card & Compact Demo Box */}
        <div className="mx-auto my-6 w-full max-w-[460px] space-y-4 min-w-0">
          <div className="rounded-card border border-border bg-surface p-6 sm:p-9 shadow-card">
            <Badge tone="olive" className="w-fit">
              BloomDent clinic
            </Badge>

            <h1 className="mt-3 font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-text-primary">
              {t.auth.title}
            </h1>
            <p className="mt-1.5 text-sm text-text-muted">{t.auth.subtitle}</p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                  {t.auth.email}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                  <Input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="haris.efovic@bloomdent.ba"
                    className="pl-10 h-11"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                  {t.auth.password}
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                  <Input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="pl-10 pr-11 h-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? t.auth.hidePassword : t.auth.showPassword}
                    title={showPassword ? t.auth.hidePassword : t.auth.showPassword}
                    className="absolute right-0 top-1/2 -translate-y-1/2 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-control text-text-muted hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="rounded-control border border-danger/25 bg-danger-subtle px-3.5 py-2.5 text-xs text-danger">
                  {error}
                </div>
              )}

              <Button type="submit" disabled={submitting} size="lg" className="w-full rounded-full mt-1">
                {submitting ? t.auth.signingIn : t.auth.signIn}
              </Button>
            </form>
          </div>

          {BRAND_CONFIG.demoMode && (
            <div className="rounded-card border border-border bg-surface p-4 sm:p-5 shadow-card space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-primary">
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <h2 className="font-display text-xs sm:text-sm font-semibold text-text-primary">
                    {t.auth.demoAccountsTitle}
                  </h2>
                </div>
                <span className="rounded-full bg-oak-subtle border border-oak/30 px-2.5 py-0.5 text-[11px] font-semibold text-text-primary">
                  DentoraDemo2026!
                </span>
              </div>

              {/* Primary always-visible quick fill button */}
              <button
                type="button"
                onClick={() => applyDemoCredentials(primaryDemo.email)}
                className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-panel border border-border bg-surface-elevated/70 px-3.5 py-2.5 text-left transition-colors hover:border-primary/40 hover:bg-olive-soft/60"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar name={primaryDemo.displayName} size="sm" color="#65744D" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-text-primary truncate">
                      {primaryDemo.displayName}
                    </p>
                    <p className="text-[11px] text-text-muted truncate">
                      {t.auth.demoRoleShort[primaryDemo.roleKey]}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-olive-soft px-2.5 py-1 text-[11px] font-semibold text-primary">
                  {t.auth.fillAction}
                </span>
              </button>

              {/* Toggle for remaining 6 demo accounts */}
              <button
                type="button"
                onClick={() => setShowAllDemo((prev) => !prev)}
                aria-expanded={showAllDemo}
                className="flex min-h-[40px] w-full items-center justify-between rounded-control px-1 text-xs font-medium text-text-secondary hover:text-text-primary transition-colors"
              >
                <span>
                  {showAllDemo
                    ? t.auth.hideDemoAccounts
                    : `${t.auth.moreDemoAccounts} (${otherDemos.length})`}
                </span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 transition-transform duration-150",
                    showAllDemo && "rotate-180",
                  )}
                />
              </button>

              {showAllDemo && (
                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {otherDemos.map((acc) => (
                      <button
                        key={acc.email}
                        type="button"
                        onClick={() => applyDemoCredentials(acc.email)}
                        className="flex min-h-[48px] flex-col justify-center rounded-control border border-border bg-surface-elevated/50 px-3 py-2 text-left transition-colors hover:border-primary/40 hover:bg-olive-soft/50 min-w-0"
                      >
                        <span className="text-xs font-semibold text-text-primary truncate w-full">
                          {acc.displayName}
                        </span>
                        <span className="text-[10px] text-text-muted truncate w-full mt-0.5">
                          {t.auth.demoRoleShort[acc.roleKey]}
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="flex items-start gap-2 rounded-control border border-oak/35 bg-oak-subtle px-3 py-2 text-[11px] text-text-primary">
                    <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-oak" />
                    <span>
                      {t.auth.demoPasswordLabel}: <strong>DentoraDemo2026!</strong>.{" "}
                      {t.brand.demoBanner}.
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Mobile-only compact practice card */}
          <div className="lg:hidden rounded-panel border border-oak/30 bg-oak-subtle/60 px-4 py-3 text-xs text-text-secondary">
            <p className="font-semibold text-text-primary">
              BloomDent clinic · dr. stom. Haris Efović
            </p>
            <p className="mt-0.5 text-[11px] text-text-muted">
              Kralja Tvrtka br.13, Sarajevo · +387 61 146 148 · www.bloomdent.ba
            </p>
          </div>
        </div>

        <p className="text-center text-[11px] text-text-muted">
          {BRAND_CONFIG.productName} · Europe/Sarajevo · BAM · BS / EN
        </p>
      </main>
    </div>
  );
}
