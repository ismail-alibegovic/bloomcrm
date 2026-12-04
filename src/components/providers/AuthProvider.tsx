"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { ClinicRole } from "@prisma/client";
import type { Permission } from "@/lib/auth/rbac";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  preferredLocale: "bs" | "en";
  isPlatformAdmin: boolean;
  clinicId: string | null;
  clinicName: string | null;
  clinicTimezone: string;
  clinicCurrency: string;
  clinicRole: ClinicRole | null;
  permissions: Permission[];
  memberships: Array<{
    clinicId: string;
    clinicName: string;
    clinicSlug: string;
    role: ClinicRole;
  }>;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  switchClinic: (clinicId: string) => Promise<void>;
  can: (permission: Permission) => boolean;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  refreshUser: async () => undefined,
  logout: async () => undefined,
  switchClinic: async () => undefined,
  can: () => false,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setUser(null);
      } else {
        const data = (await res.json()) as { user: AuthUser | null };
        setUser(data.user ?? null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    setUser(null);
    router.push("/login");
    router.refresh();
  }, [router]);

  const switchClinic = useCallback(
    async (clinicId: string) => {
      const res = await fetch("/api/auth/switch-clinic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clinicId }),
      });
      if (res.ok) {
        await refreshUser();
        router.refresh();
      }
    },
    [refreshUser, router],
  );

  const can = useCallback(
    (permission: Permission) => {
      if (!user) return false;
      return user.permissions.includes(permission);
    },
    [user],
  );

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser, logout, switchClinic, can }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
