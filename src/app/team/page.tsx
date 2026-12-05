"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { translateApiError } from "@/lib/i18n/api-errors";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/section-header";
import { Avatar, EmptyState, ErrorState, Skeleton } from "@/components/ui/states";

interface TeamMember {
  membershipId: string;
  userId: string;
  email: string;
  fullName: string;
  role: string;
  isActive: boolean;
  profile: { title: string | null; specialty: string | null; color: string } | null;
}

export default function TeamPage() {
  const { can } = useAuth();
  const { t } = useI18n();
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("DentoraStaff2026!");
  const [role, setRole] = useState("DENTIST");
  const [title, setTitle] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/team", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed");
      const d = await res.json();
      setTeam(d.team || []);
    } catch {
      setError(t.common.errorLoad);
    } finally {
      setLoading(false);
    }
  }, [t.common.errorLoad]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/team", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName, email, password, role, title }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast.error(translateApiError(d.error, t));
      return;
    }
    toast.success(t.team.addMember);
    setAddOpen(false);
    setFullName("");
    setEmail("");
    void load();
  };

  const handleToggleActive = async (m: TeamMember) => {
    const res = await fetch(`/api/team/${m.membershipId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !m.isActive }),
    });
    if (res.ok) {
      toast.success(t.common.save);
      void load();
    } else {
      const d = await res.json();
      toast.error(translateApiError(d.error, t));
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-5">
        <PageHeader
          icon={Users}
          title={t.team.title}
          badge={<Badge tone="olive">{team.length}</Badge>}
          actions={
            can("team:manage") && (
              <Button size="pill" onClick={() => setAddOpen(true)}>
                <Plus className="h-4 w-4" />
                {t.team.addMember}
              </Button>
            )
          }
        />

        {error && <ErrorState title={error} onRetry={load} retryLabel={t.common.retry} />}

        {loading ? (
          <Skeleton className="h-72 w-full" />
        ) : team.length === 0 ? (
          <EmptyState icon={UserPlus} title={t.common.noData} />
        ) : (
          <>
            {/* Mobile Team Cards (< md) */}
            <div className="md:hidden space-y-3">
              {team.map((m) => (
                <Card key={m.membershipId} className="p-4 sm:p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={m.fullName} color={m.profile?.color} size="md" />
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-text-primary truncate">{m.fullName}</p>
                        <p className="text-xs text-text-muted truncate">{m.email}</p>
                        {m.profile?.specialty && (
                          <p className="text-[11px] text-text-muted truncate">{m.profile.specialty}</p>
                        )}
                      </div>
                    </div>
                    <Badge tone={m.isActive ? "success" : "warning"}>
                      {m.isActive ? t.team.active : t.team.inactive}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <Badge tone="olive">
                      {t.team.roles[m.role as keyof typeof t.team.roles] || m.role}
                    </Badge>
                    {can("team:manage") && (
                      <Button
                        size="pill-sm"
                        variant="secondary"
                        onClick={() => void handleToggleActive(m)}
                      >
                        {m.isActive ? t.team.deactivateAction : t.team.activateAction}
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>

            {/* Desktop Table (>= md) */}
            <Card className="max-md:hidden md:block overflow-hidden">
              <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="border-b border-border bg-canvas/70 text-[11px] font-medium uppercase tracking-wider text-text-muted">
                  <tr>
                    <th className="px-5 py-3.5">{t.patients.fullName}</th>
                    <th className="px-5 py-3.5">{t.patients.email}</th>
                    <th className="px-5 py-3.5">{t.team.role}</th>
                    <th className="px-5 py-3.5">{t.patients.status}</th>
                    <th className="px-5 py-3.5 text-right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {team.map((m) => (
                    <tr key={m.membershipId} className="hover:bg-canvas/55 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <Avatar name={m.fullName} color={m.profile?.color} size="sm" />
                          <div>
                            <p className="font-semibold text-text-primary">{m.fullName}</p>
                            {m.profile?.specialty && (
                              <p className="text-[11px] text-text-muted">{m.profile.specialty}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-text-secondary">{m.email}</td>
                      <td className="px-5 py-3.5">
                        <Badge tone="olive">
                          {t.team.roles[m.role as keyof typeof t.team.roles] || m.role}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge tone={m.isActive ? "success" : "warning"}>
                          {m.isActive ? t.team.active : t.team.inactive}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {can("team:manage") && (
                          <Button
                            size="pill-sm"
                            variant="secondary"
                            onClick={() => void handleToggleActive(m)}
                          >
                            {m.isActive ? t.team.deactivateAction : t.team.activateAction}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          </>
        )}
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title={t.team.addMember}>
        <form onSubmit={handleAdd} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              {t.patients.fullName} *
            </label>
            <Input
              required
              placeholder={t.patients.fullName}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              {t.patients.email} *
            </label>
            <Input
              type="email"
              required
              placeholder={t.patients.email}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              {t.auth.password} *
            </label>
            <Input
              type="password"
              required
              minLength={8}
              placeholder={t.auth.password}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              {t.team.role}
            </label>
            <Select value={role} onChange={(e) => setRole(e.target.value)}>
              {Object.entries(t.team.roles).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              {t.team.titleLabel}
            </label>
            <Input placeholder={t.team.titlePlaceholder} value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
