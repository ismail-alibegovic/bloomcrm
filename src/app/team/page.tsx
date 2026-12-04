"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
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
      toast.error(d.error || t.common.errorLoad);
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
      toast.error(d.error || t.common.errorLoad);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-xl font-bold text-text-primary">{t.team.title}</h1>
          {can("team:manage") && (
            <Button size="pill" onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4" />
              {t.team.addMember}
            </Button>
          )}
        </div>

        {error && <ErrorState title={error} onRetry={load} retryLabel={t.common.retry} />}

        {loading ? (
          <Skeleton className="h-72 w-full" />
        ) : team.length === 0 ? (
          <EmptyState icon={UserPlus} title={t.common.noData} />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-surface-elevated text-[11px] font-semibold uppercase text-text-muted">
                  <tr>
                    <th className="px-4 py-3">{t.patients.fullName}</th>
                    <th className="px-4 py-3">{t.patients.email}</th>
                    <th className="px-4 py-3">{t.team.role}</th>
                    <th className="px-4 py-3">{t.patients.status}</th>
                    <th className="px-4 py-3 text-right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {team.map((m) => (
                    <tr key={m.membershipId} className="hover:bg-surface-elevated/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={m.fullName} color={m.profile?.color} size="sm" />
                          <div>
                            <p className="font-semibold text-text-primary">{m.fullName}</p>
                            {m.profile?.specialty && (
                              <p className="text-[11px] text-text-muted">{m.profile.specialty}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-text-secondary">{m.email}</td>
                      <td className="px-4 py-3">
                        <Badge tone="primary">
                          {t.team.roles[m.role as keyof typeof t.team.roles] || m.role}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={m.isActive ? "success" : "warning"}>
                          {m.isActive ? t.team.active : t.team.inactive}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {can("team:manage") && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => void handleToggleActive(m)}
                          >
                            {m.isActive ? t.team.inactive : t.team.active}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title={t.team.addMember}>
        <form onSubmit={handleAdd} className="space-y-3">
          <Input
            required
            placeholder={t.patients.fullName}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          <Input
            type="email"
            required
            placeholder={t.patients.email}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            type="password"
            required
            minLength={8}
            placeholder={t.auth.password}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Select value={role} onChange={(e) => setRole(e.target.value)}>
            {Object.entries(t.team.roles).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </Select>
          <Input placeholder="Title (e.g. Dr. med. dent.)" value={title} onChange={(e) => setTitle(e.target.value)} />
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
