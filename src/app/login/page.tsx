"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Mail, ShieldAlert, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { BRAND_CONFIG } from "@/config/brand";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { translateApiError } from "@/lib/i18n/api-errors";
import { useAuth } from "@/components/providers/AuthProvider";
import { BrandCloverMark } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const DEMO_ACCOUNTS = [
  { roleKey: "ownerBloomDent", email: "haris.efovic@bloomdent.ba" },
  { roleKey: "dentistBloomDent", email: "tarik.kovacevic@bloomdent.ba" },
  { roleKey: "receptionistBloomDent", email: "selma.mujic@bloomdent.ba" },
  { roleKey: "accountantBloomDent", email: "adnan.smajic@bloomdent.ba" },
  { roleKey: "assistantBloomDent", email: "amina.suljic@bloomdent.ba" },
  { roleKey: "ownerVrbas", email: "marko.petrovic@vrbas.demo" },
  { roleKey: "platformAdmin", email: "admin@dentora.demo" },
] as const;

export default function LoginPage() {
  const { t, locale, setLocale } = useI18n();
  const { hydrateUser, refreshUser } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div className="min-h-screen bg-canvas flex flex-col justify-between p-4 sm:p-8">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-primary/20 bg-olive-soft shadow-card">
            <BrandCloverMark />
          </div>
          <div className="min-w-0">
            <span className="font-display text-base sm:text-lg font-semibold tracking-tight text-text-primary block truncate">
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
          className="min-h-[44px] sm:min-h-0 shrink-0 rounded-control border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-text-primary shadow-card hover:bg-surface-elevated"
        >
          {locale === "bs" ? "BS / EN" : "EN / BS"}
        </button>
      </div>

      <div className="mx-auto my-6 sm:my-8 grid w-full max-w-5xl gap-6 lg:grid-cols-12 items-stretch min-w-0">
        <div className="lg:col-span-7 min-w-0 rounded-card bg-surface border border-border p-5 sm:p-9 shadow-card flex flex-col justify-center">
          <Badge tone="olive" className="w-fit max-w-full whitespace-normal sm:whitespace-nowrap text-left mb-3">
            {BRAND_CONFIG.productName} · {t.auth.clinicalPlatformBadge}
          </Badge>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-text-primary">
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
                  className="pl-10 h-11 sm:h-10"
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
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pl-10 h-11 sm:h-10"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-control border border-danger/25 bg-danger-subtle px-3 py-2 text-xs text-danger">
                {error}
              </div>
            )}

            <Button type="submit" disabled={submitting} size="lg" className="w-full">
              {submitting ? t.auth.signingIn : t.auth.signIn}
            </Button>
          </form>
        </div>

        {BRAND_CONFIG.demoMode && (
          <div className="lg:col-span-5 min-w-0 rounded-card bg-surface border border-border p-5 sm:p-7 shadow-card flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-primary">
                <Sparkles className="h-4 w-4" />
                <h2 className="font-display text-sm font-semibold">{t.auth.demoAccountsTitle}</h2>
              </div>
              <p className="mt-1 text-xs text-text-muted">{t.auth.demoAccountsHint}</p>

              <div className="mt-4 space-y-2">
                {DEMO_ACCOUNTS.map((acc) => {
                  const accountLabel = t.auth.demoRoles[acc.roleKey];
                  return (
                    <button
                      key={acc.email}
                      type="button"
                      onClick={() => {
                        setEmail(acc.email);
                        setPassword("DentoraDemo2026!");
                      }}
                      className="flex min-h-[44px] w-full items-center justify-between rounded-control border border-border bg-surface-elevated/70 px-3.5 py-2 text-left text-xs transition-colors hover:border-primary/40 hover:bg-olive-soft/60"
                    >
                      <span className="font-medium text-text-primary truncate pr-2">{accountLabel}</span>
                      <span className="text-[11px] text-primary font-semibold shrink-0">{t.auth.fillAction}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-control border border-oak/35 bg-oak-subtle px-3 py-2.5 text-[11px] text-text-primary">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-oak" />
              <span>
                {t.auth.demoPasswordLabel}: <strong>DentoraDemo2026!</strong>. {t.brand.demoBanner}.
              </span>
            </div>
          </div>
        )}
      </div>

      <p className="text-center text-xs text-text-muted">
        {BRAND_CONFIG.productName} · Europe/Sarajevo · BAM · BS / EN
      </p>
    </div>
  );
}
