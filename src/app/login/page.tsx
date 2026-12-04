"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Mail, ShieldAlert, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { BRAND_CONFIG } from "@/config/brand";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useAuth } from "@/components/providers/AuthProvider";
import { BrandCloverMark } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const DEMO_ACCOUNTS = [
  { label: "Dr. Emina Hadžić (Owner / Dentist · Osmijeh)", email: "emina.hadzic@osmijeh.demo" },
  { label: "Dr. Tarik Kovačević (Dentist · Osmijeh)", email: "tarik.kovacevic@osmijeh.demo" },
  { label: "Selma Mujić (Receptionist · Osmijeh)", email: "selma.mujic@osmijeh.demo" },
  { label: "Adnan Smajić (Accountant · Osmijeh)", email: "adnan.smajic@osmijeh.demo" },
  { label: "Amina Suljić (Assistant · Osmijeh)", email: "amina.suljic@osmijeh.demo" },
  { label: "Dr. Marko Petrović (Owner · Vrbas Clinic 2)", email: "marko.petrovic@vrbas.demo" },
  { label: "Platform Administrator (Zero PHI)", email: "admin@dentora.demo" },
];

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
        setError(t.auth.invalidCredentials);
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
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-control border border-primary/20 bg-olive-soft shadow-card">
            <BrandCloverMark />
          </div>
          <div>
            <span className="font-display text-lg font-semibold tracking-tight text-text-primary">
              {BRAND_CONFIG.productName}
            </span>
            <p className="text-[11px] text-text-muted">{t.brand.tagline}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void setLocale(locale === "bs" ? "en" : "bs")}
          className="rounded-control border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-text-primary shadow-card hover:bg-surface-elevated"
        >
          {locale === "bs" ? "BS / EN" : "EN / BS"}
        </button>
      </div>

      <div className="mx-auto my-8 grid w-full max-w-5xl gap-6 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 rounded-card bg-surface border border-border p-7 sm:p-9 shadow-card flex flex-col justify-center">
          <Badge tone="olive" className="w-fit mb-3">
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
                  placeholder="emina.hadzic@osmijeh.demo"
                  className="pl-10 h-10"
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
                  className="pl-10 h-10"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-control border border-danger/25 bg-danger-subtle px-3 py-2 text-xs text-danger">
                {error}
              </div>
            )}

            <Button type="submit" disabled={submitting} size="lg" className="w-full h-10">
              {submitting ? t.auth.signingIn : t.auth.signIn}
            </Button>
          </form>
        </div>

        {BRAND_CONFIG.demoMode && (
          <div className="lg:col-span-5 rounded-card bg-surface border border-border p-7 shadow-card flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-primary">
                <Sparkles className="h-4 w-4" />
                <h2 className="font-display text-sm font-semibold">{t.auth.demoAccountsTitle}</h2>
              </div>
              <p className="mt-1 text-xs text-text-muted">{t.auth.demoAccountsHint}</p>

              <div className="mt-4 space-y-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword("DentoraDemo2026!");
                    }}
                    className="flex w-full items-center justify-between rounded-control border border-border bg-surface-elevated/70 px-3.5 py-2 text-left text-xs transition-colors hover:border-primary/40 hover:bg-olive-soft/60"
                  >
                    <span className="font-medium text-text-primary truncate pr-2">{acc.label}</span>
                    <span className="text-[11px] text-primary font-semibold shrink-0">{t.auth.fillAction}</span>
                  </button>
                ))}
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
